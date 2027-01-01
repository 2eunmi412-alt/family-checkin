/* ============================================================
   kart-3d-full — themes2.js
   얼음 빙하 · 단풍 가을 산길 · 사막 피라미드 · 바다 위 해상 다리
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const ENV = window.KENV;
  const V3 = T.Vector3;
  const UPV = new V3(0, 1, 0);
  const THEMES = window.THEMES;
  const H = window.__THEME_HELPERS__;
  const M = H.M, frameBasisMat = H.frameBasisMat, BagAt = H.BagAt, stripeTex = H.stripeTex, instBlobs = H.instBlobs,
    coloredGeo = H.coloredGeo, blobUnit = H.blobUnit, defaultPlacements = H.defaultPlacements, addTrack = H.addTrack,
    setupShadow = H.setupShadow;

  /* ============================================================
     3. 얼음 빙하 (펑펑 내리는 눈발 · 미끄러운 얼음 그립 · 얼음 아치·눈사람)
     ============================================================ */
  THEMES.ice = function (scene, renderer) {
    const api = { id: 'ice', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#3f7fd8'], [0.26, '#7fb8f0'], [0.44, '#d8f1ff'], [0.50, '#ffffff'],
      [0.55, '#d7eefc'], [0.72, '#b9d9ee'], [1.00, '#9cc6de'],
    ], { sun: 'rgba(255,255,255,0.85)', sunY: 0.44 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xdff1ff, 0.0036);
    scene.add(new T.HemisphereLight(0xe8f6ff, 0x6f93b8, 0.92));
    scene.add(new T.AmbientLight(0xffffff, 0.14));
    const sun = new T.DirectionalLight(0xffffff, 3.1);
    const sunDir = new V3(-40, 70, 110).normalize();
    setupShadow(sun, 1536, 46);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'ice');
    scene.environment = rt.texture; api.envRT = rt;

    const field = ENV.makeField(function (x, z) {
      let h = 1.8 * Math.sin(x * 0.03 + 0.5) * Math.cos(z * 0.028 - 0.3) + 1.1 * Math.sin((x + z) * 0.05 + 1.0);
      const dx = x - cx, dz = z - cz;
      const r = Math.sqrt(dx * dx + dz * dz * 0.92), a = Math.atan2(dz, dx);
      h += U.smoothstep(98, 200, r) * (15 + 5 * Math.sin(a * 5 + 0.4) + 3 * Math.sin(a * 11 + 1.5));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 115, x1: b.maxX + 115, z0: b.minZ - 115, z1: b.maxZ + 115 },
      step: 2.7, uvScale: 12, noiseSeed: 15, blades: 900, roughness: 0.82, envMapIntensity: 0.5,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.055 + Math.sin(z * 0.04) * 2.0) * Math.cos(z * 0.048 - 0.4);
        cA.setRGB(0.74, 0.86, 0.97); cB.setRGB(0.95, 0.98, 1.0); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 살짝 푸른 빙판 얼룩
        const ice = U.smoothstep(0.72, 0.95, 0.5 + 0.5 * Math.sin(x * 0.11 + 1.2) * Math.sin(z * 0.09 + 0.4));
        cC.setRGB(0.58, 0.82, 0.95); c.lerp(cC, ice * 0.5);
        const far = U.smoothstep(9, 22, info.h); cC.setRGB(0.78, 0.86, 0.97); c.lerp(cC, far * 0.6);
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.2, info.n.dist); cC.setRGB(0.66, 0.8, 0.9); c.lerp(cC, edge * 0.5);
      },
    }));
    scene.add(ENV.buildSkirt(0xcfe3f2, 0x9fc0d8, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 120, 92, cz - 190, 1.4], [cx + 40, 100, cz - 230, 1.55], [cx + 150, 80, cz - 160, 1.2],
      [cx - 190, 96, cz - 120, 1.35], [cx + 190, 94, cz + 80, 1.3], [cx - 60, 88, cz + 190, 1.4],
    ], { color: 0xffffff, emissive: 0xdfefff, emissiveIntensity: 0.7 }));

    const asphalt = TX.asphalt({ base: '#9fc4dd', line: '#ffffff', seed: 41, frost: 0.9 });
    addTrack(scene, {
      roadMat: new T.MeshPhysicalMaterial({ map: asphalt, roughness: 0.22, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 0.9 }),
      curbA: new T.MeshStandardMaterial({ color: 0x4fbfe8, roughness: 0.25, emissive: 0x2a9fd0, emissiveIntensity: 0.15 }),
      curbB: new T.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.3 }),
      railMat: new T.MeshStandardMaterial({ color: 0xcddff0, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.4 }),
      postMat: new T.MeshStandardMaterial({ color: 0x6f8ca8, roughness: 0.4, metalness: 0.6 }),
      boardDefs: [
        { text: '얼음 빙하', bg1: '#35a8ff', bg2: '#1258c8' },
        { text: '프로스트 컵', bg1: '#8fd8ff', bg2: '#2f7fd0', stroke: 'rgba(8,40,90,.95)' },
        { text: '눈꽃 레이싱', bg1: '#b7a6ff', bg2: '#5a3fd8' },
        { text: 'ICE RUSH', bg1: '#2fd0e8', bg2: '#0a7a9a' },
        { text: '펭귄 클럽', bg1: '#3f4f6e', bg2: '#1a2338' },
        { text: '겨울 질주', bg1: '#6fd0ff', bg2: '#2a6ad0', stroke: 'rgba(8,30,80,.95)' },
        { text: '빙판 드리프트', bg1: '#9b7bff', bg2: '#3a1c9a' },
        { text: '눈사람 마을', bg1: '#ff8fbf', bg2: '#c83b90' },
      ],
    });

    /* ---- 소나무 숲 (인스턴스 1드로우) ---- */
    const pineParts = [];
    (function () {
      const trunk = new T.CylinderGeometry(0.22, 0.32, 1.5, 6); trunk.translate(0, 0.75, 0);
      pineParts.push({ geo: trunk, color: 0x7a4e2c });
      const layers = [[2.0, 2.2, 0.9], [1.6, 1.9, 2.2], [1.1, 1.6, 3.35]];
      layers.forEach(function (ly) {
        const cg = new T.ConeGeometry(ly[0], ly[1], 8);
        pineParts.push({ geo: cg, matrix: M(0, ly[2] + ly[1] / 2 - 0.4, 0), color: 0x2f7d5a });
        const snow = new T.ConeGeometry(ly[0] * 0.78, ly[1] * 0.62, 8);
        pineParts.push({ geo: snow, matrix: M(0, ly[2] + ly[1] * 0.72, 0), color: 0xf4fbff });
      });
    })();
    const pineGeo = coloredGeo(pineParts);
    const rng = U.mulberry32(5511);
    const pineItems = [];
    const placedP = [];
    function addPine(x, z, sc) {
      for (let k = 0; k < placedP.length; k++) {
        const d2 = (placedP[k][0] - x) * (placedP[k][0] - x) + (placedP[k][1] - z) * (placedP[k][1] - z);
        if (d2 < 20) return false;
      }
      if (KTRACK.nearest(x, z, 5).dist < HW + 5.0) return false;
      placedP.push([x, z]);
      const y = field.h(x, z) - 0.15;
      pineItems.push({ m: M(x, y, z, 0, rng() * 6.28, 0, sc, sc, sc) });
      return true;
    }
    let tries = 0;
    while (pineItems.length < 105 && tries++ < 1500) {
      const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
      const latAbs = HW + 5.5 + Math.pow(rng(), 1.3) * 26;
      const fr = KTRACK.getFrame(s);
      const p = fr.p.clone().addScaledVector(fr.r, side * latAbs);
      if ((s > L - 18 || s < 18) && latAbs < 22) { if (rng() < 0.85) continue; }
      addPine(p.x, p.z, 0.85 + rng() * 0.9);
    }
    const farR = U.mulberry32(818);
    for (let i = 0; i < 55; i++) {
      const ang = farR() * Math.PI * 2, rad = 100 + farR() * 90;
      const x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad * 0.95;
      if (field.h(x, z) < 1.2) continue;
      pineItems.push({ m: M(x, field.h(x, z) - 0.3, z, 0, farR() * 6.28, 0, 1.5 + farR() * 1.1, 1.5 + farR() * 1.1, 1.5 + farR() * 1.1) });
    }
    const pineMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    const pines = U.makeInstanced(pineGeo, pineMat, pineItems, { castShadow: true, receiveShadow: true, frustumCulled: false });
    scene.add(pines);

    /* ---- 눈사람 6명 (버텍스 컬러 병합 1드로우) ---- */
    (function () {
      const parts = [];
      const defs = [
        { s: -14, side: 1, lat: HW + 3.6 }, { s: -8, side: 1, lat: HW + 4.4 }, { s: 22, side: 1, lat: HW + 3.8 },
        { s: 60, side: -1, lat: HW + 4.2 }, { s: L * 0.55, side: 1, lat: HW + 4.0 }, { s: L * 0.78, side: -1, lat: HW + 4.6 },
      ];
      defs.forEach(function (d, i) {
        const fr = KTRACK.getFrame(d.s);
        const p = fr.p.clone().addScaledVector(fr.r, d.side * d.lat);
        const gy = field.h(p.x, p.z);
        const G = new T.Matrix4().compose(new V3(p.x, gy, p.z), new T.Quaternion().setFromEuler(new T.Euler(0, i * 1.1, 0)), new V3(1, 1, 1));
        const sc = 0.9 + (i % 3) * 0.12;
        function add(color, geo, x, y, z, rx, ry, rz, sx, sy, sz) {
          parts.push({ geo: geo, matrix: G.clone().multiply(M(x * sc, y * sc, z * sc, rx, ry, rz, (sx == null ? 1 : sx) * sc, (sy == null ? 1 : sy) * sc, (sz == null ? 1 : sz) * sc)), color: color });
        }
        add(0xf8fbff, new T.SphereGeometry(0.68, 12, 9), 0, 0.60, 0);
        add(0xf8fbff, new T.SphereGeometry(0.48, 12, 9), 0, 1.42, 0);
        add(0xf8fbff, new T.SphereGeometry(0.35, 12, 9), 0, 2.02, 0);
        const nose = new T.ConeGeometry(0.075, 0.36, 8); nose.rotateX(Math.PI / 2);
        add(0xff8a2a, nose, 0, 2.02, -0.46);
        add(0x2a2c33, new T.SphereGeometry(0.05, 6, 5), -0.12, 2.14, -0.30);
        add(0x2a2c33, new T.SphereGeometry(0.05, 6, 5), 0.12, 2.14, -0.30);
        add(0x2a2c33, new T.SphereGeometry(0.045, 6, 5), 0, 1.5, -0.46);
        add(0x2a2c33, new T.SphereGeometry(0.045, 6, 5), 0, 1.28, -0.45);
        add(0x2a2c33, new T.SphereGeometry(0.045, 6, 5), 0, 1.06, -0.62);
        // 머리 위 양동이 모자
        add(0x6f8ca8, new T.CylinderGeometry(0.22, 0.27, 0.4, 10), 0, 2.5, 0);
        add(0x6f8ca8, new T.CylinderGeometry(0.31, 0.31, 0.05, 10), 0, 2.31, 0);
        // 목도리
        add(0xe23a2f, new T.TorusGeometry(0.30, 0.085, 6, 14), 0, 1.76, 0, Math.PI / 2, 0, 0);
        // 팔 막대기
        const arm = new T.CylinderGeometry(0.035, 0.035, 0.95, 5);
        add(0x7a4e2c, arm, -0.62, 1.52, 0, 0, 0, 1.0);
        add(0x7a4e2c, arm, 0.62, 1.52, 0, 0, 0, -1.0);
      });
      const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
      const mesh = new T.Mesh(coloredGeo(parts), mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
    })();

    /* ---- 얼음 수정 (인스턴스) ---- */
    (function () {
      const geo = new T.OctahedronGeometry(1, 0);
      const mat = new T.MeshPhysicalMaterial({ color: 0x9fe2ff, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.82, clearcoat: 1, emissive: 0x3fa8e0, emissiveIntensity: 0.25, envMapIntensity: 1.3 });
      const items = [];
      const r2 = U.mulberry32(7744);
      let g2 = 0;
      while (items.length < 42 && g2++ < 400) {
        const s = r2() * L, side = r2() < 0.5 ? -1 : 1;
        const lat = side * (HW + 2.2 + r2() * 3.2);
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.0) continue;
        const w = 0.35 + r2() * 0.45, h = 1.4 + r2() * 2.4;
        const y = field.h(p.x, p.z) + h * 0.42;
        items.push({ m: M(p.x, y, p.z, (r2() - 0.5) * 0.5, r2() * 6.28, (r2() - 0.5) * 0.5, w, h, w) });
      }
      const mesh = U.makeInstanced(geo, mat, items, { castShadow: false, receiveShadow: false, frustumCulled: false });
      scene.add(mesh);
    })();

    /* ---- 얼음 아치 (결승선) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const G = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.6;
      const iceParts = [], whiteParts = [], goldParts = [];
      const iceG = new T.OctahedronGeometry(1, 0);
      for (let s = -1; s <= 1; s += 2) {
        iceParts.push({ geo: iceG, matrix: G.clone().multiply(M(s * PX, 1.6, 0, 0, 0.4, 0, 0.62, 2.6, 0.62)) });
        iceParts.push({ geo: iceG, matrix: G.clone().multiply(M(s * PX, 4.4, 0, 0, 1.1, 0, 0.55, 2.0, 0.55)) });
        whiteParts.push({ geo: new T.CylinderGeometry(0.72, 0.86, 0.46, 10), matrix: G.clone().multiply(M(s * PX, 0.23, 0)) });
        // 아치 위 고드름
        for (let k = 0; k < 4; k++) {
          const a = Math.PI * (0.18 + k * 0.21);
          iceParts.push({ geo: new T.ConeGeometry(0.14, 0.7, 6), matrix: G.clone().multiply(M(Math.cos(a) * PX, 1.15 + Math.sin(a) * 1.1, 0, Math.PI, 0, 0)) });
        }
      }
      // 얼음 아치 빔 (반원 토러스)
      iceParts.push({ geo: new T.TorusGeometry(PX, 0.36, 8, 30, Math.PI), matrix: G.clone().multiply(M(0, Hh - 0.2, 0)) });
      iceParts.push({ geo: new T.TorusGeometry(PX, 0.20, 6, 30, Math.PI), matrix: G.clone().multiply(M(0, Hh - 0.2, 0, 0, 0, 0, 1, 1, 1)) });
      // 눈 덮인 윗보
      whiteParts.push({ geo: U.roundedBoxGeometry(PX * 0.9, 0.34, 0.62, 0.16, 0.06), matrix: G.clone().multiply(M(0, Hh + 0.5, 0)) });
      for (let s = -1; s <= 1; s += 2) {
        goldParts.push({ geo: new T.TorusGeometry(0.64, 0.08, 6, 16), matrix: G.clone().multiply(M(s * PX, 0.52, 0, Math.PI / 2, 0, 0)) });
        goldParts.push({ geo: new T.TorusGeometry(0.64, 0.08, 6, 16), matrix: G.clone().multiply(M(s * PX, 5.3, 0, Math.PI / 2, 0, 0)) });
      }
      const iceMat = new T.MeshPhysicalMaterial({ color: 0xa8e6ff, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x2f8fd8, emissiveIntensity: 0.3, envMapIntensity: 1.4 });
      BagAt.prototype; // noop
      [iceParts, whiteParts, goldParts].forEach(function (list, i) {
        const mat = i === 0 ? iceMat : (i === 1 ? new T.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.55 }) : new T.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.25, metalness: 0.85 }));
        const mesh = new T.Mesh(U.mergeGeos(list, false), mat);
        mesh.castShadow = i !== 0; mesh.receiveShadow = i !== 0; mesh.frustumCulled = false;
        scene.add(mesh);
      });
      const banTex = TX.banner('얼음 빙하 그랑프리', { w: 1280, h: 200, bg1: '#4fb8ff', bg2: '#1a56d0', size: 0.58, check: true, stroke: 'rgba(8,30,96,0.95)', border: 'rgba(240,252,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.2 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.2, 0.42)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.2, -0.42, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 이글루 ---- */
    (function () {
      const fr = KTRACK.getFrame(L - 22);
      const p = fr.p.clone().addScaledVector(fr.r, -(HW + 6.5));
      const gy = field.h(p.x, p.z);
      const G = new T.Matrix4().compose(new V3(p.x, gy, p.z), new T.Quaternion().setFromEuler(new T.Euler(0, 0.6, 0)), new V3(1, 1, 1));
      const parts = [
        { geo: new T.SphereGeometry(2.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), matrix: G.clone(), color: 0xf2f9ff },
        { geo: new T.CylinderGeometry(0.85, 0.9, 1.6, 10, 1, false, 0, Math.PI), matrix: G.clone().multiply(M(0, 0.8, -2.2, Math.PI / 2, 0, 0, 1, 1, 1)), color: 0xdcefff },
        { geo: new T.CylinderGeometry(0.95, 1.0, 0.18, 12), matrix: G.clone().multiply(M(0, 0.09, -2.95, Math.PI / 2, 0, 0)), color: 0x4fbfe8 },
      ];
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }));
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh);
    })();

    /* ---- 눈발 파티클 ---- */
    const snow = ENV.buildParticles({
      count: 2600, texture: TX.snowFlake(), size: 0.36, opacity: 0.95, seed: 2027,
      colors: [0xffffff, 0xffffff, 0xeaf6ff, 0xd8ecff],
      hx: 28, hz: 36, y0: 0.3, y1: 22, vy: -2.2, vx: 0.6, vz: 0.3, sway: 1.5, swayF: 1.1, swayY: 0.5, speed: 1.1, name: 'snow', renderOrder: 8,
    });
    scene.add(snow.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      snow.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     4. 단풍 가을 산길 (단풍잎 · 큰 고저차 와인딩 · 단풍 아치)
     ============================================================ */
  THEMES.autumn = function (scene, renderer) {
    const api = { id: 'autumn', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#3a6fc4'], [0.26, '#7da9dc'], [0.42, '#f6d9a8'], [0.50, '#ffe6b8'],
      [0.55, '#c8833e'], [0.75, '#8e5a2c'], [1.00, '#6b4320'],
    ], { sun: 'rgba(255,224,150,0.85)', sunX: 0.62, sunY: 0.44 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xf2d5a8, 0.0034);
    scene.add(new T.HemisphereLight(0xffe7c0, 0x6b4a24, 0.86));
    scene.add(new T.AmbientLight(0xffe9cc, 0.10));
    const sun = new T.DirectionalLight(0xffd9a0, 3.4);
    const sunDir = new V3(-60, 46, 70).normalize();
    setupShadow(sun, 1536, 48);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'autumn');
    scene.environment = rt.texture; api.envRT = rt;

    const field = ENV.makeField(function (x, z) {
      let h = 2.0 * Math.sin(x * 0.04 + 0.4) * Math.cos(z * 0.035 - 0.2) + 1.2 * Math.sin((x + z) * 0.055 + 0.8);
      const dx = x - cx, dz = z - cz;
      const r = Math.sqrt(dx * dx + dz * dz * 0.92), a = Math.atan2(dz, dx);
      h += U.smoothstep(92, 195, r) * (21 + 7 * Math.sin(a * 3 + 0.6) + 3 * Math.sin(a * 8 + 1.2));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 110, x1: b.maxX + 110, z0: b.minZ - 110, z1: b.maxZ + 110 },
      step: 2.6, uvScale: 12, noiseSeed: 33, blades: 1500, roughness: 0.95,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2.0) * Math.cos(z * 0.06 - 0.4);
        const t2 = 0.5 + 0.5 * Math.sin(x * 0.021 + 1.3) * Math.sin(z * 0.024 + 0.6);
        cA.setRGB(0.58, 0.33, 0.13); cB.setRGB(0.80, 0.50, 0.18); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        cC.setRGB(0.37, 0.43, 0.17); c.lerp(cC, t2 * 0.55);
        const far = U.smoothstep(14, 34, info.h); cC.setRGB(0.46, 0.31, 0.22); c.lerp(cC, far * 0.65);
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.2, info.n.dist); cC.setRGB(0.5, 0.36, 0.2); c.lerp(cC, edge * 0.5);
      },
    }));
    scene.add(ENV.buildSkirt(0x6b4320, 0x4a2e16, 1.9));
    scene.add(ENV.buildClouds([
      [cx - 110, 96, cz - 180, 1.35], [cx + 60, 104, cz - 220, 1.5], [cx + 160, 88, cz - 120, 1.2],
      [cx - 180, 100, cz - 60, 1.4], [cx + 150, 92, cz + 130, 1.3], [cx - 80, 95, cz + 200, 1.35],
    ], { color: 0xfff0d8, emissive: 0xffd9a8, emissiveIntensity: 0.62 }));

    const asphalt = TX.asphalt({ base: '#4f4740', line: '#ffe9b8', seed: 52, leaves: 0.95 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.35 }),
      curbA: new T.MeshStandardMaterial({ color: 0xe8742a, roughness: 0.45 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff3dc, roughness: 0.45 }),
      railMat: new T.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.8, metalness: 0.05 }),
      postMat: new T.MeshStandardMaterial({ color: 0x6b4726, roughness: 0.85, metalness: 0.05 }),
      boardDefs: [
        { text: '단풍 가을 산길', bg1: '#ff8a2e', bg2: '#c8421c', stroke: 'rgba(70,20,4,.95)' },
        { text: '메이플 컵', bg1: '#e0372c', bg2: '#8a1a1a' },
        { text: '가을 바람', bg1: '#ffb73a', bg2: '#e07a1c', fg: '#4a2200', stroke: 'rgba(90,40,0,.95)' },
        { text: 'MAPLE RUSH', bg1: '#9a5a2a', bg2: '#5a3010' },
        { text: '도토리 클럽', bg1: '#7aa83a', bg2: '#3f6a1a' },
        { text: '단풍잎 질주', bg1: '#ff6f3c', bg2: '#b82a1e' },
        { text: '산길 드라이브', bg1: '#c94f8a', bg2: '#7a2050' },
        { text: '따뜻한 코코아', bg1: '#b0703a', bg2: '#6b3a18' },
      ],
    });

    /* ---- 단풍나무 숲 (인스턴스: 줄기 1 + 잎 블롭 1) ---- */
    const PAL = [
      [0xd9452a, 0xf07a2a, 0xf2a93a, 0xa8422a, 0xffc94d],
      [0xf07a2a, 0xffb23a, 0xffd257, 0xd95a22, 0xf29a3a],
      [0xc8341f, 0xe85a2a, 0xf08a3a, 0x9a3a20, 0xff9a4a],
      [0x6f8a3a, 0x8aa848, 0x5a7a2e, 0x9cb85a, 0x7a9a40],
    ];
    const BLOBS = [[0, 3.55, 0, 2.05], [1.28, 3.05, 0.22, 1.36], [-1.24, 3.10, -0.18, 1.42], [0.22, 3.02, 1.18, 1.26], [-0.25, 3.08, -1.18, 1.32], [0.32, 4.72, 0.08, 1.36]];
    const rng = U.mulberry32(7707);
    const blobList = [], trunkItems = [];
    const placed = [];
    function tryTree(x, z, palI, sc) {
      for (let k = 0; k < placed.length; k++) {
        const d2 = (placed[k][0] - x) * (placed[k][0] - x) + (placed[k][1] - z) * (placed[k][1] - z);
        if (d2 < 28) return false;
      }
      if (KTRACK.nearest(x, z, 5).dist < HW + 4.4) return false;
      placed.push([x, z]);
      const y = field.h(x, z) - 0.24;
      const seed = Math.floor(rng() * 9999);
      const r = U.mulberry32(seed || 3);
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, rng() * 6.28, 0));
      trunkItems.push({ m: new T.Matrix4().compose(new V3(x, y, z), q, new V3(sc, sc, sc)) });
      const pal = PAL[palI % PAL.length];
      for (let k = 0; k < 6; k++) {
        const bb = BLOBS[k];
        const bt = bb[3] * (0.93 + r() * 0.14);
        const lp = new V3(bb[0] * (0.92 + r() * 0.16) * sc, bb[1] * sc, bb[2] * (0.92 + r() * 0.16) * sc).applyQuaternion(q);
        blobList.push({ pos: [x + lp.x, y + lp.y, z + lp.z], scl: [bt * 1.06 * sc, bt * 0.9 * sc, bt * 1.06 * sc], color: pal[Math.floor(r() * pal.length)] });
      }
      return true;
    }
    let tries = 0;
    while (placed.length < 128 && tries++ < 1600) {
      const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
      const latAbs = HW + 5.2 + Math.pow(rng(), 1.35) * 26;
      const fr = KTRACK.getFrame(s);
      const p = fr.p.clone().addScaledVector(fr.r, side * latAbs);
      if ((s > L - 18 || s < 18) && latAbs < 23) { if (rng() < 0.86) continue; }
      tryTree(p.x, p.z, Math.floor(rng() * 4), 0.9 + rng() * 0.85);
    }
    const farR = U.mulberry32(4242);
    for (let i = 0; i < 58; i++) {
      const ang = farR() * Math.PI * 2, rad = 100 + farR() * 90;
      const x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad * 0.95;
      if (field.h(x, z) < 2.0) continue;
      tryTree(x, z, Math.floor(farR() * 4), 1.5 + farR() * 1.2);
    }
    const trunkGeo = new T.CylinderGeometry(0.24, 0.40, 2.6, 7, 1); trunkGeo.translate(0, 1.1, 0);
    scene.add(U.makeInstanced(trunkGeo, new T.MeshStandardMaterial({ color: 0x5f3c22, roughness: 0.9 }), trunkItems, { castShadow: true, receiveShadow: true, frustumCulled: false }));
    // 덤불 (단풍빛)
    for (let i = 0; i < 30; i++) {
      const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
      const lat = side * (HW + 2.0 + rng() * 2.8);
      const fr = KTRACK.getFrame(s);
      const p = fr.p.clone().addScaledVector(fr.r, lat);
      if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 1.75) continue;
      const sc = 0.7 + rng() * 0.6, gy = field.h(p.x, p.z) - 0.08;
      const pal = PAL[Math.floor(rng() * 4)];
      [[0, 0.5, 0, 0.78], [0.62, 0.4, 0.12, 0.55], [-0.55, 0.38, -0.1, 0.58], [0.1, 0.35, -0.5, 0.5]].forEach(function (bb, k) {
        blobList.push({ pos: [p.x + bb[0] * sc, gy + bb[1] * sc, p.z + bb[2] * sc], scl: [bb[3] * 1.1 * sc, bb[3] * 0.82 * sc, bb[3] * 1.1 * sc], color: pal[k % pal.length] });
      });
    }
    instBlobs(scene, blobList, { name: 'autumnFoliage' });

    /* ---- 건초 더미 + 호박 (인스턴스) ---- */
    (function () {
      const hayGeo = new T.CylinderGeometry(0.85, 0.85, 1.5, 12); hayGeo.rotateZ(Math.PI / 2);
      const hItems = [];
      const hRng = U.mulberry32(9090);
      let guard = 0;
      while (hItems.length < 26 && guard++ < 300) {
        const s = hRng() * L, side = hRng() < 0.5 ? -1 : 1;
        const lat = side * (HW + 2.6 + hRng() * 3.4);
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.3) continue;
        const y = field.h(p.x, p.z) + 0.8;
        hItems.push({ m: M(p.x, y, p.z, 0, hRng() * 6.28, 0, 1, 1, 1) });
      }
      const hay = U.makeInstanced(hayGeo, new T.MeshStandardMaterial({ color: 0xe8c05a, roughness: 0.85 }), hItems, { castShadow: true, receiveShadow: true, frustumCulled: false });
      scene.add(hay);
      // 호박
      const pkGeo = new T.SphereGeometry(0.42, 10, 8); pkGeo.scale(1, 0.72, 1);
      const pItems = [];
      const pRng = U.mulberry32(3131);
      let g2 = 0;
      while (pItems.length < 34 && g2++ < 400) {
        const s = pRng() * L, side = pRng() < 0.5 ? -1 : 1;
        const lat = side * (HW + 2.2 + pRng() * 2.2);
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.0) continue;
        const sc = 0.7 + pRng() * 0.7;
        pItems.push({ m: M(p.x, field.h(p.x, p.z) + 0.26 * sc, p.z, 0, pRng() * 6.28, 0, sc, sc, sc), color: pRng() < 0.25 ? 0xffb23a : 0xf07a22 });
      }
      scene.add(U.makeInstanced(pkGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), pItems, { castShadow: true, receiveShadow: true, frustumCulled: false }));
    })();

    /* ---- 단풍 아치 (결승선) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const G = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.5;
      const woodParts = [], stoneParts = [], leafItems = [];
      for (let s = -1; s <= 1; s += 2) {
        woodParts.push({ geo: new T.CylinderGeometry(0.34, 0.42, Hh, 10), matrix: G.clone().multiply(M(s * PX, Hh / 2, 0)) });
        woodParts.push({ geo: new T.CylinderGeometry(0.20, 0.24, 1.4, 8), matrix: G.clone().multiply(M(s * PX + (s > 0 ? -0.5 : 0.5), Hh - 0.8, 0, 0, 0, s > 0 ? 0.7 : -0.7)) });
        stoneParts.push({ geo: U.roundedBoxGeometry(1.15, 0.55, 1.15, 0.12, 0.08), matrix: G.clone().multiply(M(s * PX, 0.26, 0)) });
      }
      woodParts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.2, 0.46, 0.5, 0.2, 0.08), matrix: G.clone().multiply(M(0, Hh + 0.25, 0)) });
      // 단풍잎 장식 (블롭 인스턴스)
      const cols = [0xd9452a, 0xf07a2a, 0xf2a93a, 0xffc94d, 0xc8341f];
      const lr = U.mulberry32(1919);
      for (let i = 0; i < 46; i++) {
        const t = i / 45;
        const x = (t - 0.5) * (PX * 2 + 2.6);
        const arc = Math.sin(t * Math.PI);
        const y = Hh + 0.62 + arc * 0.85 + (lr() - 0.5) * 0.25;
        const z = (lr() - 0.5) * 0.5;
        const r = 0.28 + lr() * 0.2;
        const p = new V3(x, y, z).applyMatrix4(G);
        leafItems.push({ pos: [p.x, p.y, p.z], scl: [r * 1.15, r * 0.75, r * 1.15], rotY: lr() * 6.28, color: cols[Math.floor(lr() * cols.length)] });
      }
      const wood = new T.Mesh(U.mergeGeos(woodParts, false), new T.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.82 }));
      wood.castShadow = true; wood.receiveShadow = true; wood.frustumCulled = false;
      scene.add(wood);
      const stone = new T.Mesh(U.mergeGeos(stoneParts, false), new T.MeshStandardMaterial({ color: 0x9a8f80, roughness: 0.9 }));
      stone.castShadow = true; stone.receiveShadow = true; stone.frustumCulled = false;
      scene.add(stone);
      instBlobs(scene, leafItems, { name: 'archLeaves', seg: 'lo', castShadow: false });
      const banTex = TX.banner('단풍 가을 산길 그랑프리', { w: 1280, h: 200, bg1: '#ff8a2e', bg2: '#c8361c', size: 0.56, check: true, stroke: 'rgba(70,20,4,0.95)', border: 'rgba(255,244,220,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.45, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.14 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.25, 0.30)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.25, -0.30, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 날리는 단풍잎 파티클 ---- */
    const leaves = ENV.buildParticles({
      count: 280, texture: TX.leafShape('maple'), size: 0.42, opacity: 0.95, seed: 5252,
      colors: [0xe2482a, 0xf07a2a, 0xf2a93a, 0xffc94d, 0xffd257, 0xc8341f],
      hx: 26, hz: 34, y0: 0.4, y1: 15, vy: -1.4, vx: 1.5, vz: 0.4, sway: 1.3, swayF: 1.4, swayY: 0.4, speed: 1, name: 'mapleLeaves', renderOrder: 8,
    });
    scene.add(leaves.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      leaves.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     5. 사막 피라미드 (모래바람 · 긴 고속 직선+90° 커브 · 거대 피라미드)
     ============================================================ */
  THEMES.desert = function (scene, renderer) {
    const api = { id: 'desert', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#3f8fe0'], [0.26, '#8fc4f2'], [0.42, '#ffe9bd'], [0.50, '#fff3d6'],
      [0.55, '#e7c07a'], [0.75, '#d2a35c'], [1.00, '#b98745'],
    ], { sun: 'rgba(255,244,200,0.9)', sunY: 0.40 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xf2dcae, 0.0020);
    scene.add(new T.HemisphereLight(0xfff2d8, 0xb0854a, 0.92));
    scene.add(new T.AmbientLight(0xfff0d8, 0.10));
    const sun = new T.DirectionalLight(0xfff0cc, 4.0);
    const sunDir = new V3(-50, 80, 40).normalize();
    setupShadow(sun, 1536, 48);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'desert');
    scene.environment = rt.texture; api.envRT = rt;

    const field = ENV.makeField(function (x, z) {
      let h = 3.0 * Math.sin(x * 0.045 + 0.3) * Math.cos(z * 0.038 - 0.5) + 1.7 * Math.sin((x - z) * 0.05 + 1.1);
      const dx = x - cx, dz = z - cz;
      const r = Math.sqrt(dx * dx + dz * dz * 0.92), a = Math.atan2(dz, dx);
      h += U.smoothstep(108, 215, r) * (15 + 6 * Math.sin(a * 3 + 1.0) + 2.5 * Math.sin(a * 7 + 0.3));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 120, x1: b.maxX + 120, z0: b.minZ - 120, z1: b.maxZ + 120 },
      step: 2.8, uvScale: 13, noiseSeed: 61, blades: 900, roughness: 0.95,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.058 + Math.sin(z * 0.045) * 2.0) * Math.cos(z * 0.05 - 0.3);
        cA.setRGB(0.84, 0.62, 0.34); cB.setRGB(0.96, 0.80, 0.52); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        const far = U.smoothstep(12, 28, info.h); cC.setRGB(0.82, 0.62, 0.42); c.lerp(cC, far * 0.6);
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.2, info.n.dist); cC.setRGB(0.72, 0.55, 0.33); c.lerp(cC, edge * 0.5);
      },
    }));
    scene.add(ENV.buildSkirt(0xc79a58, 0x9e7440, 1.7));

    const asphalt = TX.asphalt({ base: '#8a7a62', line: '#fff0c2', seed: 61, sand: 0.95 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.3 }),
      curbA: new T.MeshStandardMaterial({ color: 0xe8a12a, roughness: 0.45 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.45 }),
      railMat: new T.MeshStandardMaterial({ color: 0xcfc2a2, roughness: 0.35, metalness: 0.7, envMapIntensity: 1.1 }),
      postMat: new T.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 0.5, metalness: 0.5 }),
      boardDefs: [
        { text: '사막 피라미드', bg1: '#ffb43a', bg2: '#d06a12', fg: '#3a1a00', stroke: 'rgba(70,30,0,.95)' },
        { text: '모래바람', bg1: '#e8c07a', bg2: '#b98745', fg: '#3a1a00', stroke: 'rgba(70,40,10,.95)' },
        { text: 'DESERT GP', bg1: '#2f9fd0', bg2: '#12508a' },
        { text: '황금 피라미드', bg1: '#ffd23f', bg2: '#e08600', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '오아시스', bg1: '#3fc98a', bg2: '#0f8a5c' },
        { text: '태양의 질주', bg1: '#ff7a3c', bg2: '#c8321c' },
        { text: '낙타 클럽', bg1: '#c98a3a', bg2: '#7a4a12' },
        { text: '모래 언덕', bg1: '#f08a5a', bg2: '#b8421a' },
      ],
    });

    /* ---- 거대 피라미드 (버텍스 컬러 병합 1드로우) ---- */
    (function () {
      const parts = [];
      const defs = [
        { x: 34, z: -9, r: 10.5, h: 14.5, c: 0xedbd6e },          // 안쪽 노치 광장의 작은 피라미드
        { x: -76, z: -6, r: 26, h: 34, c: 0xe8b45e },             // 왼쪽 바깥 거대 피라미드
        { x: 140, z: 16, r: 22, h: 28, c: 0xe2ab58 },             // 오른쪽 바깥
        { x: 44, z: -94, r: 24, h: 30, c: 0xe8b45e },             // 위쪽 바깥
        { x: -44, z: 106, r: 18, h: 23, c: 0xdfa956 },            // 아래쪽 바깥
        { x: 132, z: -70, r: 18, h: 22, c: 0xedbd6e },
      ];
      defs.forEach(function (d, i) {
        const gy = field.h(d.x, d.z) - 1.2;
        const g = new T.ConeGeometry(d.r, d.h, 4, 1).toNonIndexed();
        g.computeVertexNormals();
        parts.push({ geo: g, matrix: M(d.x, gy + d.h / 2, d.z, 0, Math.PI / 4 + i * 0.55, 0), color: d.c });
        // 꼭대기 금빛 캡스톤
        const cap = new T.ConeGeometry(d.r * 0.13, d.h * 0.13, 4, 1).toNonIndexed();
        cap.computeVertexNormals();
        parts.push({ geo: cap, matrix: M(d.x, gy + d.h + d.h * 0.045, d.z, 0, Math.PI / 4 + i * 0.55, 0), color: 0xffd24a });
      });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 }));
      mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
    })();

    /* ---- 선인장 (인스턴스 1드로우) ---- */
    (function () {
      const parts = [];
      parts.push({ geo: new T.CapsuleGeometry(0.30, 2.2, 4, 8), matrix: M(0, 1.4, 0), color: 0x3f9e54 });
      parts.push({ geo: new T.CapsuleGeometry(0.20, 0.9, 4, 8), matrix: M(-0.62, 1.7, 0, 0, 0, 0.0), color: 0x3f9e54 });
      parts.push({ geo: new T.CapsuleGeometry(0.20, 0.5, 4, 8), matrix: M(-0.62, 1.2, 0), color: 0x3f9e54 });
      parts.push({ geo: new T.CapsuleGeometry(0.20, 1.0, 4, 8), matrix: M(0.62, 1.9, 0), color: 0x3f9e54 });
      parts.push({ geo: new T.CapsuleGeometry(0.20, 0.5, 4, 8), matrix: M(0.62, 1.35, 0), color: 0x3f9e54 });
      parts.push({ geo: new T.SphereGeometry(0.11, 6, 5), matrix: M(0, 2.85, 0), color: 0xff7aa8 });
      const geo = coloredGeo(parts);
      const rng = U.mulberry32(1919);
      const items = [];
      let guard = 0;
      while (items.length < 46 && guard++ < 600) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const lat = side * (HW + 3.2 + rng() * 14);
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.8) continue;
        if ((s > L - 16 || s < 16) && lat < 26) continue;
        const sc = 0.8 + rng() * 0.8;
        items.push({ m: M(p.x, field.h(p.x, p.z) - 0.1, p.z, 0, rng() * 6.28, 0, sc, sc, sc) });
      }
      const mesh = U.makeInstanced(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      scene.add(mesh);
    })();

    /* ---- 바위 (인스턴스) ---- */
    (function () {
      const geo = new T.DodecahedronGeometry(1, 0);
      const rng = U.mulberry32(2468);
      const items = [];
      let guard = 0;
      while (items.length < 54 && guard++ < 700) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const lat = side * (HW + 2.6 + rng() * 9);
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.3) continue;
        const sc = 0.3 + rng() * 0.8;
        const cc = rng();
        items.push({ m: M(p.x, field.h(p.x, p.z) + sc * 0.25, p.z, rng() * 3, rng() * 3, rng() * 3, sc, sc * 0.7, sc), color: cc < 0.5 ? 0xc99a62 : 0xb98752 });
      }
      const mesh = U.makeInstanced(geo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      scene.add(mesh);
    })();

    /* ---- 사막 아치 (결승선) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const G = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.6;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(1.25, Hh, 1.25, 0.16, 0.08), matrix: G.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xd9b06a });
        parts.push({ geo: U.roundedBoxGeometry(1.6, 0.6, 1.6, 0.14, 0.08), matrix: G.clone().multiply(M(s * PX, 0.3, 0)), color: 0xc59a54 });
        [1.4, 4.2].forEach(function (y) {
          parts.push({ geo: U.roundedBoxGeometry(1.34, 0.22, 1.34, 0.06, 0.04), matrix: G.clone().multiply(M(s * PX, y, 0)), color: 0xffd24a });
        });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.6, 0.62, 0.9, 0.16, 0.08), matrix: G.clone().multiply(M(0, Hh + 0.3, 0)), color: 0xe0b872 });
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.2, 0.16, 0.96, 0.05, 0.04), matrix: G.clone().multiply(M(0, Hh + 0.66, 0)), color: 0xffd24a });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('사막 피라미드 그랑프리', { w: 1280, h: 200, bg1: '#ffb43a', bg2: '#d0601a', fg: '#ffffff', size: 0.56, check: true, stroke: 'rgba(70,26,0,0.95)', border: 'rgba(255,244,214,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.45, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.14 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.3, 0.48)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.3, -0.48, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 모래바람 파티클 ---- */
    const dust = ENV.buildParticles({
      count: 700, texture: TX.grainShape(), size: 0.6, opacity: 0.42, seed: 6262,
      colors: [0xf2d9a8, 0xe8c78e, 0xf7e6c2],
      hx: 30, hz: 36, y0: 0.2, y1: 4.5, vy: 0.12, vx: -9.5, vz: 1.2, sway: 0.7, swayF: 1.8, swayY: 0.35, speed: 1, name: 'sandDust', renderOrder: 8,
    });
    scene.add(dust.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      dust.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     6. 바다 위 해상 다리 (초장거리 고속 다리 · 주탑과 케이블 · 탁 트인 수면)
     ============================================================ */
  THEMES.bridge = function (scene, renderer) {
    const api = { id: 'bridge', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#2a76d8'], [0.28, '#66aef2'], [0.45, '#cdeaff'], [0.50, '#eaf8ff'],
      [0.535, '#7ec2ea'], [0.70, '#2f8ad0'], [1.00, '#1f6cb4'],
    ], { radius: 760, sun: 'rgba(255,252,230,0.9)', sunY: 0.41 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xd4ecff, 0.0015);
    scene.add(new T.HemisphereLight(0xd8efff, 0x2a6ea8, 0.94));
    scene.add(new T.AmbientLight(0xffffff, 0.10));
    const sun = new T.DirectionalLight(0xfff3dd, 3.8);
    const sunDir = new V3(50, 100, 70).normalize();
    setupShadow(sun, 1024, 48);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 130;
    const rt = ENV.buildEnvMap(renderer, 'bridge');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 바다 ---- */
    const waterTex = TX.water();
    waterTex.repeat.set(48, 48);
    const waterMat = new T.MeshStandardMaterial({ map: waterTex, color: 0xffffff, roughness: 0.3, metalness: 0.12, envMapIntensity: 0.45 });
    const water = new T.Mesh(new T.PlaneGeometry(1700, 1700, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, 0, cz);
    water.receiveShadow = false;
    water.name = 'water';
    scene.add(water);

    // 수면 반짝임 (가산 Points)
    (function () {
      const N = 900;
      const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      const r = U.mulberry32(3535);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = cx + (r() * 2 - 1) * 160; pos[i * 3 + 1] = 0.05; pos[i * 3 + 2] = cz + (r() * 2 - 1) * 160;
        const k = 0.3 + r() * 0.7;
        col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.PointsMaterial({ map: U.glowTexture([255, 255, 255], null, 2.2), size: 1.5, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2;
      scene.add(pts);
    })();

    /* ---- 먼 섬들 ---- */
    (function () {
      const list = [];
      const r = U.mulberry32(7070);
      const spots = [[cx - 185, cz - 80, 26, 7], [cx + 195, cz + 50, 30, 9], [cx - 150, cz + 165, 22, 6], [cx + 160, cz - 130, 24, 8], [cx + 40, cz + 210, 28, 7], [cx - 220, cz + 60, 20, 5]];
      spots.forEach(function (sp) {
        for (let k = 0; k < 6; k++) {
          const rr = sp[2] * (0.5 + r() * 0.6);
          list.push({ pos: [sp[0] + (r() - 0.5) * sp[2] * 1.6, sp[3] * (0.3 + r() * 0.5), sp[1] + (r() - 0.5) * sp[2] * 1.2], scl: [rr, sp[3] * (0.5 + r() * 0.5), rr], color: r() < 0.35 ? 0xd8c48a : 0x5a9a4a });
        }
      });
      instBlobs(scene, list, { name: 'islands', seg: 'lo', castShadow: false });
    })();

    /* ---- 다리 교각·상판·주탑 (병합/인스턴스) ---- */
    (function () {
      // 상판 하부 리본 (노면 아래 + 양옆 거더)
      const N = KTRACK.N;
      function ribbon(lat0, lat1, h0, h1, color) {
        const rows = N + 1;
        const pos = new Float32Array(rows * 2 * 3), col = new Float32Array(rows * 2 * 3), idx = [];
        const c = new T.Color(color);
        for (let i = 0; i < rows; i++) {
          const fr = KTRACK.samples[i % N];
          [[lat0, h0], [lat1, h1]].forEach(function (pr, j) {
            const o = (i * 2 + j) * 3;
            pos[o] = fr.p.x + fr.r.x * pr[0] + fr.u.x * pr[1];
            pos[o + 1] = fr.p.y + fr.r.y * pr[0] + fr.u.y * pr[1];
            pos[o + 2] = fr.p.z + fr.r.z * pr[0] + fr.u.z * pr[1];
            col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
          });
        }
        for (let i = 0; i < N; i++) {
          const a = i * 2, b2 = a + 1, c2 = a + 2, d2 = a + 3;
          idx.push(a, c2, b2, b2, c2, d2);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3));
        g.setAttribute('color', new T.BufferAttribute(col, 3));
        g.setIndex(idx); g.computeVertexNormals();
        return g;
      }
      const ribbonParts = [
        { geo: ribbon(-HW - 1.15, HW + 1.15, -0.34, -0.34, 0x3d4a60) },
        { geo: ribbon(-HW - 1.2, -HW - 1.2, -0.42, 0.16, 0xd8573a) },
        { geo: ribbon(HW + 1.2, HW + 1.2, -0.42, 0.16, 0xd8573a) },
      ];
      // 두께가 있는 거더(양면) — DoubleSide 머티리얼
      const deckMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.35, side: T.DoubleSide });
      const deckPos = [], deckCol = [], deckIdx = []; let off = 0;
      ribbonParts.forEach(function (rp) {
        const g = rp.geo;
        const p = g.getAttribute('position').array, c = g.getAttribute('color').array, ix = g.index.array;
        for (let i = 0; i < p.length; i++) { deckPos.push(p[i]); deckCol.push(c[i]); }
        for (let i = 0; i < ix.length; i++) deckIdx.push(ix[i] + off);
        off += p.length / 3; g.dispose();
      });
      const deckGeo = new T.BufferGeometry();
      deckGeo.setAttribute('position', new T.Float32BufferAttribute(deckPos, 3));
      deckGeo.setAttribute('color', new T.Float32BufferAttribute(deckCol, 3));
      deckGeo.setIndex(deckIdx); deckGeo.computeVertexNormals();
      const deck = new T.Mesh(deckGeo, deckMat);
      deck.frustumCulled = false; deck.receiveShadow = false;
      scene.add(deck);

      // 교각 (인스턴스): 24m 간격, 트랙 아래 두 기둥
      const pierGeo = U.roundedBoxGeometry(1.0, 1.0, 1.0, 0.12, 0.08, 4); // 단위 높이 1 → 스케일
      const pierItems = [];
      const step = 26;
      for (let s = 10; s < L; s += step) {
        const fr = KTRACK.getFrame(s);
        [-1, 1].forEach(function (sd) {
          const lat = sd * HW * 0.52;
          const top = fr.p.y - 0.35;
          const hgt = top + 0.8;
          const pos = fr.p.clone().addScaledVector(fr.r, lat).addScaledVector(fr.u, -0.35 - hgt / 2);
          const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.r, fr.u, fr.t.clone().negate()));
          pierItems.push({ m: new T.Matrix4().compose(pos, q, new V3(0.9, hgt, 0.9)) });
        });
        // 교각 상부 캡빔
        const capPos = fr.p.clone().addScaledVector(fr.u, -0.55);
        const q2 = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.r, fr.u, fr.t.clone().negate()));
        pierItems.push({ m: new T.Matrix4().compose(capPos, q2, new V3(HW * 1.5, 0.42, 0.9)) });
      }
      const pierMat = new T.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.8, metalness: 0.05 });
      const piers = U.makeInstanced(pierGeo, pierMat, pierItems, { castShadow: false, receiveShadow: false, frustumCulled: false });
      scene.add(piers);

      // 주탑 + 케이블 (버텍스 컬러 병합 1드로우)
      const parts = [];
      const towerF = (KTRACK.cfg && KTRACK.cfg.bridgeTowers) || [0.07, 0.24, 0.54, 0.72];
      const towerS = towerF.map(function (f) { return L * f; });
      const tubeBetween = function (a, b2, r, color) {
        const dir = b2.clone().sub(a);
        const len = dir.length();
        const geo = new T.CylinderGeometry(r, r, len, 5, 1);
        const q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.clone().normalize());
        const m = new T.Matrix4().compose(a.clone().addScaledVector(dir, 0.5), q, new V3(1, 1, 1));
        parts.push({ geo: geo, matrix: m, color: color });
      };
      towerS.forEach(function (ts, ti) {
        const fr = KTRACK.getFrame(ts);
        const G = frameBasisMat(fr, 0, 0);
        const deckY = 0;
        const topLocal = 25;
        const legX = HW + 2.0;
        [-1, 1].forEach(function (sd) {
          parts.push({ geo: U.roundedBoxGeometry(1.35, topLocal + fr.p.y, 1.35, 0.14, 0.08), matrix: G.clone().multiply(M(sd * legX, (topLocal - fr.p.y) / 2, 0)), color: 0xe05a3c });
          // 받침
          parts.push({ geo: U.roundedBoxGeometry(3.2, 1.6, 3.2, 0.2, 0.1), matrix: G.clone().multiply(M(sd * legX, -fr.p.y + 0.5, 0)), color: 0xc9d1da });
        });
        // 가로보 2개
        parts.push({ geo: U.roundedBoxGeometry(legX * 2 + 1.35, 1.25, 1.15, 0.14, 0.08), matrix: G.clone().multiply(M(0, topLocal - 3.0, 0)), color: 0xe05a3c });
        parts.push({ geo: U.roundedBoxGeometry(legX * 2 + 1.35, 1.0, 1.0, 0.12, 0.08), matrix: G.clone().multiply(M(0, topLocal - 9.0, 0)), color: 0xe05a3c });
        // 케이블 (주탑 상단 → 노면 양옆 앵커)
        [-1, 1].forEach(function (sd) {
          const topP = new V3(sd * legX, topLocal, 0).applyMatrix4(G);
          [-44, -30, -18, -8, 8, 18, 30, 44].forEach(function (dS) {
            const ff = KTRACK.getFrame(ts + dS);
            const anchor = ff.p.clone().addScaledVector(ff.r, sd * (HW + 1.05)).addScaledVector(ff.u, 0.5);
            tubeBetween(anchor, topP, 0.085, 0xf2f6fc);
          });
          // 주 케이블 (인접 주탑 사이 처진 곡선) — 짧은 관들로 표현
          const nextTs = ti + 1 < towerS.length ? towerS[ti + 1] : ts + 52;
          const fn = KTRACK.getFrame(nextTs);
          const topN = new V3(sd * legX, topLocal, 0).applyMatrix4(frameBasisMat(fn, 0, 0));
          const segs = 6;
          for (let k = 0; k < segs; k++) {
            const t0 = k / segs, t1 = (k + 1) / segs;
            const p0 = topP.clone().lerp(topN, t0); p0.y -= Math.sin(t0 * Math.PI) * 6;
            const p1 = topP.clone().lerp(topN, t1); p1.y -= Math.sin(t1 * Math.PI) * 6;
            tubeBetween(p0, p1, 0.11, 0xf2f6fc);
          }
        });
      });
      const towerMesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }));
      towerMesh.frustumCulled = false; towerMesh.castShadow = false; towerMesh.receiveShadow = false;
      scene.add(towerMesh);

      // 부표 (인스턴스)
      const buoyGeo = new T.ConeGeometry(0.6, 1.6, 8); buoyGeo.translate(0, 0.8, 0);
      const bRng = U.mulberry32(1212);
      const bItems = [];
      for (let i = 0; i < 22; i++) {
        const s = bRng() * L, side = bRng() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 6 + bRng() * 8));
        bItems.push({ m: M(p.x, 0, p.z, 0, 0, 0, 1, 1, 1), color: i % 2 ? 0xff5a3c : 0xffffff });
      }
      scene.add(U.makeInstanced(buoyGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), bItems, { castShadow: false, receiveShadow: false, frustumCulled: false }));
    })();

    /* ---- 트랙 (해상 다리 노면) ---- */
    const asphalt = TX.asphalt({ base: '#4f6078', line: '#ffffff', seed: 71, joints: true });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.72, metalness: 0.05, envMapIntensity: 0.5 }),
      curbA: new T.MeshStandardMaterial({ color: 0xe05a3c, roughness: 0.45 }),
      curbB: new T.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.45 }),
      railMat: new T.MeshStandardMaterial({ color: 0xe8eef6, roughness: 0.28, metalness: 0.8, envMapIntensity: 1.3 }),
      postMat: new T.MeshStandardMaterial({ color: 0xd8573a, roughness: 0.45, metalness: 0.4 }),
      railOpts: { postStep: 4.0 },
      boardDefs: [
        { text: '바다 위 해상 다리', bg1: '#2f8fe0', bg2: '#1250b0' },
        { text: '오션 브릿지', bg1: '#35c8e8', bg2: '#0f7aa8' },
        { text: 'SEA BREEZE', bg1: '#4fc3ff', bg2: '#1a63c8' },
        { text: '파도 질주', bg1: '#2f6fd0', bg2: '#0c2f80' },
        { text: '갈매기 클럽', bg1: '#ffffff', bg2: '#cfe6f6', fg: '#134a8a', stroke: 'rgba(20,60,110,.9)' },
        { text: '부두의 전설', bg1: '#ff8a3c', bg2: '#c8421c' },
        { text: '바닷바람', bg1: '#3fd0c8', bg2: '#0f8a9a' },
        { text: '해상 그랑프리', bg1: '#ffd23f', bg2: '#e08600', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
      ],
    });

    /* ---- 출발 아치 (모던 화이트) ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const G = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 6.2;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(0.85, Hh, 0.85, 0.14, 0.08), matrix: G.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xf4f8fc });
        parts.push({ geo: U.roundedBoxGeometry(1.5, 0.5, 1.5, 0.12, 0.08), matrix: G.clone().multiply(M(s * PX, 0.25, 0)), color: 0x3d4a60 });
        [1.2, 5.4].forEach(function (y) {
          parts.push({ geo: U.roundedBoxGeometry(0.95, 0.2, 0.95, 0.05, 0.04), matrix: G.clone().multiply(M(s * PX, y, 0)), color: 0x2f8fe0 });
        });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.5, 0.8, 0.16, 0.08), matrix: G.clone().multiply(M(0, Hh + 0.1, 0)), color: 0xf4f8fc });
      const mesh = new T.Mesh(coloredGeo(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      const banTex = TX.banner('바다 위 해상 다리 그랑프리', { w: 1280, h: 200, bg1: '#2f8fe0', bg2: '#1250b0', size: 0.54, check: true, stroke: 'rgba(6,30,80,0.95)', border: 'rgba(240,250,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.16 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.1, 0.42)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, Hh + 0.1, -0.42, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 바닷바람 물보라 파티클 ---- */
    const spray = ENV.buildParticles({
      count: 420, texture: TX.snowFlake(), size: 0.5, opacity: 0.32, seed: 8181,
      colors: [0xffffff, 0xe8f6ff],
      hx: 30, hz: 38, y0: 0.15, y1: 2.6, vy: 0.5, vx: 2.2, vz: 0.6, sway: 0.8, swayF: 1.6, swayY: 0.4, speed: 1, name: 'seaSpray', renderOrder: 8,
    });
    scene.add(spray.points);
    const gusts = ENV.buildParticles({
      count: 160, texture: TX.snowFlake(), size: 0.22, opacity: 0.35, seed: 8282,
      colors: [0xffffff],
      hx: 24, hz: 32, y0: 9, y1: 16, vy: 0.1, vx: 5.5, vz: 0.5, sway: 1.0, swayF: 2.0, swayY: 0.4, speed: 1, name: 'seaWind', renderOrder: 8,
    });
    scene.add(gusts.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      waterTex.offset.set(t * 0.012, t * 0.02);
      spray.update(dt, t, camPos);
      gusts.update(dt, t, camPos);
    };
    return api;
  };
})();
