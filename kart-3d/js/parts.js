/* ============================================================
   kart-3d-full — parts.js  (2027-01-02a 1차 대확장)
    ① 신규 오토바이 4종 빌더: moto_police · moto_neon · moto_scooter · moto_dirt
    ② 커스텀 타이어 4종: basic · roller · monster · gold  (3D 바퀴 모양·크기 실제 변화)
    ③ 글라이더 날개 4종: parachute · paper · heart · rainbow  (점프대 체공 시 카트 위에 펼쳐짐)
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const KART = window.KART;
  const V3 = T.Vector3;
  const M = KART._M, rbox = KART._rbox, rodBetween = KART._rodBetween, limbBetween = KART._limbBetween, helmetRig = KART._helmetRig;

  /* ------------------------------------------------------------
     선택 목록 (UI · 물리 공용)
  ------------------------------------------------------------ */
  KART.TIRES = [
    { id: 'basic', name: '기본', short: '기본', emoji: '🛞', desc: '기본 타이어' },
    { id: 'roller', name: '롤러', short: '롤러', emoji: '🟠', desc: '가속 ↑' },
    { id: 'monster', name: '몬스터', short: '몬스터', emoji: '🦖', desc: '오프로드 · 거대 바퀴' },
    { id: 'gold', name: '골드', short: '골드', emoji: '🟨', desc: '최고 속도 ↑' },
  ];
  KART.GLIDERS = [
    { id: 'parachute', name: '기본 낙하산', short: '낙하산', emoji: '🪂' },
    { id: 'paper', name: '종이비행기', short: '종이', emoji: '✈️' },
    { id: 'heart', name: '하트 날개', short: '하트', emoji: '💖' },
    { id: 'rainbow', name: '무지개 별 날개', short: '무지개별', emoji: '🌈' },
  ];
  KART.TIRE_BONUS = {
    basic: { top: 1.0, accel: 1.0, offroad: 0.55 },
    roller: { top: 0.99, accel: 1.11, offroad: 0.55 },
    monster: { top: 1.0, accel: 1.04, offroad: 0.90 },
    gold: { top: 1.045, accel: 1.0, offroad: 0.55 },
  };
  KART.validTire = function (id) { return KART.TIRES.some(function (t) { return t.id === id; }) ? id : 'basic'; };
  KART.validGlider = function (id) { return KART.GLIDERS.some(function (g) { return g.id === id; }) ? id : 'parachute'; };

  /* ============================================================
     신규 오토바이 4종
  ============================================================ */
  function motorMats(opts, variant) {
    const night = !!opts.night;
    const m = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? 0xf4f7ff : opts.body, metalness: 0.34, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.15 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? 0x1c3f9e : opts.accent, metalness: 0.3, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.0 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0x16295e : opts.suit, roughness: 0.5, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      glass: new T.MeshPhysicalMaterial({ color: variant === 'moto_neon' ? 0x120a2a : 0x0c1a30, metalness: 0.2, roughness: 0.06, transparent: true, opacity: variant === 'moto_neon' ? 0.8 : 0.62, envMapIntensity: 1.4 }),
      rim: new T.MeshStandardMaterial({ color: 0x30343f, metalness: 0.9, roughness: 0.28 }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0x22d3e8, roughness: 0.45 }),
      cream: new T.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.55, metalness: 0.02 }),
      pink: new T.MeshStandardMaterial({ color: 0xff8fb8, roughness: 0.55, metalness: 0.02 }),
      glowC: new T.MeshBasicMaterial({ color: 0x35e6ff, toneMapped: false }),
      glowM: new T.MeshBasicMaterial({ color: 0xff4fd8, toneMapped: false }),
      beaconR: new T.MeshBasicMaterial({ color: 0xff3322, toneMapped: false }),
      beaconB: new T.MeshBasicMaterial({ color: 0x2f7bff, toneMapped: false }),
      gold: new T.MeshStandardMaterial({ color: 0xffc933, metalness: 0.95, roughness: 0.2, envMapIntensity: 1.4 }),
    };
    return m;
  }

  function simpleRider(opts, mat, pose) {
    // pose: { torsoY, torsoZ, torsoRotX, arm:[sh,el,hand], leg:[hip,knee,foot] (+ optional per-side multipliers), head:[y,z,rotX] }
    const g = new T.Group();
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };
    const P = pose;
    add('suit', rbox(0.42, 0.30, 0.34, 0.12, 0.06), M(0, P.hipY + 0.06, P.hipZ - 0.02, P.torsoRotX * 0.5, 0, 0));
    add('suit', rbox(0.44, 0.58, 0.28, 0.13, 0.065), M(0, P.torsoY, P.torsoZ, P.torsoRotX, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      const sxm = sd;
      const sh = new V3(sxm * P.shW, P.shY, P.shZ);
      const el = new V3(sxm * P.elW, P.elY, P.elZ);
      const hand = new V3(sxm * P.handW, P.handY, P.handZ);
      let L = limbBetween(sh, el, P.armR || 0.078); add('suit', L.geo, L.m);
      L = limbBetween(el, hand, (P.armR || 0.078) * 0.86); add('suit', L.geo, L.m);
      const glove = new T.SphereGeometry(0.085, 10, 8);
      add('white', glove, M(hand.x, hand.y, hand.z, 0, 0, 0, 1, 0.9, 1.05));
      const hip = new V3(sxm * P.legW, P.hipLY, P.hipLZ);
      const knee = new V3(sxm * (P.legW + 0.05), P.kneeY, P.kneeZ);
      const foot = new V3(sxm * (P.legW + 0.05), P.footY, P.footZ);
      L = limbBetween(hip, knee, P.legR || 0.098); add('suit', L.geo, L.m);
      L = limbBetween(knee, foot, (P.legR || 0.098) * 0.82); add('suit', L.geo, L.m);
      add('dark', rbox(0.13, 0.11, 0.30, 0.05, 0.03), M(foot.x, foot.y - 0.02, foot.z + 0.03, 0.18, 0, 0));
    }
    const neck = new T.CylinderGeometry(0.09, 0.10, 0.14, 10);
    add('dark', neck, M(0, P.headY - 0.13, P.headZ + 0.05, P.headRotX, 0, 0));
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'white';
      m.receiveShadow = true;
      g.add(m);
    });
    const hr = helmetRig(opts, mat);
    hr.pivot.position.set(0, P.headY, P.headZ);
    hr.pivot.rotation.x = P.headRotX;
    g.add(hr.pivot);
    return { group: g, helmetPivot: hr.pivot };
  }

  function buildMoto2(opts, variant) {
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const mat = motorMats(opts, variant);
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };
    const wheels = [];
    const blink = [];
    const extra = {};

    /* ---- 바퀴 ---- */
    const isScooter = variant === 'moto_scooter';
    const isDirt = variant === 'moto_dirt';
    const wdefs = isScooter
      ? [{ x: 0, z: -0.74, R: 0.265, W: 0.15, front: true }, { x: 0, z: 0.58, R: 0.30, W: 0.22, front: false }]
      : isDirt
        ? [{ x: 0, z: -0.90, R: 0.345, W: 0.15, front: true }, { x: 0, z: 0.74, R: 0.415, W: 0.30, front: false }]
        : [{ x: 0, z: -0.88, R: 0.33, W: 0.17, front: true }, { x: 0, z: 0.72, R: 0.40, W: 0.30, front: false }];
    wdefs.forEach(function (d, wi) {
      const wg = wheelGeosFor(d.R, d.W);
      const pivot = new T.Group(); pivot.position.set(d.x, d.R, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mat.rubber); tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mat.rim);
      holder.add(tireM, rimM);
      if (variant === 'moto_neon') {
        // 시안(앞) · 마젠타(뒤) 발광 링 바퀴
        const ringMat = wi === 0 ? mat.glowC : mat.glowM;
        const ring = new T.Mesh(new T.TorusGeometry(d.R * 0.82, 0.062, 8, 26), ringMat);
        ring.rotation.y = Math.PI / 2; ring.position.x = 0;
        holder.add(ring);
        const ring2 = new T.Mesh(new T.TorusGeometry(d.R * 0.50, 0.05, 8, 22), ringMat);
        ring2.rotation.y = Math.PI / 2; holder.add(ring2);
      }
      if (isDirt) {
        // 거친 스파이크 타이어: 굵은 노브 링 + 바깥 스파이크
        const knob = new T.Mesh(new T.TorusGeometry(d.R * 0.99, 0.085, 5, 16), mat.rubber);
        knob.rotation.y = Math.PI / 2; holder.add(knob);
        for (let k = 0; k < 12; k++) {
          const a = k / 12 * Math.PI * 2;
          const sp = new T.Mesh(new T.ConeGeometry(0.055, 0.14, 5), mat.rubber);
          sp.position.set(0, Math.cos(a) * (d.R + 0.05), Math.sin(a) * (d.R + 0.05));
          sp.rotation.x = a;
          holder.add(sp);
        }
      }
      if (isScooter) {
        // 하얀 사이드월 링 (귀여운 스쿠터 바퀴)
        const ww = new T.Mesh(new T.TorusGeometry(d.R * 0.86, 0.03, 8, 22), mat.cream);
        ww.rotation.y = Math.PI / 2; holder.add(ww);
      }
      pivot.add(holder); root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: d });
    });

    /* ---- 공통 프레임/엔진 ---- */
    if (isScooter) {
      /* 🛵 민트 파스텔 스쿠터 */
      const F = 0.0;
      // 스텝스루 바닥판
      add('cream', rbox(0.46, 0.10, 0.78, 0.05, 0.03), M(0, 0.30, -0.10));
      add('paint', rbox(0.52, 0.14, 0.82, 0.07, 0.04), M(0, 0.22, -0.10));
      // 앞 쉴드(레그 가드) — 둥글둥글 민트
      add('paint', rbox(0.56, 0.86, 0.20, 0.22, 0.10), M(0, 0.74, -0.50, -0.20, 0, 0));
      add('cream', rbox(0.34, 0.60, 0.06, 0.10, 0.05), M(0, 0.70, -0.615, -0.20, 0, 0));
      // 앞 펜더 + 헤드라이트 + 크롬 링
      const ff = new T.TorusGeometry(0.29, 0.075, 8, 18, Math.PI * 0.8); ff.rotateY(Math.PI / 2); ff.rotateX(0.2);
      add('paint', ff, M(0, 0.265, -0.74));
      add('white', new T.SphereGeometry(0.145, 14, 12), M(0, 0.92, -0.665, 0, 0, 0, 1.0, 1.0, 0.55));
      add('chrome', new T.TorusGeometry(0.145, 0.028, 8, 18), M(0, 0.92, -0.655));
      // 앞 바구니 (크림색) + 세로 살
      add('cream', rbox(0.64, 0.40, 0.46, 0.10, 0.07), M(0, 0.66, -0.90));
      add('paint2', rbox(0.68, 0.06, 0.50, 0.04, 0.03), M(0, 0.865, -0.90));
      for (let k = -2; k <= 2; k++) add('cream', rbox(0.035, 0.36, 0.02, 0.015, 0.01), M(k * 0.135, 0.65, -1.135));
      // 핸들바 + 크롬 미러
      const bar = new T.CylinderGeometry(0.028, 0.028, 0.66, 10); bar.rotateZ(Math.PI / 2);
      add('chrome', bar, M(0, 1.05, -0.44));
      for (let sd = -1; sd <= 1; sd += 2) {
        const grip = new T.CylinderGeometry(0.045, 0.045, 0.14, 10); grip.rotateZ(Math.PI / 2);
        add('rubber', grip, M(sd * 0.33, 1.05, -0.44));
        const stalk = rodBetween(new V3(sd * 0.27, 1.06, -0.48), new V3(sd * 0.38, 1.24, -0.50), 0.018, 0.018);
        add('chrome', stalk.geo, stalk.m);
        add('chrome', new T.CylinderGeometry(0.095, 0.095, 0.03, 16), M(sd * 0.40, 1.30, -0.50, Math.PI / 2, 0, sd * 0.2));
        add('white', new T.CylinderGeometry(0.08, 0.08, 0.034, 16), M(sd * 0.40, 1.30, -0.50, Math.PI / 2, 0, sd * 0.2));
      }
      // 뒷몸통 (동글동글 민트) + 시트(분홍)
      add('paint', new T.SphereGeometry(0.34, 20, 14), M(0, 0.62, 0.42, 0, 0, 0, 0.92, 0.78, 1.55));
      add('paint', rbox(0.40, 0.28, 0.74, 0.13, 0.07), M(0, 0.66, 0.44));
      add('pink', rbox(0.36, 0.13, 0.60, 0.06, 0.04), M(0, 0.895, 0.34, -0.06, 0, 0));
      add('cream', rbox(0.42, 0.07, 0.34, 0.05, 0.03), M(0, 0.86, 0.68, 0.12, 0, 0));
      // 크롬 그랩 바 + 테일램프
      const grab = new T.TorusGeometry(0.20, 0.028, 6, 16, Math.PI);
      grab.rotateX(-Math.PI / 2);
      add('chrome', grab, M(0, 0.92, 0.84));
      add('tail', rbox(0.24, 0.09, 0.06, 0.04, 0.02), M(0, 0.80, 0.93));
      // 작은 배기
      const ex = new T.CylinderGeometry(0.06, 0.07, 0.42, 10); ex.rotateX(Math.PI / 2);
      add('chrome', ex, M(0.22, 0.34, 0.72));
      add('dark', new T.CircleGeometry(0.05, 10), M(0.22, 0.34, 0.935));
      const rider = simpleRider(opts, mat, {
        hipY: 0.92, hipZ: 0.30, torsoY: 1.20, torsoZ: 0.24, torsoRotX: -0.18,
        shW: 0.215, shY: 1.38, shZ: 0.14, elW: 0.27, elY: 1.22, elZ: -0.12, handW: 0.31, handY: 1.07, handZ: -0.42,
        legW: 0.15, hipLY: 0.90, hipLZ: 0.30, kneeY: 0.78, kneeZ: -0.02, footY: 0.40, footZ: -0.14,
        headY: 1.58, headZ: 0.14, headRotX: 0.02,
      });
      car.add(rider.group);
      extra.helmetPivot = rider.helmetPivot;
      extra.flameAt = { x: 0, y: 0.05, z: 0.95, sx: 0.5 };
    } else if (variant === 'moto_dirt') {
      /* 🔥 오프로드 터보 바이크 (모토크로스) */
      // 엔진 + 스키드 플레이트 + 프레임
      add('dark', rbox(0.38, 0.34, 0.60, 0.10, 0.05), M(0, 0.56, -0.02));
      add('chrome', rbox(0.34, 0.05, 0.72, 0.02, 0.02), M(0, 0.37, -0.04));
      add('paint', rbox(0.36, 0.26, 0.78, 0.10, 0.05), M(0, 0.72, -0.06, 0.06, 0, 0));
      // 높은 앞 펜더 + 앞 번호판
      const fFender = new T.TorusGeometry(0.40, 0.06, 6, 16, Math.PI * 0.58); fFender.rotateY(Math.PI / 2); fFender.rotateX(0.75);
      add('paint', fFender, M(0, 0.70, -0.91));
      add('paint', rbox(0.32, 0.36, 0.06, 0.08, 0.04), M(0, 0.98, -0.80, -0.35, 0, 0));
      // 긴 프론트 포크 + 충격 흡수기
      for (let sd = -1; sd <= 1; sd += 2) {
        const f = rodBetween(new V3(sd * 0.115, 0.35, -0.90), new V3(sd * 0.105, 0.96, -0.62), 0.046, 0.04);
        add('chrome', f.geo, f.m);
        const fs = rodBetween(new V3(sd * 0.115, 0.62, -0.775), new V3(sd * 0.11, 0.96, -0.62), 0.055, 0.052);
        add('paint2', fs.geo, fs.m);
      }
      // 높은 핸들바 + 크로스바 + 핸드가드
      const bar = new T.CylinderGeometry(0.028, 0.028, 0.78, 10); bar.rotateZ(Math.PI / 2);
      add('chrome', bar, M(0, 1.16, -0.52));
      const xbar = new T.CylinderGeometry(0.032, 0.032, 0.48, 8); xbar.rotateZ(Math.PI / 2);
      add('paint2', xbar, M(0, 1.24, -0.50));
      for (let sd = -1; sd <= 1; sd += 2) {
        const grip = new T.CylinderGeometry(0.045, 0.045, 0.15, 10); grip.rotateZ(Math.PI / 2);
        add('rubber', grip, M(sd * 0.375, 1.16, -0.52));
        add('paint', rbox(0.14, 0.10, 0.20, 0.04, 0.03), M(sd * 0.42, 1.17, -0.56));
      }
      // 앞 넘버 플레이트 (흰 원판) — 원형 번호 라운델
      const nTex = TX.roundel(opts.number || '77', '#1f2228', '#ffffff', '#ff7a1c');
      const nMat = new T.MeshStandardMaterial({ map: nTex, roughness: 0.45 });
      const nPlate = new T.Mesh(new T.CircleGeometry(0.19, 20), nMat);
      nPlate.position.set(0, 1.06, -0.826); nPlate.rotation.x = -0.12; car.add(nPlate);
      // 안장 + 뒤 펜더 + 사이드 패널
      add('dark', rbox(0.30, 0.13, 0.86, 0.06, 0.03), M(0, 0.97, 0.46, -0.06, 0, 0));
      const rFender = new T.TorusGeometry(0.46, 0.055, 6, 16, Math.PI * 0.44); rFender.rotateY(Math.PI / 2); rFender.rotateX(-0.5);
      add('paint', rFender, M(0, 0.78, 0.76));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('paint', rbox(0.10, 0.34, 0.66, 0.06, 0.04), M(sd * 0.20, 0.80, 0.52, -0.12, 0, 0));
        add('paint2', rbox(0.11, 0.12, 0.44, 0.04, 0.03), M(sd * 0.205, 0.64, 0.50, -0.1, 0, 0));
      }
      // 긴 스윙암 + 체인
      add('dark', rbox(0.30, 0.10, 0.72, 0.04, 0.03), M(0, 0.50, 0.42, -0.16, 0, 0));
      // 듀얼 하이 머플러 (양쪽으로 뻗은 크롬 통 + 검은 끝)
      for (let sd = -1; sd <= 1; sd += 2) {
        const ex = new T.CylinderGeometry(0.085, 0.095, 0.58, 12); ex.rotateX(Math.PI / 2);
        add('chrome', ex, M(sd * 0.30, 0.88, 0.66, -0.42, sd * 0.18, 0));
        add('dark', new T.CylinderGeometry(0.075, 0.075, 0.07, 12), M(sd * 0.30, 0.88 + 0.24 * Math.sin(0.42), 0.66 + 0.24 * Math.cos(0.42), -0.42, sd * 0.18, 0));
        add('dark', new T.CircleGeometry(0.06, 12), M(sd * 0.30 * 1.05, 0.88 + 0.265 * Math.sin(0.42), 0.66 + 0.265 * Math.cos(0.42), -0.42, sd * 0.18, 0));
      }
      add('tail', rbox(0.20, 0.07, 0.05, 0.03, 0.02), M(0, 0.98, 0.99, -0.2, 0, 0));
      const rider = simpleRider(opts, mat, {
        hipY: 0.98, hipZ: 0.42, torsoY: 1.24, torsoZ: 0.16, torsoRotX: -0.50,
        shW: 0.235, shY: 1.42, shZ: -0.08, elW: 0.34, elY: 1.28, elZ: -0.34, handW: 0.375, handY: 1.17, handZ: -0.52,
        legW: 0.16, hipLY: 0.95, hipLZ: 0.36, kneeY: 0.74, kneeZ: 0.02, footY: 0.43, footZ: 0.20,
        headY: 1.56, headZ: -0.14, headRotX: 0.20, armR: 0.082,
      });
      car.add(rider.group);
      // 헬멧 챙 (모토크로스 피크)
      const peak = new T.Mesh(rbox(0.44, 0.06, 0.36, 0.03, 0.02), mat.paint);
      peak.position.set(0, 0.20, -0.24); peak.rotation.x = 0.22; peak.castShadow = true;
      rider.helmetPivot.add(peak);
      extra.helmetPivot = rider.helmetPivot;
      extra.flameAt = { x: 0, y: 0.64, z: 0.92, sx: 0.86 };
    } else if (variant === 'moto_neon') {
      /* ⚡ 네온 사이버 바이크 */
      add('dark', rbox(0.42, 0.38, 0.68, 0.10, 0.05), M(0, 0.52, 0.02));
      add('paint', rbox(0.38, 0.24, 0.86, 0.10, 0.05), M(0, 0.40, -0.10));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('dark', rbox(0.075, 0.12, 0.76, 0.03, 0.02), M(sd * 0.16, 0.43, 0.36, -0.10, 0, 0));
        // 사이드 네온 스트립 (시안)
        add('glowC', rbox(0.05, 0.06, 1.10, 0.025, 0.02), M(sd * 0.305, 0.60, -0.12, 0, 0, 0));
        add('glowC', rbox(0.04, 0.05, 0.54, 0.02, 0.02), M(sd * 0.29, 0.50, 0.62, -0.18, 0, 0));
      }
      // 프론트 포크
      for (let sd = -1; sd <= 1; sd += 2) {
        const f = rodBetween(new V3(sd * 0.105, 0.33, -0.88), new V3(sd * 0.10, 0.88, -0.62), 0.044, 0.038);
        add('gold', f.geo, f.m);
      }
      // 각진 사이버 카울 (다크 + 시안 슬릿 + 마젠타 엣지)
      add('paint', new T.SphereGeometry(0.30, 16, 12), M(0, 0.78, -0.52, 0, 0, 0, 1.02, 0.86, 1.9));
      add('paint2', rbox(0.60, 0.12, 0.72, 0.06, 0.04), M(0, 0.66, -0.56, -0.08, 0, 0));
      add('glowC', rbox(0.40, 0.055, 0.06, 0.02, 0.015), M(0, 0.80, -1.03));
      add('glowM', rbox(0.06, 0.035, 0.62, 0.015, 0.012), M(-0.27, 0.86, -0.58, -0.1, 0, 0));
      add('glowM', rbox(0.06, 0.035, 0.62, 0.015, 0.012), M(0.27, 0.86, -0.58, -0.1, 0, 0));
      add('glass', new T.SphereGeometry(0.20, 16, 12), M(0, 1.00, -0.58, -0.42, 0, 0, 0.82, 0.50, 1.0));
      // 테일 카울 + 핀 + 마젠타 테일 바
      add('paint', new T.SphereGeometry(0.25, 16, 12), M(0, 0.90, 0.16, 0, 0, 0, 1.0, 0.72, 1.7));
      add('paint', rbox(0.34, 0.24, 0.70, 0.10, 0.05), M(0, 0.98, 0.62, -0.20, 0, 0));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('paint', rbox(0.05, 0.36, 0.46, 0.04, 0.03), M(sd * 0.20, 1.12, 0.90, -0.34, sd * 0.24, sd * -0.12));
        add('glowM', rbox(0.02, 0.30, 0.40, 0.02, 0.01), M(sd * 0.225, 1.125, 0.90, -0.34, sd * 0.24, sd * -0.12));
      }
      add('glowM', rbox(0.30, 0.06, 0.05, 0.025, 0.015), M(0, 1.00, 0.99, -0.2, 0, 0));
      add('tail', rbox(0.22, 0.05, 0.05, 0.02, 0.015), M(0, 0.92, 0.985, -0.2, 0, 0));
      // 듀얼 배기 + 네온 팁
      for (let sd = -1; sd <= 1; sd += 2) {
        const ex = new T.CylinderGeometry(0.070, 0.060, 0.50, 12); ex.rotateX(Math.PI / 2);
        add('chrome', ex, M(sd * 0.235, 0.63, 0.80, -0.42, 0, 0));
        add('glowC', new T.TorusGeometry(0.064, 0.022, 6, 14), M(sd * 0.235, 0.63 + 0.25 * Math.sin(0.42), 0.80 + 0.25 * Math.cos(0.42), -0.42, 0, 0));
      }
      // 핸들바
      const bar = new T.CylinderGeometry(0.026, 0.026, 0.62, 10); bar.rotateZ(Math.PI / 2);
      add('dark', bar, M(0, 0.985, -0.50));
      add('glowC', new T.CylinderGeometry(0.032, 0.032, 0.08, 10), M(0, 0.99, -0.62, 0, 0, Math.PI / 2));
      for (let sd = -1; sd <= 1; sd += 2) {
        const grip = new T.CylinderGeometry(0.042, 0.042, 0.13, 10); grip.rotateZ(Math.PI / 2);
        add('rubber', grip, M(sd * 0.30, 0.985, -0.50));
      }
      const rider = simpleRider(opts, mat, {
        hipY: 0.92, hipZ: 0.34, torsoY: 1.11, torsoZ: 0.13, torsoRotX: -0.74,
        shW: 0.215, shY: 1.30, shZ: -0.04, elW: 0.27, elY: 1.10, elZ: -0.28, handW: 0.30, handY: 1.00, handZ: -0.49,
        legW: 0.16, hipLY: 0.92, hipLZ: 0.34, kneeY: 0.72, kneeZ: 0.02, footY: 0.44, footZ: 0.22,
        headY: 1.50, headZ: -0.14, headRotX: 0.30,
      });
      car.add(rider.group);
      extra.helmetPivot = rider.helmetPivot;
      extra.flameAt = { x: 0, y: 0.63 + 0.25 * Math.sin(0.42) - 0.36, z: 0.80 + 0.25 * Math.cos(0.42) + 0.01, sx: 0.78 };
    } else {
      /* 🚓 경찰 순찰 바이크 (기본 바이크 골격 + 투어링 카울 + 경광등) */
      add('dark', rbox(0.40, 0.36, 0.66, 0.10, 0.05), M(0, 0.52, 0.02));
      add('paint', rbox(0.36, 0.24, 0.80, 0.10, 0.05), M(0, 0.40, -0.10));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('dark', rbox(0.075, 0.11, 0.72, 0.03, 0.02), M(sd * 0.155, 0.43, 0.36, -0.10, 0, 0));
      }
      for (let sd = -1; sd <= 1; sd += 2) {
        const f = rodBetween(new V3(sd * 0.105, 0.33, -0.88), new V3(sd * 0.10, 0.86, -0.62), 0.042, 0.036);
        add('chrome', f.geo, f.m);
      }
      // 흰+네이비 투어링 카울
      add('paint', new T.SphereGeometry(0.32, 22, 16), M(0, 0.80, -0.50, 0, 0, 0, 1.06, 0.95, 1.85));
      add('paint2', new T.SphereGeometry(0.17, 16, 12), M(0, 0.72, -1.01, 0, 0, 0, 0.98, 0.62, 1.3));
      add('paint2', rbox(0.70, 0.10, 0.80, 0.05, 0.03), M(0, 0.64, -0.52, -0.05, 0, 0));
      add('glass', new T.SphereGeometry(0.24, 16, 12), M(0, 1.04, -0.58, -0.35, 0, 0, 0.86, 0.62, 0.95));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('white', new T.SphereGeometry(0.078, 12, 10), M(sd * 0.16, 0.80, -0.965, 0, 0, 0, 1.0, 0.7, 0.55));
        // 사이드 페어링 + 크래시 바
        add('paint', rbox(0.13, 0.36, 0.86, 0.10, 0.05), M(sd * 0.27, 0.59, -0.26, 0, sd * -0.07, sd * 0.07));
        add('paint2', rbox(0.14, 0.10, 0.70, 0.04, 0.02), M(sd * 0.278, 0.44, -0.24, 0, sd * -0.07, sd * 0.07));
        const cb = new T.TorusGeometry(0.24, 0.028, 6, 14, Math.PI * 1.1);
        cb.rotateY(Math.PI / 2);
        add('chrome', cb, M(sd * 0.30, 0.52, -0.02, 0, 0, 0.5));
        // 사이드 새들백 (네이비)
        add('paint2', rbox(0.24, 0.44, 0.66, 0.10, 0.06), M(sd * 0.34, 0.68, 0.66));
        add('white', rbox(0.26, 0.06, 0.68, 0.03, 0.02), M(sd * 0.34, 0.90, 0.66));
        add('paint2', rbox(0.05, 0.10, 0.36, 0.03, 0.02), M(sd * 0.47, 0.70, 0.66));
      }
      // 연료 탱크 + 시트 + 테일
      add('paint', new T.SphereGeometry(0.27, 20, 14), M(0, 0.90, 0.10, 0, 0, 0, 1.02, 0.76, 1.55));
      add('paint2', rbox(0.56, 0.07, 0.50, 0.03, 0.02), M(0, 1.04, 0.06));
      add('dark', rbox(0.31, 0.12, 0.60, 0.06, 0.03), M(0, 0.865, 0.48, -0.10, 0, 0));
      add('paint', rbox(0.34, 0.26, 0.66, 0.10, 0.05), M(0, 0.95, 0.66, -0.20, 0, 0));
      add('paint2', rbox(0.35, 0.08, 0.6, 0.03, 0.02), M(0, 0.97, 0.66, -0.20, 0, 0));
      add('tail', rbox(0.24, 0.075, 0.05, 0.03, 0.02), M(0, 0.99, 0.99, -0.20, 0, 0));
      // 경광등 바 (빨강·파랑 번갈아 점멸) — 카울 위 + 뒤 테일 위
      const lb = new T.Mesh(rbox(0.62, 0.09, 0.20, 0.04, 0.03), mat.dark);
      lb.position.set(0, 1.13, -0.70); lb.castShadow = true; car.add(lb);
      const rLight = new T.Mesh(rbox(0.24, 0.13, 0.18, 0.05, 0.03), mat.beaconR);
      rLight.position.set(-0.17, 1.21, -0.70); car.add(rLight);
      const bLight = new T.Mesh(rbox(0.24, 0.13, 0.18, 0.05, 0.03), mat.beaconB);
      bLight.position.set(0.17, 1.21, -0.70); car.add(bLight);
      blink.push({ mat: mat.beaconR, on: 0xff3322, off: 0x4a0d0a, ph: 0, hz: 5 });
      blink.push({ mat: mat.beaconB, on: 0x2f7bff, off: 0x0c1a4a, ph: 1, hz: 5 });
      const lb2 = new T.Mesh(rbox(0.46, 0.07, 0.16, 0.03, 0.02), mat.dark);
      lb2.position.set(0, 1.09, 0.86); car.add(lb2);
      // 듀얼 배기
      for (let sd = -1; sd <= 1; sd += 2) {
        const exb = new T.CylinderGeometry(0.070, 0.060, 0.50, 12); exb.rotateX(Math.PI / 2);
        add('chrome', exb, M(sd * 0.235, 0.63, 0.84, -0.42, 0, 0));
        add('chrome', new T.TorusGeometry(0.064, 0.022, 6, 14), M(sd * 0.235, 0.63 + 0.25 * Math.sin(0.42), 0.84 + 0.25 * Math.cos(0.42), -0.42, 0, 0));
        add('dark', new T.CircleGeometry(0.052, 12), M(sd * 0.235, 0.63 + 0.256 * Math.sin(0.42), 0.84 + 0.256 * Math.cos(0.42), -0.42, 0, 0));
      }
      // 핸들바 + 미러
      const barP = new T.CylinderGeometry(0.026, 0.026, 0.64, 10); barP.rotateZ(Math.PI / 2);
      add('dark', barP, M(0, 1.00, -0.50));
      for (let sd = -1; sd <= 1; sd += 2) {
        const grip = new T.CylinderGeometry(0.042, 0.042, 0.13, 10); grip.rotateZ(Math.PI / 2);
        add('rubber', grip, M(sd * 0.305, 1.00, -0.50));
        const stalk = rodBetween(new V3(sd * 0.265, 1.01, -0.56), new V3(sd * 0.34, 1.10, -0.66), 0.016, 0.016);
        add('dark', stalk.geo, stalk.m);
        add('paint2', new T.SphereGeometry(0.055, 10, 8), M(sd * 0.35, 1.115, -0.675, 0, sd * -0.28, 0, 1.15, 0.72, 0.62));
      }
      // 경찰 별 배지 (양옆 카울)
      const badgeTex = TX.roundel('P', '#ffd23f', '#1c3f9e', '#ffffff');
      const badgeMat = new T.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 });
      for (let sd = -1; sd <= 1; sd += 2) {
        const bm = new T.Mesh(new T.CircleGeometry(0.115, 18), badgeMat);
        bm.position.set(sd * 0.345, 0.60, -0.28); bm.rotation.y = sd * Math.PI / 2;
        car.add(bm);
      }
      const rider = simpleRider(opts, mat, {
        hipY: 0.92, hipZ: 0.34, torsoY: 1.11, torsoZ: 0.13, torsoRotX: -0.70,
        shW: 0.215, shY: 1.30, shZ: -0.04, elW: 0.27, elY: 1.10, elZ: -0.28, handW: 0.305, handY: 1.00, handZ: -0.49,
        legW: 0.16, hipLY: 0.92, hipLZ: 0.34, kneeY: 0.72, kneeZ: 0.02, footY: 0.44, footZ: 0.22,
        headY: 1.50, headZ: -0.14, headRotX: 0.28,
      });
      car.add(rider.group);
      extra.helmetPivot = rider.helmetPivot;
      extra.flameAt = { x: 0, y: 0.63 + 0.25 * Math.sin(0.42) - 0.36, z: 0.84 + 0.25 * Math.cos(0.42) + 0.01, sx: 0.78 };
    }

    /* ---- 병합 메시 ---- */
    bag.build(mat, {}).forEach(function (m) {
      const k = m.userData.bagKey;
      m.castShadow = !(k === 'tail' || k === 'glass' || k === 'glowC' || k === 'glowM' || k === 'beaconR' || k === 'beaconB');
      m.receiveShadow = true;
      car.add(m);
    });

    /* ---- 접지 그림자 ---- */
    const blob = new T.Mesh(new T.PlaneGeometry(isScooter ? 1.5 : 1.6, isScooter ? 2.9 : 3.3), blobMatSafe());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.055, 0.0);
    blob.renderOrder = 2;
    root.add(blob);

    const front = wdefs[0], rear = wdefs[1];
    const out = {
      group: root, car: car, wheels: wheels, helmetPivot: extra.helmetPivot,
      mats: mat, wheelRadius: { front: front.R, rear: rear.R },
      rollers: null,
      anim: { bounce: variant === 'moto_dirt' ? 0.03 : 0.008, bounceHz: 14, leanMul: variant === 'moto_scooter' ? 1.2 : 1.75, leanMax: variant === 'moto_scooter' ? 0.72 : 0.98, yawMul: 1.25 },
      flameAt: extra.flameAt,
      blink: blink.length ? blink : null,
      visible: true,
    };
    return out;
  }

  function blobMatSafe() { return KART._blobMatRef ? KART._blobMatRef() : new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }); }
  function wheelGeosFor(R, Wd) {
    // kart.js 내부 wheelGeos 캐시를 그대로 쓰기 위해 노출된 헬퍼 사용
    return KART._wheelGeos(R, Wd, R / 0.31);
  }

  KART.buildMoto2 = function (opts, variant) { return buildMoto2(opts, variant); };

  /* ============================================================
     ② 타이어 4종 — 3D 바퀴 모양·크기 변경
  ============================================================ */
  function addRing(holder, mat, radius, tube, x) {
    const ring = new T.Mesh(new T.TorusGeometry(radius, tube, 8, 24), mat);
    ring.rotation.y = Math.PI / 2;
    if (x) ring.position.x = x;
    holder.add(ring);
    return ring;
  }
  function addDisc(holder, mat, radius, width, x) {
    const d = new T.Mesh(new T.CylinderGeometry(radius, radius, width, 18), mat);
    d.rotation.z = Math.PI / 2;
    if (x) d.position.x = x;
    holder.add(d);
    return d;
  }

  function applyTire(kart, tire) {
    const mats = kart.mats;
    const k = tire === 'monster' ? 1.5 : tire === 'roller' ? 0.86 : tire === 'gold' ? 1.07 : 1.0;
    const matNew = function (opts) { return new T.MeshStandardMaterial(opts); };
    const matRoller = matNew({ color: 0xff8a1c, metalness: 0.55, roughness: 0.32, envMapIntensity: 1.1 });
    const matGold = matNew({ color: 0xffc933, metalness: 0.95, roughness: 0.18, envMapIntensity: 1.5 });
    const matLug = matNew({ color: 0x26282f, roughness: 0.85, metalness: 0.05 });
    mats._tireRoller = matRoller; mats._tireGold = matGold; mats._tireLug = matLug;

    // 골드 타이어: 크롬 림을 금색으로
    if (tire === 'gold') {
      if (mats.chrome) mats.chrome.color.setHex(0xffc933);
      if (mats.rim) mats.rim.color.setHex(0xffc933);
    }
    // 자동차·바이크: kart.wheels
    if (kart.wheels && kart.wheels.length) {
      kart.wheels.forEach(function (w) {
        const d = w.userData;
        d.tireScale = k;
        if (k !== 1) {
          w.mesh.scale.setScalar(k);
          w.pivot.position.y = d.R * k;
          if (tire === 'monster') w.pivot.position.x = (d.x || 0) * 1.07;
        }
        if (tire === 'roller') {
          addRing(w.mesh, matRoller, d.R * 0.80, 0.055 * (d.R / 0.31) + 0.02, (d.W || 0.26) * 0.52);
          addRing(w.mesh, matRoller, d.R * 0.80, 0.055 * (d.R / 0.31) + 0.02, -(d.W || 0.26) * 0.52);
          addDisc(w.mesh, matRoller, d.R * 0.40, (d.W || 0.26) * 0.90, 0);
        } else if (tire === 'monster') {
          addRing(w.mesh, matLug, d.R * 0.98, 0.10 * (d.R / 0.31) + 0.03, 0);
          addRing(w.mesh, matLug, d.R * 0.98, 0.10 * (d.R / 0.31) + 0.03, (d.W || 0.26) * 0.34);
          addRing(w.mesh, matLug, d.R * 0.98, 0.10 * (d.R / 0.31) + 0.03, -(d.W || 0.26) * 0.34);
          addDisc(w.mesh, matRoller, d.R * 0.44, (d.W || 0.26) * 0.86, 0);
        } else if (tire === 'gold') {
          addRing(w.mesh, matGold, d.R * 0.70, 0.06 * (d.R / 0.31) + 0.02, (d.W || 0.26) * 0.50);
          addRing(w.mesh, matGold, d.R * 0.70, 0.06 * (d.R / 0.31) + 0.02, -(d.W || 0.26) * 0.50);
          addDisc(w.mesh, matGold, d.R * 0.46, (d.W || 0.26) * 0.88, 0);
        }
      });
    }
    // ⚽🏀 twinball: 공 시그니처 유지 + 링/림 강조
    if (kart.rollers && kart.rollers.length) {
      const kr = tire === 'monster' ? 1.24 : tire === 'roller' ? 0.94 : tire === 'gold' ? 1.08 : 1.0;
      kart.rollers.forEach(function (ro, i) {
        if (kr !== 1) {
          ro.mesh.scale.multiplyScalar(kr);
          ro.mesh.position.y += ro.R * (kr - 1);
        }
        ro.tireScale = kr;
        if (tire === 'roller') {
          const r1 = addRing(ro.mesh, matRoller, 1.02, 0.07, 0);
          r1.scale.setScalar(1); r1.position.y = 0;
        } else if (tire === 'monster') {
          const r1 = addRing(ro.mesh, matLug, 1.03, 0.11, 0.20);
          const r2 = addRing(ro.mesh, matLug, 1.03, 0.11, -0.20);
          addRing(ro.mesh, matRoller, 0.62, 0.07, 0);
        } else if (tire === 'gold') {
          const r1 = addRing(ro.mesh, matGold, 1.02, 0.06, 0.24);
          const r2 = addRing(ro.mesh, matGold, 1.02, 0.06, -0.24);
          addDisc(ro.mesh, matGold, 0.30, 1.5, 0);
        }
      });
    }
  }

  /* ============================================================
     ③ 글라이더(날개) 4종
  ============================================================ */
  function gliderMat() {
    return new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04, side: T.DoubleSide, envMapIntensity: 0.7 });
  }
  function starShape(outer, inner, points) {
    const s = new T.Shape();
    const n = points || 5;
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / n;
      const r = i % 2 === 0 ? outer : inner;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  function buildGlider(id) {
    const group = new T.Group();
    group.name = 'glider_' + id;
    const parts = [];
    const add = function (geo, matrix, color) { parts.push({ geo: geo, matrix: matrix || null, color: color }); };

    if (id === 'paper') {
      /* ✈️ 종이비행기 — 접힌 삼각 날개 2장 + 중앙 용골 */
      const C = new T.Color();
      function wing(sign) {
        const s = new T.Shape();
        s.moveTo(0, 0.0);
        s.lineTo(sign * 2.05, 0.70);
        s.lineTo(sign * 2.05, 0.34);
        s.lineTo(sign * 0.22, -0.10);
        s.closePath();
        const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, steps: 1 });
        g.translate(0, 0, -0.025);
        g.rotateX(-Math.PI / 2);
        add(g, M(0, 0.36, 0.34, -0.72, 0, sign * 0.16), 0xffffff);
        // 접힌 안쪽 면 (하늘색)
        const s2 = new T.Shape();
        s2.moveTo(0, 0.0);
        s2.lineTo(sign * 1.02, 0.36);
        s2.lineTo(sign * 0.94, 0.20);
        s2.lineTo(sign * 0.16, -0.08);
        s2.closePath();
        const g2 = new T.ExtrudeGeometry(s2, { depth: 0.06, bevelEnabled: false, steps: 1 });
        g2.translate(0, 0, -0.03);
        g2.rotateX(-Math.PI / 2);
        add(g2, M(0, 0.385, 0.34, -0.72, 0, sign * 0.16), 0xa8dcff);
      }
      wing(1); wing(-1);
      const keel = new T.Shape();
      keel.moveTo(0, 0.0); keel.lineTo(0.07, -0.56); keel.lineTo(0, -0.46); keel.lineTo(-0.07, -0.56); keel.closePath();
      const kg = new T.ExtrudeGeometry(keel, { depth: 0.05, bevelEnabled: false });
      kg.translate(0, 0, -0.025); kg.rotateX(-Math.PI / 2);
      add(kg, M(0, 0.36, 0.34, -0.72, 0, 0), 0xffd23f);
      // 꼬리 조종간 (작은 원뿔)
      add(new T.ConeGeometry(0.09, 0.3, 8), M(0, 0.28, 0.10, Math.PI / 2, 0, 0), 0xff7a3c);
    } else if (id === 'heart') {
      /* 💖 하트 날개 — 하트 2개 + 작은 포인트 하트 */
      function heartShape(sc) {
        const s = new T.Shape();
        s.moveTo(0, 0.50 * sc);
        s.bezierCurveTo(0.0, 0.92 * sc, -0.52 * sc, 1.24 * sc, -0.98 * sc, 0.80 * sc);
        s.bezierCurveTo(-1.48 * sc, 0.28 * sc, -0.78 * sc, -0.34 * sc, 0, -0.96 * sc);
        s.bezierCurveTo(0.78 * sc, -0.34 * sc, 1.48 * sc, 0.28 * sc, 0.98 * sc, 0.80 * sc);
        s.bezierCurveTo(0.52 * sc, 1.24 * sc, 0.0, 0.92 * sc, 0, 0.50 * sc);
        return s;
      }
      for (let sd = -1; sd <= 1; sd += 2) {
        const g = new T.ExtrudeGeometry(heartShape(0.68), { depth: 0.10, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 });
        g.translate(0, 0, -0.05);
        // 위쪽을 향하게 눕히고 바깥으로 벌림 (나비 날개)
        g.rotateX(-0.95);
        add(g, M(sd * 0.92, 0.86, 0.16, 0, sd * 0.22, sd * -0.38), 0xff6f9f);
        const g2 = new T.ExtrudeGeometry(heartShape(0.40), { depth: 0.06, bevelEnabled: false, curveSegments: 8 });
        g2.translate(0, 0, 0.055);
        g2.rotateX(-0.95);
        add(g2, M(sd * 0.92, 0.905, 0.16, 0, sd * 0.22, sd * -0.38), 0xffc2da);
      }
      // 가운데 작은 하트 + 연결 막대
      const gc = new T.ExtrudeGeometry(heartShape(0.30), { depth: 0.08, bevelEnabled: false, curveSegments: 8 });
      gc.translate(0, 0, -0.04); gc.rotateX(-0.95);
      add(gc, M(0, 0.70, 0.22), 0xffd23f);
      for (let sd = -1; sd <= 1; sd += 2) add(new T.CylinderGeometry(0.026, 0.026, 0.56, 6), M(sd * 0.30, 0.36, 0.22, 0, 0, sd * 1.05), 0xffffff);
    } else if (id === 'rainbow') {
      /* 🌈 무지개 별 날개 — 무지개 조각 별 2개 */
      const cols = [0xff4d5a, 0xff9a2e, 0xffe23a, 0x4fe06a, 0x35b8ff, 0x7a6bff, 0xff5fd2];
      for (let sd = -1; sd <= 1; sd += 2) {
        const outer = 1.08, inner = 0.46;
        for (let i = 0; i < 5; i++) {
          const a0 = -Math.PI / 2 + i * 2 * Math.PI / 5;
          const a1 = a0 + Math.PI / 5;
          const a2 = a0 + 2 * Math.PI / 5;
          const tip = [Math.cos(a0) * outer, Math.sin(a0) * outer];
          const in1 = [Math.cos(a1) * inner, Math.sin(a1) * inner];
          const in2 = [Math.cos(a2 - Math.PI / 5) * inner, Math.sin(a2 - Math.PI / 5) * inner];
          const s = new T.Shape();
          s.moveTo(0, 0); s.lineTo(tip[0], tip[1]); s.lineTo(in1[0], in1[1]); s.closePath();
          const g = new T.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false });
          g.translate(0, 0, -0.045); g.rotateX(-0.9);
          add(g, M(sd * 1.02, 0.88, 0.16, 0, sd * 0.25, sd * -0.34), cols[i % cols.length]);
          const s2 = new T.Shape();
          s2.moveTo(0, 0); s2.lineTo(tip[0], tip[1]); s2.lineTo(in2[0], in2[1]); s2.closePath();
          const g2 = new T.ExtrudeGeometry(s2, { depth: 0.09, bevelEnabled: false });
          g2.translate(0, 0, -0.045); g2.rotateX(-0.9);
          add(g2, M(sd * 1.02, 0.88, 0.16, 0, sd * 0.25, sd * -0.34), cols[(i + 3) % cols.length]);
        }
        // 별 중심 원
        add(new T.CylinderGeometry(0.26, 0.26, 0.12, 14), M(sd * 1.02, 0.89, 0.16, -0.9 + Math.PI / 2, sd * 0.25, sd * -0.34), 0xffffff);
        add(new T.CylinderGeometry(0.14, 0.14, 0.14, 12), M(sd * 1.02, 0.905, 0.16, -0.9 + Math.PI / 2, sd * 0.25, sd * -0.34), 0xffe23a);
        add(new T.CylinderGeometry(0.026, 0.026, 0.56, 6), M(sd * 0.30, 0.36, 0.22, 0, 0, sd * 1.05), 0xffffff);
      }
      // 반짝이는 작은 별 3개
      [[0, 0.62, 0.20, 0.26, 0xffe23a], [-0.30, 0.86, 0.0, 0.17, 0x9fe8ff], [0.30, 0.86, 0.0, 0.17, 0xffb0e8]].forEach(function (st) {
        const g = new T.ExtrudeGeometry(starShape(st[3], st[3] * 0.45, 5), { depth: 0.05, bevelEnabled: false });
        g.translate(0, 0, -0.025); g.rotateX(-0.9);
        add(g, M(st[0], st[1], st[2]), st[4]);
      });
    } else {
      /* 🪂 기본 낙하산 — 빨강·노랑·하늘·초록 줄무늬 돔 + 줄 8개 */
      const stripe = [0xff5a4f, 0xfff4dc, 0xffd23f, 0xfff4dc, 0x4fb8ff, 0xfff4dc, 0x59d97c, 0xfff4dc];
      const R = 1.62, th = Math.PI * 0.44;
      for (let i = 0; i < 8; i++) {
        const g = new T.SphereGeometry(R, 5, 6, i * Math.PI * 2 / 8, Math.PI * 2 / 8, 0, th);
        g.scale(1, 0.62, 1);
        add(g, M(0, 1.02, 0), stripe[i]);
      }
      // 돔 테두리 밴드 (흰 점선 느낌 링)
      const band = new T.TorusGeometry(R * Math.sin(th) + 0.01, 0.05, 6, 26);
      band.rotateX(Math.PI / 2);
      add(band, M(0, 1.02 + R * 0.62 * Math.cos(th), 0), 0xffffff);
      // 줄 8개
      const ry = 1.02 + R * 0.62 * Math.cos(th), rr = R * Math.sin(th) * 0.98;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + Math.PI / 8;
        const top = new V3(Math.cos(a) * rr, ry, Math.sin(a) * rr);
        const bot = new V3(Math.cos(a) * 0.16, 0.10, Math.sin(a) * 0.16);
        const rb = rodBetween(top, bot, 0.017, 0.017);
        add(rb.geo, rb.m, 0xf4f8ff);
      }
      // 멜빵 하네스
      add(U.roundedBoxGeometry(0.36, 0.14, 0.30, 0.06, 0.04), M(0, 0.06, 0.04), 0xff7a3c);
    }

    const mesh = new T.Mesh(gliderColorMerged(parts), gliderMat());
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
    mesh.name = 'gliderMesh_' + id;
    group.add(mesh);
    return { group: group, id: id, mesh: mesh };
  }
  function gliderColorMerged(parts) {
    const norm = parts.map(function (p) {
      let c = p.color;
      if (c == null) c = new T.Color(1, 1, 1);
      else if (!c.isColor) c = new T.Color(c);
      return { geo: p.geo, matrix: p.matrix || null, color: c };
    });
    return U.mergeGeos(norm, true);
  }

  function attachGlider(kart, id) {
    const g = buildGlider(id);
    g.group.visible = false;
    if (kart.car) kart.car.add(g.group);
    else kart.group.add(g.group);
    kart.glider = g;
  }

  /* ============================================================
     공개: KART.build(opts) 래퍼 — 기존 _baseBuild 결과에 파츠 적용
  ============================================================ */
  KART.applyParts = function (kart, opts) {
    if (!kart) return kart;
    const tire = KART.validTire((opts && opts.tire) || 'basic');
    const glider = KART.validGlider((opts && opts.glider) || 'parachute');
    kart.tireId = tire; kart.gliderId = glider;
    try { applyTire(kart, tire); } catch (e) { /* */ }
    try { attachGlider(kart, glider); } catch (e) { /* */ }
    return kart;
  };
})();
