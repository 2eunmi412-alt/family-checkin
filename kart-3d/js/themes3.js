/* ============================================================
   kart-3d-full — themes3.js  (2027-01-01f 신규 6코스 월드 빌더)
   7. coast 해안 고속도로 · 8. rainbow 무지개 스타로드 · 9. lava 용암 화산
   10. sky 하늘 구름성 · 11. candy 사탕 디저트 월드 · 12. town 우리 동네 아파트길
   모든 정적 소품은 병합(coloredGeo) / 인스턴싱으로 드로우콜 최소화
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const ENV = window.KENV;
  const V3 = T.Vector3;
  const THEMES = window.THEMES;
  const H = window.__THEME_HELPERS__;
  const M = H.M, frameBasisMat = H.frameBasisMat, BagAt = H.BagAt, stripeTex = H.stripeTex, instBlobs = H.instBlobs,
    coloredGeo = H.coloredGeo, defaultPlacements = H.defaultPlacements, addTrack = H.addTrack, setupShadow = H.setupShadow;

  function tex2(W, Hh, draw, opts) {
    const c = U.canvas(W, Hh), g = c.getContext('2d');
    draw(g, W, Hh);
    return TX.tex(c, opts || {});
  }
  function C(hex) { return new T.Color(hex); }
  let _TMP = null;
  function G(x, y, z, ry, sc) {
    // world placement matrix (optionally scaled)
    const s = sc == null ? 1 : sc;
    return new T.Matrix4().compose(new V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, 0)), new V3(s, s, s));
  }

  /* ============================================================
     7. 해안 고속도로 (맑은 바다 · 파도형 W자 해변길 · 야자수·등대·모래사장)
     ============================================================ */
  THEMES.coast = function (scene, renderer) {
    const api = { id: 'coast', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#0f52cc'], [0.16, '#1f6fe0'], [0.32, '#4598f0'], [0.44, '#86ccff'],
      [0.50, '#d8f6ff'], [0.52, '#78e0d0'], [0.58, '#2fbac4'], [0.74, '#159cb0'], [1.00, '#0c7e98'],
    ], { sun: 'rgba(255,250,210,0.9)', sunY: 0.40 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xcff2ff, 0.00145);
    scene.add(new T.HemisphereLight(0xe4f8ff, 0x2f9a8a, 0.94));
    scene.add(new T.AmbientLight(0xffffff, 0.10));
    const sun = new T.DirectionalLight(0xfff4d8, 3.9);
    const sunDir = new V3(-52, 88, 66).normalize();
    setupShadow(sun, 1536, 48);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'coast');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 에메랄드 바다 ---- */
    const waterTex = TX.water();
    waterTex.repeat.set(46, 46);
    const waterMat = new T.MeshStandardMaterial({ map: waterTex, color: 0x8cf0d4, roughness: 0.24, metalness: 0.12, envMapIntensity: 0.6 });
    const water = new T.Mesh(new T.PlaneGeometry(1700, 1700, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, 0.42, cz);
    water.name = 'water';
    scene.add(water);
    // 수면 반짝임
    (function () {
      const N = 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      const r = U.mulberry32(3939);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = cx + (r() * 2 - 1) * 170; pos[i * 3 + 1] = 0.5; pos[i * 3 + 2] = cz + (r() * 2 - 1) * 90;
        const k = 0.35 + r() * 0.65; col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.PointsMaterial({ map: U.glowTexture([255, 255, 255], null, 2.2), size: 1.6, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2;
      scene.add(pts);
    })();

    /* ---- 흰 모래사장 지형 ---- */
    const field = ENV.makeField(function (x, z) {
      let h = 1.25 + 0.55 * Math.sin(x * 0.052 + 0.6) * Math.cos(z * 0.061 - 0.3) + 0.32 * Math.sin((x + z) * 0.075 + 1.1);
      const dx = x - cx, dz = z - cz;
      const r = Math.sqrt(dx * dx + dz * dz * 0.86), a = Math.atan2(dz, dx);
      // 먼 바다 쪽은 지형이 가라앉아 바다가 보이게
      const seaMask = U.smoothstep(96, 150, r);
      h = U.lerp(h, -1.6, seaMask * (0.72 + 0.28 * Math.sin(a * 3.0 + 0.7)));
      // 먼 섬 언덕
      h += U.smoothstep(150, 235, r) * (13 + 5 * Math.sin(a * 4.0 + 1.2) + 2.5 * Math.sin(a * 9.0 + 0.3));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 150, x1: b.maxX + 150, z0: b.minZ - 120, z1: b.maxZ + 120 },
      step: 2.9, uvScale: 13, noiseSeed: 27, blades: 600, roughness: 0.96, envMapIntensity: 0.3,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 1.8) * Math.cos(z * 0.05 - 0.5);
        cA.setRGB(0.90, 0.83, 0.68); cB.setRGB(0.98, 0.93, 0.80); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 젖은 모래 (물가)
        const wet = 1 - U.smoothstep(0.35, 0.95, info.h);
        cC.setRGB(0.72, 0.68, 0.55); c.lerp(cC, wet * 0.75);
        // 바다 밑
        const deep = 1 - U.smoothstep(-1.2, 0.1, info.h);
        cC.setRGB(0.10, 0.56, 0.58); c.lerp(cC, deep * 0.9);
        // 먼 섬은 초록
        const far = U.smoothstep(9, 22, info.h);
        cC.setRGB(0.24, 0.60, 0.34); c.lerp(cC, far * 0.8);
        // 도로 가장자리
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.0, info.n.dist);
        cC.setRGB(0.86, 0.80, 0.66); c.lerp(cC, edge * 0.5);
      },
    }));
    scene.add(ENV.buildSkirt(0xe6d6b0, 0xc8b48a, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 140, 84, cz - 150, 1.35], [cx + 60, 96, cz - 190, 1.5], [cx + 190, 78, cz - 60, 1.2],
      [cx - 210, 92, cz - 20, 1.3], [cx + 150, 88, cz + 110, 1.25], [cx - 70, 90, cz + 130, 1.35],
    ], { color: 0xffffff, emissive: 0xe6f8ff, emissiveIntensity: 0.66 }));

    /* ---- 해안 고속도로 노면 ---- */
    const asphalt = TX.asphalt({ base: '#57606e', line: '#fff8e8', seed: 83, sand: 0.55 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.45 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff7a59, roughness: 0.45 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.45 }),
      railMat: new T.MeshStandardMaterial({ color: 0xb9854e, roughness: 0.82, metalness: 0.04 }),
      postMat: new T.MeshStandardMaterial({ color: 0x8a5c30, roughness: 0.86, metalness: 0.04 }),
      railOpts: { postStep: 3.4 },
      boardDefs: [
        { text: '해안 고속도로', bg1: '#2fd0d0', bg2: '#0f7fb8' },
        { text: 'COAST HIGHWAY', bg1: '#35b8f0', bg2: '#1458b0' },
        { text: '파도 질주', bg1: '#ff8a4a', bg2: '#d8421c' },
        { text: '야자수 클럽', bg1: '#3fd08a', bg2: '#128a5a' },
        { text: '등대 마을', bg1: '#ffd23f', bg2: '#e08600', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '모래사장 점프', bg1: '#ff7ab0', bg2: '#c83a80' },
        { text: '여름 바다', bg1: '#4fc3ff', bg2: '#1a63c8' },
        { text: '해변 그랑프리', bg1: '#7a6bff', bg2: '#3a24b8' },
      ],
    });

    /* ---- 야자수 (병합 1드로우 + 인스턴스 1드로우) ---- */
    (function () {
      const parts = [];
      const trunk = new T.CylinderGeometry(0.20, 0.34, 5.4, 6, 1);
      parts.push({ geo: trunk, matrix: M(0, 2.7, 0, 0, 0, 0.10), color: 0x9a6a3c });
      const frond = new T.ConeGeometry(0.62, 3.6, 4, 1);
      frond.translate(0, 1.8, 0);
      for (let k = 0; k < 7; k++) {
        const a = k * (Math.PI * 2 / 7);
        const q = new T.Quaternion().setFromEuler(new T.Euler(0, a, -1.28, 'YXZ'));
        const m = new T.Matrix4().compose(new V3(Math.cos(0) * 0, 5.15, 0), q, new V3(1.15, 1.0, 0.26));
        parts.push({ geo: frond, matrix: m, color: k % 2 ? 0x2f9a4a : 0x3fb85a });
      }
      // 코코넛
      [[0.3, 4.8, 0.2], [-0.25, 4.75, -0.2], [0.05, 4.7, -0.32]].forEach(function (p) {
        parts.push({ geo: new T.SphereGeometry(0.24, 7, 5), matrix: M(p[0], p[1], p[2]), color: 0x6a4322 });
      });
      const palmGeo = coloredGeo(parts);
      const rng = U.mulberry32(9091);
      const items = [], placed = [];
      function tryPalm(s, side, latAbs, sc) {
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * latAbs);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.6) return false;
        for (let k = 0; k < placed.length; k++) {
          if ((placed[k][0] - p.x) * (placed[k][0] - p.x) + (placed[k][1] - p.z) * (placed[k][1] - p.z) < 30) return false;
        }
        const y = Math.max(0.55, field.h(p.x, p.z)) - 0.15;
        placed.push([p.x, p.z]);
        items.push({ m: M(p.x, y, p.z, 0, rng() * 6.28, 0, sc, sc, sc) });
        return true;
      }
      let tries = 0;
      while (items.length < 58 && tries++ < 900) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const latAbs = HW + 3.0 + Math.pow(rng(), 1.5) * 10.5;
        tryPalm(s, side, latAbs, 0.85 + rng() * 0.55);
      }
      const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
      const mesh = U.makeInstanced(palmGeo, mat, items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      mesh.name = 'palms';
      scene.add(mesh);
    })();

    /* ---- 비치 파라솔 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const rng = U.mulberry32(4747);
      const cols = [0xff6f61, 0x4fc3ff, 0xffd23f, 0x7ae08a, 0xff8fc8, 0x9b8cff];
      let placed = 0, guard = 0;
      while (placed < 16 && guard++ < 260) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const lat = side * (HW + 2.8 + rng() * 3.6);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.4) continue;
        const y = field.h(p.x, p.z);
        if (y < 0.7) continue;
        const base = G(p.x, y, p.z, rng() * 6.28, 0.95 + rng() * 0.25);
        const col = cols[placed % cols.length];
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 2.5, 5), matrix: base.clone().multiply(M(0, 1.25, 0)), color: 0xf8f0e0 });
        parts.push({ geo: new T.ConeGeometry(1.75, 0.8, 10), matrix: base.clone().multiply(M(0, 2.65, 0, 0.12, 0, 0.08)), color: col });
        placed++;
      }
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
    })();

    /* ---- 등대 2기 + 바위 (병합) ---- */
    (function () {
      const parts = [];
      const spots = [[0.02, -1, HW + 10.5], [0.47, 1, HW + 11.5], [0.74, -1, HW + 9.0]];
      spots.forEach(function (sp, i) {
        const fr = KTRACK.getFrame(L * sp[0]);
        const p = fr.p.clone().addScaledVector(fr.r, sp[1] * sp[2]);
        const gy = Math.max(0.2, field.h(p.x, p.z));
        const base = G(p.x, gy, p.z, i * 1.3, 1.0);
        // 바위 받침
        const rock = new T.DodecahedronGeometry(3.4, 0);
        parts.push({ geo: rock, matrix: base.clone().multiply(M(0, 0.4, 0, 0.2, 0.4, 0.1, 1.15, 0.55, 1.05)), color: 0x8a8f96 });
        // 등대 탑 (흰색 + 빨간 띠 3줄)
        parts.push({ geo: new T.CylinderGeometry(1.05, 1.55, 8.6, 12), matrix: base.clone().multiply(M(0, 5.2, 0)), color: 0xfbfbff });
        [2.6, 5.2, 7.8].forEach(function (y) {
          parts.push({ geo: new T.CylinderGeometry(1.45 - y * 0.055, 1.55 - y * 0.055, 1.05, 12), matrix: base.clone().multiply(M(0, y, 0)), color: 0xe23a2f });
        });
        parts.push({ geo: new T.CylinderGeometry(1.75, 1.75, 0.36, 12), matrix: base.clone().multiply(M(0, 9.55, 0)), color: 0x3d4a60 });
        parts.push({ geo: new T.CylinderGeometry(0.95, 0.95, 1.25, 10), matrix: base.clone().multiply(M(0, 10.3, 0)), color: 0xfff2a8 });
        parts.push({ geo: new T.ConeGeometry(1.25, 1.4, 10), matrix: base.clone().multiply(M(0, 11.6, 0)), color: 0xe23a2f });
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, emissive: 0x222222, emissiveIntensity: 0.2 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      // 바다 위 바위들 (인스턴스)
      const rockGeo = new T.DodecahedronGeometry(1, 0);
      const items = [], rr = U.mulberry32(6161);
      let g2 = 0;
      while (items.length < 34 && g2++ < 300) {
        const s = rr() * L, side = rr() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 10 + rr() * 26));
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 6) continue;
        const sc = 1.2 + rr() * 2.6;
        items.push({ m: M(p.x, 0.3 + rr() * 0.4, p.z, 0, rr() * 6.28, 0, sc, sc * 0.65, sc) });
      }
      scene.add(U.makeInstanced(rockGeo, new T.MeshStandardMaterial({ color: 0x8f949c, roughness: 0.9 }), items, { castShadow: false, receiveShadow: true, frustumCulled: false }));
    })();

    /* ---- 출발 아치 (나무 아치 + 해변 배너) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.8;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.42, 0.52, Hh, 9), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0x9a6a3c });
        parts.push({ geo: new T.CylinderGeometry(0.75, 0.85, 0.5, 10), matrix: Gm.clone().multiply(M(s * PX, 0.25, 0)), color: 0xd8c8a8 });
        // 서핑보드 장식
        parts.push({ geo: U.roundedBoxGeometry(0.6, 2.6, 0.16, 0.3, 0.05), matrix: Gm.clone().multiply(M(s * (PX + 0.55), 3.0, 0, 0, 0, s * 0.16)), color: s > 0 ? 0x4fc3ff : 0xff7a59 });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.3, 0.5, 0.66, 0.18, 0.08), matrix: Gm.clone().multiply(M(0, Hh + 0.2, 0)), color: 0xb9854e });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('해안 고속도로 그랑프리', { w: 1280, h: 200, bg1: '#2fd0d0', bg2: '#0f6fb8', size: 0.54, check: true, stroke: 'rgba(4,40,60,0.95)', border: 'rgba(240,252,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.45, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.16 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.2, 0.4)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.2, -0.4, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 바닷바람 물보라 파티클 ---- */
    const spray = ENV.buildParticles({
      count: 360, texture: TX.snowFlake(), size: 0.46, opacity: 0.34, seed: 5522,
      colors: [0xffffff, 0xe6f8ff], hx: 30, hz: 34, y0: 0.5, y1: 9, vy: 0.2, vx: 2.4, vz: 0.5, sway: 0.9, swayF: 1.5, swayY: 0.4, speed: 1, name: 'coastSpray', renderOrder: 8,
    });
    scene.add(spray.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      waterTex.offset.set(t * 0.011, t * 0.018);
      spray.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     8. 무지개 스타로드 (별빛 우주 · 뒤틀린 별 입체 트랙 · 무지개 발광 도로)
     ============================================================ */
  function rainbowRoadTex() {
    return tex2(256, 1024, function (g, W, Hh) {
      const cols = ['#ff4d6d', '#ff9a3c', '#ffe14d', '#58e58c', '#35c3ff', '#9a6bff'];
      const bw = W / cols.length;
      cols.forEach(function (c, i) { g.fillStyle = c; g.fillRect(Math.floor(i * bw), 0, Math.ceil(bw) + 1, Hh); });
      const R = U.mulberry32(8181);
      // 길게 흐르는 별가루 빛줄기
      for (let i = 0; i < 90; i++) {
        const x = R() * W, y = R() * Hh, len = 30 + R() * 90;
        g.fillStyle = 'rgba(255,255,255,' + (0.06 + R() * 0.12).toFixed(3) + ')';
        g.fillRect(x, y, 1.5 + R() * 2.5, len);
      }
      for (let i = 0; i < 70; i++) {
        g.fillStyle = 'rgba(255,255,255,' + (0.45 + R() * 0.5).toFixed(2) + ')';
        const x = R() * W, y = R() * Hh, r = 0.8 + R() * 1.8;
        g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      }
      // 가장자리 흰 선
      g.fillStyle = 'rgba(255,255,255,0.94)';
      g.fillRect(18, 0, 10, Hh); g.fillRect(W - 28, 0, 10, Hh);
      // 가운데 흰 점선
      for (let k = 0; k < 5; k++) g.fillRect(W / 2 - 7, k * Hh / 5 + (Hh / 5 - 104) / 2, 14, 104);
    }, { repeatY: true, aniso: 16 });
  }

  THEMES.rainbow = function (scene, renderer) {
    const api = { id: 'rainbow', night: true };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#03011a'], [0.20, '#0a0630'], [0.36, '#1c1160'], [0.455, '#3a2496'],
      [0.495, '#8f6cff'], [0.512, '#2a1a70'], [0.56, '#100a38'], [1.00, '#04021a'],
    ]);
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0x150c44, 0.0022);
    const stars = ENV.buildStars(1900, 420);
    scene.add(stars);
    scene.add(new T.HemisphereLight(0x9f8cff, 0x1a1040, 0.66));
    scene.add(new T.AmbientLight(0x8a7cff, 0.12));
    const moonLight = new T.DirectionalLight(0xfff0ff, 1.65);
    const ldir = new V3(0.24, 0.5, -0.8).normalize();
    setupShadow(moonLight, 1024, 50);
    scene.add(moonLight); scene.add(moonLight.target);
    api.sun = moonLight; api.sunDir = ldir; api.sunDist = 115;
    const fill = new T.DirectionalLight(0x6fd8ff, 0.55);
    fill.position.set(cx + 50, 70, cz - 60);
    scene.add(fill);
    const rt = ENV.buildEnvMap(renderer, 'rainbow');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 무지개 발광 도로 ---- */
    const roadTex = rainbowRoadTex();
    const rainbowMat = new T.MeshStandardMaterial({
      map: roadTex, emissive: 0xffffff, emissiveMap: roadTex, emissiveIntensity: 0.66,
      roughness: 0.32, metalness: 0.12, envMapIntensity: 0.7,
    });
    const shadowGlow = new T.MeshStandardMaterial({ color: 0x1a1240, roughness: 0.9, metalness: 0, transparent: true, opacity: 0.0 });
    addTrack(scene, {
      roadMat: rainbowMat,
      curbA: new T.MeshStandardMaterial({ color: 0xff6fd0, emissive: 0xff3fc0, emissiveIntensity: 0.85, roughness: 0.35 }),
      curbB: new T.MeshStandardMaterial({ color: 0x59e8ff, emissive: 0x22c8ff, emissiveIntensity: 0.85, roughness: 0.35 }),
      railMat: new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }),
      postMat: new T.MeshBasicMaterial({ color: 0xe0c4ff, transparent: true, opacity: 0.72, toneMapped: false }),
      railOpts: { postStep: 4.6 },
      boardDefs: [
        { text: '무지개 스타로드', bg1: '#7a4dff', bg2: '#2a1470' },
        { text: 'STAR ROAD', bg1: '#ff5fd0', bg2: '#8a1a8a' },
        { text: '은하수 질주', bg1: '#35c3ff', bg2: '#123a9a' },
        { text: '별가루 컵', bg1: '#ffd23f', bg2: '#e0661a', fg: '#4a2400', stroke: 'rgba(60,24,0,.95)' },
        { text: '우주 그랑프리', bg1: '#58e58c', bg2: '#128a5a' },
        { text: '星の道', bg1: '#9a6bff', bg2: '#3a1a9a' },
        { text: '무지개 질주', bg1: '#ff8a4a', bg2: '#c8321c' },
        { text: 'COSMIC DRIFT', bg1: '#4fc3ff', bg2: '#1a4fc0' },
      ],
      boardEmissive: 0.55,
    });
    // 트랙 아래 발광 스커트 (우주에 뜬 얇은 별빛 단면)
    scene.add(ENV.buildSkirt(0x2a1a70, 0x120a3c, 1.5));

    // 별가루 광류 (트랙 아래로 흐르는 점선 빛)
    (function () {
      const N = 520, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      const r = U.mulberry32(1229);
      const pal = [[1, 0.3, 0.55], [1, 0.62, 0.24], [1, 0.88, 0.3], [0.35, 0.9, 0.55], [0.2, 0.76, 1], [0.6, 0.42, 1]];
      for (let i = 0; i < N; i++) {
        const s = r() * L, fr = KTRACK.getFrame(s), lat = (r() * 2 - 1) * (HW + 3.5);
        const p = fr.p.clone().addScaledVector(fr.r, lat).addScaledVector(fr.u, 0.1 + r() * 0.5);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const c = pal[i % pal.length];
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.PointsMaterial({ map: U.glowTexture([255, 255, 255], null, 2.0), size: 0.95, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4; pts.name = 'starDust';
      scene.add(pts);
    })();

    /* ---- 떠 있는 행성 3개 + 고리 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const defs = [
        { x: cx - 86, y: 34, z: cz - 78, r: 16, col: 0xc7a4ff, ring: 0xff8fd8, band: 0x8a63ff },
        { x: cx + 92, y: 26, z: cz - 40, r: 11, col: 0x8fe6ff, ring: 0xffe066, band: 0x4fb8ff },
        { x: cx + 40, y: 44, z: cz + 96, r: 13, col: 0xffb8d8, ring: 0xb8a0ff, band: 0xff7fc0 },
      ];
      defs.forEach(function (d, i) {
        const base = G(d.x, d.y, d.z, i * 1.1, 1);
        parts.push({ geo: new T.SphereGeometry(d.r, 20, 14), matrix: base.clone().multiply(M(0, 0, 0)), color: d.col });
        // 줄무늬 띠
        parts.push({ geo: new T.SphereGeometry(d.r * 1.012, 20, 14, 0, Math.PI * 2, 0.9, 0.34), matrix: base.clone().multiply(M(0, 0, 0)), color: d.band });
        parts.push({ geo: new T.TorusGeometry(d.r * 1.62, d.r * 0.10, 8, 42), matrix: base.clone().multiply(M(0, 0, 0, Math.PI / 2 - 0.32, 0.4, 0.1)), color: d.ring });
        parts.push({ geo: new T.TorusGeometry(d.r * 1.95, d.r * 0.055, 6, 42), matrix: base.clone().multiply(M(0, 0, 0, Math.PI / 2 - 0.32, 0.4, 0.1)), color: d.ring });
      });
      // 작은 달들
      const rr = U.mulberry32(3232);
      for (let i = 0; i < 7; i++) {
        const s = rr() * L, fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, (rr() < 0.5 ? -1 : 1) * (HW + 18 + rr() * 22)).addScaledVector(fr.u, 6 + rr() * 14);
        parts.push({ geo: new T.SphereGeometry(1.4 + rr() * 2.4, 12, 9), matrix: G(p.x, p.y, p.z, 0, 1), color: [0xffe066, 0x9fe6ff, 0xffb0e0][i % 3] });
      }
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, emissive: 0x6a4ad0, emissiveIntensity: 0.36 }));
      mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
      mesh.name = 'planets';
      scene.add(mesh);
    })();

    /* ---- 무지개 별 아치 (결승선) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 2.0, Hh = 5.4;
      const parts = [];
      const rb = [0xff4d6d, 0xff9a3c, 0xffe14d, 0x58e58c, 0x35c3ff, 0x9a6bff];
      rb.forEach(function (col, i) {
        const rad = PX - i * 0.06;
        parts.push({ geo: new T.TorusGeometry(rad, 0.34, 8, 34, Math.PI), matrix: Gm.clone().multiply(M(0, Hh + i * 0.32, 0)), color: col });
      });
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.55, 0.72, Hh, 10), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xf4f0ff });
        // 별 장식
        parts.push({ geo: new T.OctahedronGeometry(0.8, 0), matrix: Gm.clone().multiply(M(s * PX, Hh + 0.9, 0, 0, 0.4, 0)), color: 0xffe066 });
      }
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
      mesh.frustumCulled = false;
      scene.add(mesh);
      // 리본 배너
      const banTex = TX.banner('무지개 스타로드 그랑프리', { w: 1280, h: 200, bg1: '#7a4dff', bg2: '#2a1470', size: 0.52, check: false, stroke: 'rgba(10,4,40,0.95)', border: 'rgba(255,214,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.7 });
      const banParts = [
        { geo: new T.PlaneGeometry(11.6, 1.12), matrix: Gm.clone().multiply(M(0, Hh + 0.55, 0.45)) },
        { geo: new T.PlaneGeometry(11.6, 1.12), matrix: Gm.clone().multiply(M(0, Hh + 0.55, -0.45, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 우주 별가루 파티클 (위로 천천히 떠오름) ---- */
    const starDust = ENV.buildParticles({
      count: 620, texture: U.glowTexture([255, 255, 255], null, 1.8), size: 0.55, opacity: 0.85, additive: true, seed: 4141,
      colors: [0xffffff, 0xff9fe0, 0x9fe6ff, 0xffe08a, 0xb8a0ff],
      hx: 30, hz: 34, y0: 0.5, y1: 14, vy: 0.35, vx: 0.25, vz: 0.15, sway: 0.8, swayF: 1.1, swayY: 0.35, speed: 1, name: 'starDustFall', renderOrder: 8,
    });
    scene.add(starDust.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      stars.position.set(camPos.x * 0.3, 0, camPos.z * 0.3);
      roadTex.offset.y = -(t * 0.10) % 1;
      starDust.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     9. 용암 화산 (붉은 용암 협곡 · 왕관형 급커브 · 검은 현무암 도로)
     ============================================================ */
  function lavaTex() {
    return tex2(512, 512, function (g, W, Hh) {
      g.fillStyle = '#1c0a08'; g.fillRect(0, 0, W, Hh);
      const R = U.mulberry32(6661);
      for (let i = 0; i < 46; i++) {
        const x = R() * W, y = R() * Hh, r = 26 + R() * 70;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,236,140,0.98)');
        gr.addColorStop(0.22, 'rgba(255,150,40,0.95)');
        gr.addColorStop(0.55, 'rgba(220,64,16,0.72)');
        gr.addColorStop(1, 'rgba(70,14,8,0)');
        g.fillStyle = gr;
        for (let tx = -1; tx <= 1; tx++) for (let ty = -1; ty <= 1; ty++) {
          g.beginPath(); g.ellipse(x + tx * W, y + ty * Hh, r, r * (0.55 + R() * 0.55), R() * 3, 0, 6.3); g.fill();
        }
      }
      // 식은 현무암 판
      for (let i = 0; i < 64; i++) {
        const x = R() * W, y = R() * Hh, r = 8 + R() * 26;
        g.fillStyle = 'rgba(22,12,10,' + (0.55 + R() * 0.4).toFixed(2) + ')';
        for (let tx = -1; tx <= 1; tx++) for (let ty = -1; ty <= 1; ty++) {
          g.beginPath(); g.ellipse(x + tx * W, y + ty * Hh, r, r * (0.6 + R() * 0.5), R() * 3, 0, 6.3); g.fill();
        }
      }
    }, { repeat: true, aniso: 8 });
  }

  THEMES.lava = function (scene, renderer) {
    const api = { id: 'lava', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#140408'], [0.20, '#2c0a0c'], [0.38, '#5c160e'], [0.47, '#b83a12'],
      [0.50, '#ff8a2a'], [0.53, '#5a1a10'], [0.64, '#2a0c0a'], [1.00, '#160606'],
    ], { sun: 'rgba(255,150,60,0.9)', sunY: 0.47 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0x4a1410, 0.0036);
    scene.add(new T.HemisphereLight(0xff9a5c, 0x241008, 0.74));
    scene.add(new T.AmbientLight(0xff7a3a, 0.10));
    const sun = new T.DirectionalLight(0xffb070, 2.7);
    const sunDir = new V3(-44, 74, 52).normalize();
    setupShadow(sun, 1536, 48);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'lava');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 흐르는 용암 바다 ---- */
    const lavaT = lavaTex();
    lavaT.repeat.set(22, 22);
    const lavaMat = new T.MeshBasicMaterial({ map: lavaT, toneMapped: false, color: 0xffffff });
    const lava = new T.Mesh(new T.PlaneGeometry(1500, 1500, 1, 1), lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(cx, 1.38, cz);
    lava.name = 'lavaSea';
    scene.add(lava);

    /* ---- 현무암 협곡 지형 ---- */
    const field = ENV.makeField(function (x, z) {
      let h = 0.62 + 0.62 * Math.sin(x * 0.062 + 1.0) * Math.cos(z * 0.058) + 0.42 * Math.sin((x + z) * 0.05 + 0.4);
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz * 0.9), a = Math.atan2(dz, dx);
      h += U.smoothstep(96, 190, r) * (18 + 8 * Math.sin(a * 3.0 + 0.8) + 3 * Math.sin(a * 8.0 + 1.6));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 130, x1: b.maxX + 130, z0: b.minZ - 120, z1: b.maxZ + 120 },
      step: 2.8, uvScale: 12, noiseSeed: 44, blades: 300, roughness: 0.95, envMapIntensity: 0.22,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.075 + Math.sin(z * 0.06) * 2.0) * Math.cos(z * 0.066 - 0.4);
        cA.setRGB(0.10, 0.075, 0.07); cB.setRGB(0.20, 0.14, 0.12); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 식어가는 붉은 균열
        const crack = U.smoothstep(0.72, 0.96, 0.5 + 0.5 * Math.sin(x * 0.125 + 1.4) * Math.sin(z * 0.11 + 0.5));
        cC.setRGB(0.86, 0.26, 0.08); c.lerp(cC, crack * 0.55);
        // 용암에 잠긴 낮은 곳은 주황빛
        const low = 1 - U.smoothstep(1.28, 1.95, info.h);
        cC.setRGB(1.0, 0.46, 0.12); c.lerp(cC, low * 0.72);
        // 먼 화산 능선은 어두운 회색
        const far = U.smoothstep(11, 30, info.h);
        cC.setRGB(0.16, 0.13, 0.13); c.lerp(cC, far * 0.7);
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.0, info.n.dist);
        cC.setRGB(0.14, 0.11, 0.10); c.lerp(cC, edge * 0.55);
      },
    }));
    scene.add(ENV.buildSkirt(0x2a1c18, 0x160e0c, 1.9));
    scene.add(ENV.buildClouds([
      [cx - 120, 78, cz - 140, 1.4], [cx + 80, 90, cz - 170, 1.55], [cx + 160, 74, cz + 60, 1.3],
      [cx - 150, 82, cz + 90, 1.35], [cx - 30, 96, cz + 150, 1.45],
    ], { color: 0x5a4038, emissive: 0x8a2a12, emissiveIntensity: 0.5 }));

    /* ---- 화산 2개 + 분출 기둥 ---- */
    (function () {
      const parts = [];
      const glowParts = [];
      const defs = [
        { x: cx - 15, z: cz - 98, h: 38, r: 34 },
        { x: cx + 138, z: cz + 74, h: 46, r: 40 },
      ];
      defs.forEach(function (d, i) {
        const gy = field.h(d.x, d.z);
        const base = G(d.x, gy - 1.6, d.z, 0.4 * i, 1);
        parts.push({ geo: new T.ConeGeometry(d.r, d.h, 12, 2), matrix: base.clone().multiply(M(0, d.h / 2, 0)), color: 0x2c2220 });
        parts.push({ geo: new T.CylinderGeometry(d.r * 0.26, d.r * 0.30, 2.4, 12), matrix: base.clone().multiply(M(0, d.h + 0.1, 0)), color: 0xff7a22 });
        // 흘러내리는 용암 줄기
        [[0.4, 0.95], [-0.6, 0.8], [0.05, 1.0]].forEach(function (sd, k) {
          parts.push({ geo: new T.ConeGeometry(d.r * 0.10, d.h * 0.84, 5), matrix: base.clone().multiply(M(sd[0] * d.r * 0.55, d.h * 0.42, sd[1] * d.r * 0.42, 0.18 * sd[0], 0, -0.14 * sd[0], 1, 1, 0.45)), color: k === 1 ? 0xff9a2a : 0xe8521a });
        });
        // 분출 기둥 (가산 발광 · 가늘고 길게)
        const colH = 30 + i * 9;
        glowParts.push({ geo: new T.CylinderGeometry(d.r * 0.055, d.r * 0.11, colH, 8, 1, true), matrix: base.clone().multiply(M(0, d.h + colH / 2, 0)), color: i % 2 ? 0xff7a22 : 0xffa030 });
        glowParts.push({ geo: new T.ConeGeometry(d.r * 0.24, 9, 10, 1, true), matrix: base.clone().multiply(M(0, d.h + colH + 3.5, 0)), color: 0xffc050 });
        glowParts.push({ geo: new T.SphereGeometry(d.r * 0.16, 10, 7), matrix: base.clone().multiply(M(0, d.h + colH + 4.0, 0)), color: 0xffd878 });
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 }));
      mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
      scene.add(mesh);
      const glow = new T.Mesh(coloredGeo(glowParts), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
      glow.frustumCulled = false; glow.name = 'eruption';
      scene.add(glow);
      api._eruption = glow;
    })();

    /* ---- 화산 바위 (인스턴스) ---- */
    (function () {
      const geo = new T.DodecahedronGeometry(1, 0);
      const items = [], rr = U.mulberry32(2323);
      let g2 = 0;
      while (items.length < 60 && g2++ < 500) {
        const s = rr() * L, side = rr() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 2.4 + rr() * 9));
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.0) continue;
        const sc = 0.6 + rr() * 1.9;
        items.push({ m: M(p.x, field.h(p.x, p.z) + sc * 0.25, p.z, (rr() - 0.5) * 0.6, rr() * 6.28, (rr() - 0.5) * 0.6, sc, sc * 0.8, sc) });
      }
      scene.add(U.makeInstanced(geo, new T.MeshStandardMaterial({ color: 0x2e2624, roughness: 0.9, metalness: 0.05 }), items, { castShadow: true, receiveShadow: true, frustumCulled: false }));
    })();

    /* ---- 검은 현무암 도로 ---- */
    const asphalt = TX.asphalt({ base: '#241c1a', line: '#ff8a2a', seed: 95 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.35 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff6a1e, emissive: 0xff5a12, emissiveIntensity: 0.55, roughness: 0.5 }),
      curbB: new T.MeshStandardMaterial({ color: 0x2a2220, roughness: 0.7 }),
      railMat: new T.MeshStandardMaterial({ color: 0x4a3a34, roughness: 0.55, metalness: 0.55, envMapIntensity: 0.6 }),
      postMat: new T.MeshStandardMaterial({ color: 0x2a201c, roughness: 0.7, metalness: 0.3 }),
      railOpts: { postStep: 4.0 },
      boardDefs: [
        { text: '용암 화산', bg1: '#ff6a1e', bg2: '#8a1a10' },
        { text: 'VOLCANO RUN', bg1: '#ffb02e', bg2: '#c8420c', fg: '#3a1400', stroke: 'rgba(60,20,0,.95)' },
        { text: '불꽃 질주', bg1: '#e2331c', bg2: '#6a0c08' },
        { text: '용암 협곡', bg1: '#3a2e2a', bg2: '#160e0c' },
        { text: '화산 그랑프리', bg1: '#ff8a2a', bg2: '#b8360c' },
        { text: 'LAVA CUP', bg1: '#ffd23f', bg2: '#e0661a', fg: '#4a2400', stroke: 'rgba(60,24,0,.95)' },
        { text: '현무암 로드', bg1: '#4a3a34', bg2: '#1c1210' },
        { text: '불의 산맥', bg1: '#c83a1a', bg2: '#5a0e08' },
      ],
      boardEmissive: 0.18,
    });

    /* ---- 용암 아치 (결승선) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 2.0, Hh = 6.0;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: new T.DodecahedronGeometry(1.5, 0), matrix: Gm.clone().multiply(M(s * PX, 1.0, 0, 0.2, 0.5, 0.1, 0.9, 1.6, 0.9)), color: 0x2e2422 });
        parts.push({ geo: new T.DodecahedronGeometry(1.35, 0), matrix: Gm.clone().multiply(M(s * PX, 3.4, 0.1, 0.5, 1.1, 0.2, 0.85, 1.5, 0.85)), color: 0x3a2c28 });
        parts.push({ geo: new T.DodecahedronGeometry(1.2, 0), matrix: Gm.clone().multiply(M(s * PX, 5.4, 0, 0.1, 0.7, 0.3, 0.88, 1.3, 0.88)), color: 0x2e2422 });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 0.9, 1.0, 1.1, 0.3, 0.12), matrix: Gm.clone().multiply(M(0, Hh + 0.3, 0)), color: 0x3a2420 });
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 - 0.6, 0.34, 0.5, 0.16, 0.08), matrix: Gm.clone().multiply(M(0, Hh + 0.95, 0)), color: 0xff7a22 });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, emissive: 0x662008, emissiveIntensity: 0.25 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('용암 화산 그랑프리', { w: 1280, h: 200, bg1: '#ff6a1e', bg2: '#8a1a10', size: 0.54, check: true, stroke: 'rgba(40,8,4,0.95)', border: 'rgba(255,236,200,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.25 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.3, 0.62)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.3, -0.62, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 붉은 불씨 파티클 (위로 상승) ---- */
    const embers = ENV.buildParticles({
      count: 560, texture: U.glowTexture([255, 170, 70], null, 1.8), size: 0.5, opacity: 0.9, additive: true, seed: 7373,
      colors: [0xffb040, 0xff6a20, 0xffe080, 0xff4a1a],
      hx: 28, hz: 34, y0: 0.6, y1: 22, vy: 2.4, vx: 0.4, vz: 0.3, sway: 1.0, swayF: 1.6, swayY: 0.5, speed: 1.1, name: 'embers', renderOrder: 8,
    });
    scene.add(embers.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      lavaT.offset.set(t * 0.008, -(t * 0.014) % 1);
      embers.update(dt, t, camPos);
      if (api._eruption) api._eruption.material.opacity = 0.42 + 0.1 * Math.sin(t * 3.1);
    };
    return api;
  };

  /* ============================================================
     10. 하늘 구름성 (구름 바다 위 하늘 리본 S자 고공 트랙 · 파스텔 성벽 · 무지개 아치)
     ============================================================ */
  THEMES.sky = function (scene, renderer) {
    const api = { id: 'sky', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#2368d8'], [0.18, '#3f8ef0'], [0.34, '#6fb2f8'], [0.45, '#a9d6ff'],
      [0.50, '#e2f4ff'], [0.53, '#bfe4ff'], [0.68, '#a3d2ff'], [1.00, '#8fc4f6'],
    ], { sun: 'rgba(255,252,232,0.92)', sunY: 0.38 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xd6ecff, 0.00085);
    scene.add(new T.HemisphereLight(0xe6f2ff, 0x9fc0ee, 0.84));
    scene.add(new T.AmbientLight(0xffffff, 0.10));
    const sun = new T.DirectionalLight(0xfff6e2, 3.05);
    const sunDir = new V3(-50, 92, 62).normalize();
    setupShadow(sun, 1536, 50);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 125;
    const rt = ENV.buildEnvMap(renderer, 'sky');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 폭신한 3D 구름 바다 (트랙 아래 + 먼 하늘) ---- */
    (function () {
      const spots = [];
      const r = U.mulberry32(7171);
      // 트랙 아래 구름 바다 (구름 꼭대기가 트랙 y18 아래로 오도록 낮게)
      for (let i = 0; i < 36; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (16 + r() * 72));
        spots.push([p.x, -7.0 - r() * 4.0, p.z, 0.8 + r() * 0.55]);
      }
      // 가운데 아래 구름
      for (let i = 0; i < 16; i++) {
        spots.push([cx + (r() * 2 - 1) * 115, -7.5 - r() * 3.5, cz + (r() * 2 - 1) * 95, 0.9 + r() * 0.5]);
      }
      // 높은 하늘 구름 (트랙 위로)
      for (let i = 0; i < 14; i++) {
        spots.push([cx + (r() * 2 - 1) * 200, 50 + r() * 24, cz + (r() * 2 - 1) * 180, 1.0 + r() * 0.65]);
      }
      scene.add(ENV.buildClouds(spots, { color: 0xffffff, emissive: 0xc2dcf8, emissiveIntensity: 0.34 }));
    })();

    /* ---- 하늘 리본 트랙 ---- */
    const asphalt = TX.asphalt({ base: '#5484c8', line: '#ffffff', seed: 63, frost: 0.18 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.58, metalness: 0.04, envMapIntensity: 0.65 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff8fc4, roughness: 0.42 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff7fb, roughness: 0.42 }),
      railMat: new T.MeshStandardMaterial({ color: 0xf6dca0, roughness: 0.32, metalness: 0.6, envMapIntensity: 1.0 }),
      postMat: new T.MeshStandardMaterial({ color: 0xffb8d2, roughness: 0.42, metalness: 0.3 }),
      boardDefs: [
        { text: '하늘 구름성', bg1: '#5aa8f6', bg2: '#2468c8' },
        { text: 'SKY RIBBON', bg1: '#ff9ecb', bg2: '#c84a90' },
        { text: '구름 위 질주', bg1: '#7fd8ff', bg2: '#2a8ad0' },
        { text: '무지개 아치', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '천사 구름', bg1: '#c9b8ff', bg2: '#6a4ad0' },
        { text: '별빛 산책', bg1: '#8fe6c8', bg2: '#1f9a78' },
        { text: '바람의 언덕', bg1: '#ffb8a8', bg2: '#d85a5a' },
        { text: 'CLOUD CASTLE', bg1: '#4fb8ff', bg2: '#1a4fc8' },
      ],
    });
    scene.add(ENV.buildSkirt(0xf4faff, 0xcfe4ff, 1.6));

    /* ---- 파스텔 성벽 3곳 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const defs = [
        { f: 0.18, side: 1, lat: HW + 12, wall: 0xffc4ac, roof: 0xff6fa4, tower: 0xffe4d4 },
        { f: 0.52, side: -1, lat: HW + 13, wall: 0xa8e8d0, roof: 0x6fb8ff, tower: 0xe4fff6 },
        { f: 0.82, side: 1, lat: HW + 12, wall: 0xcbb8ff, roof: 0xffc23f, tower: 0xf2ecff },
      ];
      defs.forEach(function (d) {
        const fr = KTRACK.getFrame(L * d.f);
        const p = fr.p.clone().addScaledVector(fr.r, d.side * d.lat);
        const y = fr.p.y - 2.4;
        const base = G(p.x, y, p.z, 0.6 * d.f * 6, 1);
        // 성벽 (성가퀴 = 작은 상자 반복)
        parts.push({ geo: U.roundedBoxGeometry(15.0, 4.6, 3.0, 0.4, 0.18), matrix: base.clone().multiply(M(0, 2.3, 0)), color: d.wall });
        for (let k = -3; k <= 3; k++) {
          parts.push({ geo: U.roundedBoxGeometry(1.25, 1.15, 1.0, 0.16, 0.08), matrix: base.clone().multiply(M(k * 2.15, 5.15, 0)), color: d.wall });
        }
        // 탑 3개 + 원뿔 지붕 + 깃발
        [-7.6, 0, 7.6].forEach(function (tx, ti) {
          const th = ti === 1 ? 9.4 : 7.2;
          parts.push({ geo: new T.CylinderGeometry(1.55, 1.8, th, 12), matrix: base.clone().multiply(M(tx, th / 2, 0)), color: d.tower });
          parts.push({ geo: new T.ConeGeometry(2.25, 3.4, 12), matrix: base.clone().multiply(M(tx, th + 1.7, 0)), color: d.roof });
          parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 1.5, 5), matrix: base.clone().multiply(M(tx, th + 4.0, 0)), color: 0xfff4d0 });
          parts.push({ geo: new T.ConeGeometry(0.38, 0.9, 4), matrix: base.clone().multiply(M(tx + 0.42, th + 4.45, 0, 0, 0, -Math.PI / 2)), color: 0xff7a8a });
        });
        // 문 (아치)
        parts.push({ geo: U.roundedBoxGeometry(2.4, 3.0, 3.4, 0.9, 0.1), matrix: base.clone().multiply(M(0, 1.6, 0)), color: 0xb88a5a });
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.name = 'skyCastles';
      scene.add(mesh);
    })();

    /* ---- 무지개 아치 3개 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const rb = [0xff5d7a, 0xff9a3c, 0xffe14d, 0x58e58c, 0x35c3ff, 0xa06bff];
      [0.16, 0.48, 0.80].forEach(function (f) {
        const fr = KTRACK.getFrame(L * f);
        const Gm = frameBasisMat(fr, 0, 0);
        const PX = (fr.hw || HW) + 2.2;
        rb.forEach(function (col, i) {
          parts.push({ geo: new T.TorusGeometry(PX - i * 0.08, 0.36, 8, 30, Math.PI), matrix: Gm.clone().multiply(M(0, 5.2 + i * 0.3, 0)), color: col });
        });
        for (let s = -1; s <= 1; s += 2) {
          parts.push({ geo: new T.CylinderGeometry(0.4, 0.55, 5.2, 8), matrix: Gm.clone().multiply(M(s * PX, 2.6, 0)), color: 0xffffff });
        }
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.12 }));
      mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
      mesh.name = 'rainbowArches';
      scene.add(mesh);
    })();

    /* ---- 출발 아치 (하늘 성문) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 6.0;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.75, 0.95, Hh, 12), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xfff6fb });
        parts.push({ geo: new T.ConeGeometry(1.2, 2.0, 12), matrix: Gm.clone().multiply(M(s * PX, Hh + 1.0, 0)), color: 0x8fd0ff });
        parts.push({ geo: new T.TorusGeometry(0.95, 0.16, 6, 18), matrix: Gm.clone().multiply(M(s * PX, 1.2, 0, Math.PI / 2, 0, 0)), color: 0xff8fc4 });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.9, 1.2, 0.3, 0.12), matrix: Gm.clone().multiply(M(0, Hh + 0.2, 0)), color: 0xfff6fb });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('하늘 구름성 그랑프리', { w: 1280, h: 200, bg1: '#5aa8f6', bg2: '#2468c8', size: 0.54, check: true, stroke: 'rgba(8,30,80,0.95)', border: 'rgba(240,250,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.18 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.2, 0.64)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.2, -0.64, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 구름 입자 (둥실둥실) ---- */
    const puffs = ENV.buildParticles({
      count: 300, texture: TX.softBlob(), size: 1.5, opacity: 0.5, seed: 2828,
      colors: [0xffffff, 0xf4fbff, 0xe6f4ff],
      hx: 30, hz: 36, y0: 2, y1: 26, vy: 0.25, vx: 0.9, vz: 0.3, sway: 0.8, swayF: 0.9, swayY: 0.3, speed: 1, name: 'cloudPuffs', renderOrder: 6,
    });
    scene.add(puffs.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      puffs.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     11. 사탕 디저트 월드 (분홍·민트 도로 · 하트 모양 코스 · 롤리팝·마카롱·아이스크림)
     ============================================================ */
  function candyRoadTex() {
    return tex2(256, 512, function (g, W, Hh) {
      g.fillStyle = '#ff9ecb'; g.fillRect(0, 0, W, Hh);
      // 민트 사선 캔디 줄무늬
      g.save(); g.translate(W / 2, Hh / 2); g.rotate(-Math.PI / 4); g.translate(-W, -Hh);
      g.fillStyle = '#8fe6c8';
      for (let i = 0; i < 30; i++) g.fillRect(i * 64, 0, 30, Hh * 3);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 30; i++) g.fillRect(i * 64 + 34, 0, 8, Hh * 3);
      g.restore();
      const R = U.mulberry32(3388);
      // 스프링클
      const cols = ['#ffffff', '#ffe14d', '#7fd8ff', '#ff6fa8', '#b89bff', '#7ae08a'];
      for (let i = 0; i < 130; i++) {
        g.save(); g.translate(R() * W, R() * Hh); g.rotate(R() * 6.28);
        g.fillStyle = cols[Math.floor(R() * cols.length)];
        g.fillRect(-4, -1.4, 8 + R() * 5, 2.8 + R() * 1.4);
        g.restore();
      }
      // 가장자리 흰 선 + 가운데 점선
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.fillRect(18, 0, 10, Hh); g.fillRect(W - 28, 0, 10, Hh);
      for (let k = 0; k < 5; k++) g.fillRect(W / 2 - 8, k * Hh / 5 + (Hh / 5 - 92) / 2, 16, 92);
    }, { repeatY: true, aniso: 16 });
  }

  THEMES.candy = function (scene, renderer) {
    const api = { id: 'candy', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#ff8fc4'], [0.16, '#ffa8d4'], [0.32, '#ffc8e6'], [0.44, '#fff0f8'],
      [0.50, '#fff8fc'], [0.525, '#d8f7ec'], [0.60, '#b0ecd8'], [0.78, '#9ae4cc'], [1.00, '#8adcc4'],
    ], { sun: 'rgba(255,250,235,0.9)', sunY: 0.42 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xffe4f2, 0.00135);
    scene.add(new T.HemisphereLight(0xfff4fa, 0x8fd8b8, 0.98));
    scene.add(new T.AmbientLight(0xfff0f8, 0.14));
    const sun = new T.DirectionalLight(0xfff4f4, 3.6);
    const sunDir = new V3(-50, 86, 60).normalize();
    setupShadow(sun, 1536, 48);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'candy');
    scene.environment = rt.texture; api.envRT = rt;

    const field = ENV.makeField(function (x, z) {
      let h = 1.1 + 1.5 * Math.sin(x * 0.042 + 0.5) * Math.cos(z * 0.038 - 0.2) + 0.7 * Math.sin((x + z) * 0.06 + 1.0);
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz * 0.9), a = Math.atan2(dz, dx);
      h += U.smoothstep(92, 190, r) * (15 + 6 * Math.sin(a * 3.0 + 0.4) + 3 * Math.sin(a * 9.0 + 1.2));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 115, x1: b.maxX + 115, z0: b.minZ - 115, z1: b.maxZ + 115 },
      step: 2.7, uvScale: 12, noiseSeed: 52, blades: 500, roughness: 0.78, envMapIntensity: 0.4,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.085 + Math.sin(z * 0.06) * 1.8) * Math.cos(z * 0.072 - 0.5);
        const t2 = 0.5 + 0.5 * Math.sin(x * 0.031 + 1.1) * Math.sin(z * 0.035 + 0.4);
        cA.setRGB(1.0, 0.62, 0.80); cB.setRGB(0.60, 0.90, 0.78); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        cC.setRGB(1.0, 0.90, 0.62); c.lerp(cC, U.clamp(t2, 0, 1) * 0.55);
        const far = U.smoothstep(10, 26, info.h); cC.setRGB(0.98, 0.80, 0.90); c.lerp(cC, far * 0.6);
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.2, info.n.dist); cC.setRGB(1.0, 0.88, 0.94); c.lerp(cC, edge * 0.5);
      },
    }));
    scene.add(ENV.buildSkirt(0xffb0d4, 0xe88ab8, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 120, 86, cz - 130, 1.35], [cx + 70, 96, cz - 170, 1.45], [cx + 170, 78, cz + 20, 1.2],
      [cx - 180, 88, cz + 70, 1.3], [cx - 40, 92, cz + 150, 1.35],
    ], { color: 0xfff4fa, emissive: 0xffd8ec, emissiveIntensity: 0.7 }));

    /* ---- 사탕 도로 ---- */
    const roadTex = candyRoadTex();
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: roadTex, roughness: 0.55, metalness: 0.03, envMapIntensity: 0.55 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff5fa8, roughness: 0.4 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff8fc, roughness: 0.4 }),
      railMat: new T.MeshStandardMaterial({ color: 0xfff4fa, roughness: 0.32, metalness: 0.35, envMapIntensity: 1.0 }),
      postMat: new T.MeshStandardMaterial({ color: 0xff7ab8, roughness: 0.42, metalness: 0.2 }),
      boardDefs: [
        { text: '사탕 디저트 월드', bg1: '#ff7ab8', bg2: '#c83a8a' },
        { text: 'CANDY LAND', bg1: '#7ae0c8', bg2: '#22a890' },
        { text: '롤리팝 로드', bg1: '#ffd23f', bg2: '#f07a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '마카롱 힐', bg1: '#c9a8ff', bg2: '#6a42d0' },
        { text: '아이스크림 산', bg1: '#ffb8a8', bg2: '#e06a6a' },
        { text: '스프링클 컵', bg1: '#4fc3ff', bg2: '#1a63c8' },
        { text: '젤리 질주', bg1: '#ff6fa8', bg2: '#a02a6a' },
        { text: '사탕수수 거리', bg1: '#7ae08a', bg2: '#1f9a5a' },
      ],
    });

    /* ---- 커다란 롤리팝 14개 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const rng = U.mulberry32(5656);
      const pal = [0xff6fa8, 0x6fe0c8, 0xffd23f, 0xc9a8ff, 0xff9a3c, 0x7fd8ff];
      const disc = new T.CylinderGeometry(1.9, 1.9, 0.55, 18);
      const swirl = new T.TorusGeometry(1.05, 0.16, 6, 20);
      let placed = 0, guard = 0;
      while (placed < 14 && guard++ < 300) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 4.2 + rng() * 7.5));
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 3.8) continue;
        const gy = field.h(p.x, p.z);
        const sc = 1.0 + rng() * 0.75;
        const base = G(p.x, gy, p.z, rng() * 6.28, sc);
        const col = pal[placed % pal.length];
        parts.push({ geo: new T.CylinderGeometry(0.16, 0.2, 5.4, 6), matrix: base.clone().multiply(M(0, 2.7, 0)), color: 0xffffff });
        parts.push({ geo: disc, matrix: base.clone().multiply(M(0, 6.2, 0, Math.PI / 2, 0, 0)), color: col });
        parts.push({ geo: swirl, matrix: base.clone().multiply(M(0, 6.2, 0.31)), color: 0xffffff });
        parts.push({ geo: swirl, matrix: base.clone().multiply(M(0, 6.2, -0.31)), color: 0xffffff });
        placed++;
      }
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.name = 'lollipops';
      scene.add(mesh);
    })();

    /* ---- 마카롱 언덕 4개 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const defs = [
        { f: 0.22, side: -1, lat: HW + 10, shell: 0xffb0d0, cream: 0xfff4d8, sc: 1.0 },
        { f: 0.46, side: 1, lat: HW + 12, shell: 0xb8ecd8, cream: 0xfff4d8, sc: 1.15 },
        { f: 0.68, side: -1, lat: HW + 11, shell: 0xd0c0ff, cream: 0xfff0c8, sc: 0.95 },
        { f: 0.90, side: 1, lat: HW + 10, shell: 0xffe08a, cream: 0xfff8e8, sc: 1.05 },
      ];
      defs.forEach(function (d) {
        const fr = KTRACK.getFrame(L * d.f);
        const p = fr.p.clone().addScaledVector(fr.r, d.side * d.lat);
        const gy = field.h(p.x, p.z) - 0.4;
        const base = G(p.x, gy, p.z, 0.4 + d.f * 3, d.sc);
        const R = 5.2;
        parts.push({ geo: new T.SphereGeometry(R, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), matrix: base.clone().multiply(M(0, 1.9, 0, 0, 0, 0, 1, 0.62, 1)), color: d.shell });
        parts.push({ geo: new T.CylinderGeometry(R * 0.88, R * 0.88, 0.9, 18), matrix: base.clone().multiply(M(0, 1.85, 0)), color: d.cream });
        parts.push({ geo: new T.SphereGeometry(R * 0.97, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), matrix: base.clone().multiply(M(0, 1.85, 0, 0, 0, 0, 1, 0.42, 1)), color: d.shell });
        // 작은 초코칩
        for (let k = 0; k < 5; k++) {
          const a = k * 1.26;
          parts.push({ geo: new T.SphereGeometry(0.22, 6, 5), matrix: base.clone().multiply(M(Math.cos(a) * R * 0.5, 4.35, Math.sin(a) * R * 0.5)), color: 0x7a4a2a });
        }
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.name = 'macarons';
      scene.add(mesh);
    })();

    /* ---- 아이스크림 원뿔 산 3개 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const defs = [
        { x: cx - 92, z: cz - 80, h: 30, r: 12, scoops: [0xffb0d0, 0xfff0b8] },
        { x: cx + 96, z: cz - 46, h: 36, r: 14, scoops: [0x9fe6d0, 0xffc8e0] },
        { x: cx + 30, z: cz + 104, h: 28, r: 11, scoops: [0xd0c0ff, 0xfff0b8] },
      ];
      defs.forEach(function (d, i) {
        const gy = field.h(d.x, d.z) - 1.0;
        const base = G(d.x, gy, d.z, i * 1.2, 1);
        // 콘 (아래로 뾰족)
        parts.push({ geo: new T.ConeGeometry(d.r, d.h, 14), matrix: base.clone().multiply(M(0, d.h / 2, 0, Math.PI, 0, 0)), color: 0xe0a85a });
        // 와플 격자 띠
        parts.push({ geo: new T.TorusGeometry(d.r * 0.72, 0.4, 6, 18), matrix: base.clone().multiply(M(0, d.h * 0.62, 0, Math.PI / 2, 0, 0)), color: 0xc8883a });
        parts.push({ geo: new T.TorusGeometry(d.r * 0.48, 0.38, 6, 18), matrix: base.clone().multiply(M(0, d.h * 0.40, 0, Math.PI / 2, 0, 0)), color: 0xc8883a });
        // 스쿱 2~3개
        parts.push({ geo: new T.SphereGeometry(d.r * 0.96, 16, 11), matrix: base.clone().multiply(M(0, d.h + d.r * 0.35, 0, 0, 0, 0, 1, 0.85, 1)), color: d.scoops[0] });
        parts.push({ geo: new T.SphereGeometry(d.r * 0.72, 14, 10), matrix: base.clone().multiply(M(d.r * 0.34, d.h + d.r * 1.02, d.r * 0.12)), color: d.scoops[1] });
        parts.push({ geo: new T.ConeGeometry(d.r * 0.3, d.r * 0.5, 8), matrix: base.clone().multiply(M(-d.r * 0.18, d.h + d.r * 1.72, -d.r * 0.1, Math.PI, 0, 0)), color: d.scoops[1] });
        // 체리
        parts.push({ geo: new T.SphereGeometry(d.r * 0.2, 10, 8), matrix: base.clone().multiply(M(0, d.h + d.r * 1.85, 0)), color: 0xff3a5a });
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
      mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.name = 'icecreamMountains';
      scene.add(mesh);
    })();

    /* ---- 사탕수수 기둥 (인스턴스 1드로우) ---- */
    (function () {
      const caneTex = stripeTex('#ffffff', '#ff4a7a', 4, true);
      caneTex.repeat.set(1, 2); caneTex.wrapT = T.RepeatWrapping;
      const geo = new T.CylinderGeometry(0.34, 0.38, 5.0, 8);
      const items = [], rng = U.mulberry32(8484);
      let g2 = 0;
      while (items.length < 44 && g2++ < 400) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 2.5 + rng() * 2.6));
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.2) continue;
        const sc = 0.8 + rng() * 0.5;
        const y = field.h(p.x, p.z) + 2.3 * sc;
        items.push({ m: M(p.x, y, p.z, 0, rng() * 6.28, (rng() - 0.5) * 0.16, sc, sc, sc) });
      }
      const mat = new T.MeshStandardMaterial({ map: caneTex, roughness: 0.45, metalness: 0.05 });
      const mesh = U.makeInstanced(geo, mat, items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      mesh.name = 'candyCanes';
      scene.add(mesh);
    })();

    /* ---- 사탕 아치 (결승선) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.5;
      const parts = [];
      const pal = [0xff6fa8, 0x6fe0c8, 0xffd23f, 0x9fb8ff, 0xc9a8ff, 0xff9a3c, 0x7ae08a];
      for (let s = -1; s <= 1; s += 2) {
        for (let k = 0; k < 7; k++) {
          parts.push({ geo: new T.CylinderGeometry(0.52, 0.52, Hh / 7 + 0.04, 10), matrix: Gm.clone().multiply(M(s * PX, Hh - (k + 0.5) * Hh / 7, 0)), color: k % 2 ? 0xffffff : 0xff6fa8 });
        }
        parts.push({ geo: new T.SphereGeometry(0.85, 12, 9), matrix: Gm.clone().multiply(M(s * PX, Hh + 0.6, 0)), color: 0xffd23f });
      }
      for (let k = 0; k < 11; k++) {
        const t = k / 10;
        const x = (t - 0.5) * (PX * 2);
        const y = Hh + 0.55 + Math.sin(t * Math.PI) * 1.15;
        parts.push({ geo: new T.SphereGeometry(0.72, 12, 9), matrix: Gm.clone().multiply(M(x, y, 0)), color: pal[k % pal.length] });
      }
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('사탕 디저트 월드 그랑프리', { w: 1280, h: 200, bg1: '#ff7ab8', bg2: '#c83a8a', size: 0.5, check: true, stroke: 'rgba(70,10,40,0.95)', border: 'rgba(255,246,252,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.18 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.55, 0.52)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.55, -0.52, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 반짝이는 스프링클 파티클 ---- */
    const sprinkles = ENV.buildParticles({
      count: 520, texture: U.glowTexture([255, 255, 255], null, 1.7), size: 0.4, opacity: 0.9, seed: 6262,
      colors: [0xffffff, 0xffe14d, 0x7fd8ff, 0xff6fa8, 0xb89bff, 0x7ae08a],
      hx: 28, hz: 34, y0: 0.6, y1: 16, vy: -1.1, vx: 0.5, vz: 0.2, sway: 1.2, swayF: 1.5, swayY: 0.5, speed: 1, name: 'sprinkles', renderOrder: 8,
    });
    scene.add(sprinkles.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      sprinkles.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     12. 우리 동네 아파트길 (파스텔 아파트 단지 · 가로수 · 신호등 · 횡단보도 · 놀이터)
     ============================================================ */
  function townFacadeTex() {
    return tex2(256, 512, function (g, W, Hh) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, Hh);
      const cols = 5, rows = 12;
      const cw = W / cols, ch = Hh / rows;
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const x = q * cw + cw * 0.16, y = r * ch + ch * 0.18;
          const ww = cw * 0.68, wh = ch * 0.54;
          // 창틀
          g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
          // 유리
          const gr = g.createLinearGradient(x, y, x + ww, y + wh);
          gr.addColorStop(0, '#8fb8e8'); gr.addColorStop(0.55, '#5f8fd0'); gr.addColorStop(1, '#a8d0f4');
          g.fillStyle = gr; g.fillRect(x, y, ww, wh);
          // 창살
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.fillRect(x + ww * 0.48, y, 2.5, wh);
        }
        // 층 구분 베란다 선
        g.fillStyle = 'rgba(140,150,170,0.35)';
        g.fillRect(0, r * ch + ch - 3, W, 3);
      }
      // 1층 입구
      g.fillStyle = 'rgba(120,130,150,0.55)';
      g.fillRect(0, Hh - ch * 0.9, W, ch * 0.9);
      // 세로 라인
      g.fillStyle = 'rgba(255,255,255,0.4)';
      for (let q = 0; q <= cols; q++) g.fillRect(q * cw - 1.5, 0, 3, Hh);
    }, { repeat: true, aniso: 8 });
  }

  THEMES.town = function (scene, renderer) {
    const api = { id: 'town', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#3f86e0'], [0.22, '#5fa2f0'], [0.40, '#8fc4f8'], [0.47, '#c8e6ff'],
      [0.50, '#f0faff'], [0.53, '#d2e9f4'], [0.68, '#b8d8ea'], [1.00, '#a8cfe0'],
    ], { sun: 'rgba(255,252,236,0.88)', sunY: 0.40 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xd8ecff, 0.0015);
    scene.add(new T.HemisphereLight(0xeaf4ff, 0x7aa070, 0.96));
    scene.add(new T.AmbientLight(0xffffff, 0.12));
    const sun = new T.DirectionalLight(0xfff2dc, 3.8);
    const sunDir = new V3(-55, 84, 58).normalize();
    setupShadow(sun, 1536, 50);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'town');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 동네 지형 (잔디 + 인도) ---- */
    const field = ENV.makeField(function (x, z) {
      let h = 0.45 + 0.18 * Math.sin(x * 0.031 + 0.4) * Math.cos(z * 0.029 - 0.2);
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz * 0.92), a = Math.atan2(dz, dx);
      h += U.smoothstep(104, 200, r) * (10 + 4 * Math.sin(a * 3.0 + 0.6) + 2 * Math.sin(a * 8.0 + 1.4));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 115, x1: b.maxX + 115, z0: b.minZ - 115, z1: b.maxZ + 115 },
      step: 2.7, uvScale: 12, noiseSeed: 61, blades: 1600, roughness: 0.94, envMapIntensity: 0.25,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.06 + Math.sin(z * 0.05) * 1.8) * Math.cos(z * 0.055 - 0.3);
        cA.setRGB(0.29, 0.58, 0.25); cB.setRGB(0.46, 0.73, 0.34); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 인도 (도로 가장자리 회색)
        const walk = 1 - U.smoothstep(HW + 3.6, HW + 5.2, info.n.dist);
        cC.setRGB(0.74, 0.76, 0.78); c.lerp(cC, walk * 0.82);
        const far = U.smoothstep(9, 24, info.h); cC.setRGB(0.40, 0.60, 0.40); c.lerp(cC, far * 0.6);
      },
    }));
    scene.add(ENV.buildSkirt(0x9aa4ae, 0x7a848e, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 130, 84, cz - 140, 1.3], [cx + 70, 96, cz - 170, 1.45], [cx + 170, 78, cz + 30, 1.2],
      [cx - 180, 88, cz + 80, 1.3], [cx - 40, 92, cz + 160, 1.35],
    ], { color: 0xffffff, emissive: 0xe4f2ff, emissiveIntensity: 0.66 }));

    /* ---- 도시 도로 ---- */
    const asphalt = TX.asphalt({ base: '#5c626c', line: '#ffffff', seed: 31 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.84, metalness: 0.0, envMapIntensity: 0.4 }),
      curbA: new T.MeshStandardMaterial({ color: 0xe23a2f, roughness: 0.45 }),
      curbB: new T.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.45 }),
      railMat: new T.MeshStandardMaterial({ color: 0xdce6f0, roughness: 0.35, metalness: 0.55, envMapIntensity: 0.9 }),
      postMat: new T.MeshStandardMaterial({ color: 0x8a96a8, roughness: 0.5, metalness: 0.4 }),
      railOpts: { postStep: 3.4 },
      boardDefs: [
        { text: '우리 동네 그랑프리', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '안전 운전', bg1: '#4fb8ff', bg2: '#1a63c8' },
        { text: '어린이 보호구역', bg1: '#ff8a4a', bg2: '#d8421c' },
        { text: '가로수길', bg1: '#59d97c', bg2: '#1e9d55' },
        { text: '아파트 단지', bg1: '#c9b8ff', bg2: '#6a4ad0' },
        { text: '놀이터 앞', bg1: '#ff8fc4', bg2: '#c83a8a' },
        { text: '동네 한 바퀴', bg1: '#3fd0c8', bg2: '#0f8a9a' },
        { text: '버스 정류장', bg1: '#ff6f61', bg2: '#c8322a' },
      ],
    });

    /* ---- 파스텔 아파트 단지 (인스턴스 1드로우 + 외벽 텍스처) ---- */
    (function () {
      const facTex = townFacadeTex();
      const geo = new T.BoxGeometry(1, 1, 1);
      const mat = new T.MeshStandardMaterial({ map: facTex, roughness: 0.82, metalness: 0.02 });
      const cols = [0xffd9c8, 0xcfe8ff, 0xd8f0d0, 0xffe8b8, 0xe8d8ff, 0xffd0e0, 0xc8e8e8];
      const items = [], placed = [];
      const rng = U.mulberry32(1919);
      function tryBld(x, z, w, h, d) {
        if (KTRACK.nearest(x, z, 5).dist < HW + 8.5) return false;
        for (let k = 0; k < placed.length; k++) {
          if (Math.abs(placed[k][0] - x) < (placed[k][2] + w) * 0.62 && Math.abs(placed[k][1] - z) < (placed[k][3] + d) * 0.62) return false;
        }
        placed.push([x, z, w, d]);
        const gy = field.h(x, z);
        const ry = (rng() < 0.5 ? 0 : Math.PI / 2) + (rng() - 0.5) * 0.12;
        items.push({ m: new T.Matrix4().compose(new V3(x, gy + h / 2 - 0.25, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new V3(w, h, d)), color: cols[items.length % cols.length] });
        return true;
      }
      // 도로 양옆 + 외곽 블록에 아파트 타워 배치
      let tries = 0;
      while (items.length < 24 && tries++ < 600) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const lat = side * (HW + 10 + rng() * 16);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        const w = 7 + rng() * 4.5, d = 7 + rng() * 3.5, h = 10 + rng() * 12;
        tryBld(p.x, p.z, w, h, d);
      }
      // 먼 스카이라인 타워
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2, rad = 78 + rng() * 38;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        tryBld(x, z, 8 + rng() * 4, 12 + rng() * 13, 8 + rng() * 3);
      }
      const mesh = U.makeInstanced(geo, mat, items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      mesh.name = 'apartments';
      scene.add(mesh);
      // 옥상 물탱크 (병합 1드로우)
      const roofParts = [];
      items.forEach(function (it, i) {
        if (i % 2) return;
        const p = new V3().setFromMatrixPosition(it.m);
        const h = it.m.elements[5]; // scale y
        roofParts.push({ geo: new T.CylinderGeometry(0.9, 0.9, 1.6, 8), matrix: M(p.x + 1.2, p.y + h / 2 + 0.8, p.z - 0.8), color: 0x9fb0c0 });
      });
      if (roofParts.length) {
        const rm = new T.Mesh(coloredGeo(roofParts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
        rm.castShadow = true; rm.frustumCulled = false; scene.add(rm);
      }
    })();

    /* ---- 가로수 (병합 1드로우 + 인스턴스) ---- */
    (function () {
      const parts = [];
      const trunk = new T.CylinderGeometry(0.16, 0.24, 2.6, 6); trunk.translate(0, 1.3, 0);
      parts.push({ geo: trunk, matrix: M(0, 0, 0), color: 0x8a5c36 });
      [[0, 3.5, 0, 1.25], [0.85, 3.1, 0.2, 0.9], [-0.8, 3.15, -0.15, 0.92], [0.15, 4.35, 0.05, 0.85]].forEach(function (b, i) {
        parts.push({ geo: new T.SphereGeometry(b[3], 9, 7), matrix: M(b[0], b[1], b[2]), color: i % 2 ? 0x4fb85a : 0x62cc66 });
      });
      const treeGeo = coloredGeo(parts);
      const items = [], rng = U.mulberry32(7373), placed = [];
      function tryTree(s, side, latAbs) {
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * latAbs);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.0) return;
        for (let k = 0; k < placed.length; k++) {
          if ((placed[k][0] - p.x) * (placed[k][0] - p.x) + (placed[k][1] - p.z) * (placed[k][1] - p.z) < 14) return;
        }
        placed.push([p.x, p.z]);
        const sc = 0.85 + rng() * 0.4;
        items.push({ m: M(p.x, field.h(p.x, p.z) - 0.1, p.z, 0, rng() * 6.28, 0, sc, sc, sc) });
      }
      let tries = 0;
      while (items.length < 66 && tries++ < 900) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        tryTree(s, side, HW + 2.9 + rng() * 1.6);
      }
      const mesh = U.makeInstanced(treeGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      mesh.name = 'streetTrees';
      scene.add(mesh);
    })();

    /* ---- 신호등 8개 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const spots = [[0.05, 1], [0.16, -1], [0.21, 1], [0.36, -1], [0.50, 1], [0.66, -1], [0.82, 1], [0.94, -1]];
      spots.forEach(function (sp, i) {
        const fr = KTRACK.getFrame(L * sp[0]);
        const hwS = fr.hw || HW;
        const p = fr.p.clone().addScaledVector(fr.r, sp[1] * (hwS + 1.9));
        const base = new T.Matrix4().compose(p, new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.t, fr.u, fr.r)), new V3(1, 1, 1));
        // 기둥 + 가로대
        parts.push({ geo: new T.CylinderGeometry(0.11, 0.13, 4.6, 6), matrix: base.clone().multiply(M(0, 2.3, 0)), color: 0x5a6470 });
        parts.push({ geo: new T.CylinderGeometry(0.08, 0.08, 2.0, 6), matrix: base.clone().multiply(M(0, 4.5, -sp[1] * 1.0, 0, 0, Math.PI / 2)), color: 0x5a6470 });
        // 신호등 상자
        parts.push({ geo: U.roundedBoxGeometry(0.5, 1.35, 0.42, 0.12, 0.05), matrix: base.clone().multiply(M(0, 4.1, -sp[1] * 1.85)), color: 0x24282e });
        [0.42, 0, -0.42].forEach(function (dy, k) {
          const col = k === 0 ? 0xff3a2a : (k === 1 ? 0xffd23f : 0x38e06a);
          parts.push({ geo: new T.SphereGeometry(0.16, 8, 6), matrix: base.clone().multiply(M(0, 4.1 + dy, -sp[1] * 1.85 - 0.22 * 0)), color: col });
        });
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25, emissive: 0x222222, emissiveIntensity: 0.25 }));
      mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
      mesh.name = 'trafficLights';
      scene.add(mesh);
    })();

    /* ---- 횡단보도 4곳 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const spots = [0.09, 0.32, 0.55, 0.78];
      spots.forEach(function (f) {
        const s0 = L * f;
        for (let k = -2; k <= 2; k++) {
          const fr = KTRACK.getFrame(s0 + k * 1.25);
          const hwS = fr.hw || HW;
          const p = fr.p.clone();
          const q = U.frameQuat(fr);
          const m = new T.Matrix4().compose(p, q, new V3(1, 1, 1));
          parts.push({ geo: new T.PlaneGeometry(hwS * 1.9, 0.62), matrix: m.clone().multiply(M(0, 0.075, 0, -Math.PI / 2, 0, 0)), color: 0xf8f8f4 });
        }
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.name = 'crosswalks';
      scene.add(mesh);
    })();

    /* ---- 어린이 놀이터 (병합 1드로우) ---- */
    (function () {
      const fr = KTRACK.getFrame(L * 0.30);
      const p = fr.p.clone().addScaledVector(fr.r, -(HW + 7.6));
      if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 5.2) return;
      const gy = field.h(p.x, p.z);
      const base = G(p.x, gy, p.z, 0.5, 1.0);
      const parts = [];
      // 모래 놀이터 바닥
      parts.push({ geo: new T.CylinderGeometry(4.4, 4.4, 0.32, 18), matrix: base.clone().multiply(M(0, 0.1, 0)), color: 0xffe9b8 });
      // 미끄럼틀: 계단 + 사다리 + 경사판 + 지붕
      parts.push({ geo: U.roundedBoxGeometry(0.28, 2.4, 0.28, 0.06, 0.03), matrix: base.clone().multiply(M(-1.6, 1.2, -1.0)), color: 0xff8a4a });
      parts.push({ geo: U.roundedBoxGeometry(0.28, 2.4, 0.28, 0.06, 0.03), matrix: base.clone().multiply(M(0.4, 1.2, -1.0)), color: 0xff8a4a });
      parts.push({ geo: U.roundedBoxGeometry(2.4, 0.24, 1.0, 0.08, 0.04), matrix: base.clone().multiply(M(-0.6, 2.4, -1.0)), color: 0xffd23f });
      parts.push({ geo: new T.ConeGeometry(1.6, 1.2, 4), matrix: base.clone().multiply(M(-0.6, 3.2, -1.0, 0, Math.PI / 4, 0)), color: 0x4fb8ff });
      parts.push({ geo: U.roundedBoxGeometry(0.9, 0.18, 3.6, 0.08, 0.04), matrix: base.clone().multiply(M(-0.6, 1.55, 0.95, 0.62, 0, 0)), color: 0xff5f7a });
      // 그네
      parts.push({ geo: new T.CylinderGeometry(0.1, 0.1, 3.2, 6), matrix: base.clone().multiply(M(2.6, 1.6, -1.1)), color: 0x6a72e0 });
      parts.push({ geo: new T.CylinderGeometry(0.1, 0.1, 3.2, 6), matrix: base.clone().multiply(M(2.6, 1.6, 1.1)), color: 0x6a72e0 });
      parts.push({ geo: new T.CylinderGeometry(0.09, 0.09, 2.5, 6), matrix: base.clone().multiply(M(2.6, 3.25, 0, Math.PI / 2, 0, 0)), color: 0x6a72e0 });
      [-0.55, 0.55].forEach(function (dz) {
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 1.7, 5), matrix: base.clone().multiply(M(2.6, 2.4, dz)), color: 0xd8dce8 });
        parts.push({ geo: U.roundedBoxGeometry(0.6, 0.12, 0.42, 0.08, 0.04), matrix: base.clone().multiply(M(2.6, 1.55, dz)), color: 0xffd23f });
      });
      // 시소
      parts.push({ geo: U.roundedBoxGeometry(3.0, 0.16, 0.5, 0.1, 0.05), matrix: base.clone().multiply(M(-1.8, 1.1, 1.9, 0, 0.5, 0.18)), color: 0x7ae08a });
      parts.push({ geo: new T.ConeGeometry(0.5, 0.9, 8), matrix: base.clone().multiply(M(-1.8, 0.6, 1.9, 0, 0.5, 0)), color: 0xffb347 });
      // 나무 울타리 기둥
      for (let k = 0; k < 10; k++) {
        const a = k / 10 * Math.PI * 2;
        parts.push({ geo: new T.CylinderGeometry(0.13, 0.15, 0.9, 6), matrix: base.clone().multiply(M(Math.cos(a) * 4.4, 0.5, Math.sin(a) * 4.4)), color: 0xffffff });
      }
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.name = 'playground';
      scene.add(mesh);
    })();

    /* ---- 출발 아치 (동네 입구 아치) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.8;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(0.85, Hh, 0.85, 0.14, 0.08), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xf4f8fc });
        parts.push({ geo: U.roundedBoxGeometry(1.5, 0.5, 1.5, 0.12, 0.08), matrix: Gm.clone().multiply(M(s * PX, 0.25, 0)), color: 0x8a96a8 });
        [1.4, 4.6].forEach(function (y) {
          parts.push({ geo: U.roundedBoxGeometry(0.95, 0.22, 0.95, 0.06, 0.04), matrix: Gm.clone().multiply(M(s * PX, y, 0)), color: 0x4fb8ff });
        });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.56, 0.86, 0.18, 0.08), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0)), color: 0xf4f8fc });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('우리 동네 아파트길 그랑프리', { w: 1280, h: 200, bg1: '#4fb8ff', bg2: '#1a5fd0', size: 0.5, check: true, stroke: 'rgba(6,30,80,0.95)', border: 'rgba(240,250,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.16 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0.44)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.1, -0.44, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 가로수 잎/꽃잎 파티클 ---- */
    const petals = ENV.buildParticles({
      count: 180, texture: TX.leafShape('petal'), size: 0.24, opacity: 0.9, seed: 9292,
      colors: [0xffd6e8, 0xffffff, 0xfff0a8, 0xc9f2a0, 0xffc0d0],
      hx: 26, hz: 32, y0: 0.5, y1: 11, vy: -0.8, vx: 0.6, vz: -0.3, sway: 0.9, swayF: 1.3, swayY: 0.3, speed: 1, name: 'townPetals', renderOrder: 8,
    });
    scene.add(petals.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      petals.update(dt, t, camPos);
    };
    return api;
  };
})();
