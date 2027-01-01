/* ============================================================
   kart-3d-full — themes.js
   코스 6종 월드 빌더: 서킷 파크 · 네온 밤 시티 · 얼음 빙하 ·
   단풍 가을 산길 · 사막 피라미드 · 바다 위 해상 다리
   (모든 정적 소품은 병합/Instanced 로 드로우콜 최소화)
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const ENV = window.KENV;
  const V3 = T.Vector3;
  const UPV = new V3(0, 1, 0);
  const THEMES = (window.THEMES = window.THEMES || {});

  /* ============================================================
     공용 헬퍼
     ============================================================ */
  function M(x, y, z, rx, ry, rz, sx, sy, sz) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ'));
    return new T.Matrix4().compose(new V3(x || 0, y || 0, z || 0), q, new V3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  }
  /* 프레임 기저 (x = lateral r, y = up u, z = -t) : 아치·사인 등 카메라 정면 기준 */
  function frameBasisMat(fr, lateral, height) {
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.r, fr.u, fr.t.clone().negate()));
    const p = fr.p.clone().addScaledVector(fr.r, lateral || 0).addScaledVector(fr.u, height || 0);
    return new T.Matrix4().compose(p, q, new V3(1, 1, 1));
  }
  /* 프레임 기저 (x = t, y = u, z = r) : 관중석·텐트 등 */
  function frameTURMat(fr, lateral, height) {
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.t, fr.u, fr.r));
    const p = fr.p.clone().addScaledVector(fr.r, lateral || 0).addScaledVector(fr.u, height || 0);
    return new T.Matrix4().compose(p, q, new V3(1, 1, 1));
  }
  function BagAt(base) {
    this.bag = new U.PartBag();
    this.base = base;
  }
  BagAt.prototype.add = function (key, geo, local) {
    this.bag.add(key, geo, local ? this.base.clone().multiply(local) : this.base.clone());
  };
  BagAt.prototype.build = function (mats, opts) { return this.bag.build(mats, opts || {}); };

  /* 스트라이프 텍스처 */
  function stripeTex(c1, c2, n, diagonal) {
    const S = 128;
    const c = U.canvas(S, S), g = c.getContext('2d');
    g.fillStyle = c1; g.fillRect(0, 0, S, S);
    g.fillStyle = c2;
    if (diagonal) {
      g.save(); g.translate(S / 2, S / 2); g.rotate(-Math.PI / 4); g.translate(-S, -S);
      const bw = S / n;
      for (let i = 0; i < n * 3; i++) g.fillRect(i * bw * 2, 0, bw, S * 2.4);
      g.restore();
    } else {
      const bw = S / n;
      for (let i = 0; i < n; i++) g.fillRect(i * bw, 0, bw / 2, S);
    }
    return TX.tex(c, { repeat: true });
  }

  /* 인스턴스 구체 블롭 (나무 잎·덤불·꽃·구름 등) — 드로우콜 1개 */
  const _blobUnit = {};
  function blobUnit(seg) {
    const key = seg || 'std';
    if (!_blobUnit[key]) {
      const s = seg === 'lo' ? [8, 6] : (seg === 'hi' ? [14, 10] : [10, 7]);
      _blobUnit[key] = new T.SphereGeometry(1, s[0], s[1]);
    }
    return _blobUnit[key];
  }
  function instBlobs(scene, list, opts) {
    opts = opts || {};
    const items = list.map(function (b) {
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, b.rotY || 0, 0));
      return { m: new T.Matrix4().compose(new V3(b.pos[0], b.pos[1], b.pos[2]), q, new V3(b.scl[0], b.scl[1], b.scl[2])), color: b.color };
    });
    const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: opts.roughness == null ? 0.82 : opts.roughness, metalness: 0, envMapIntensity: 0.35 });
    const mesh = U.makeInstanced(blobUnit(opts.seg), mat, items, { castShadow: opts.castShadow !== false, receiveShadow: true, frustumCulled: false });
    mesh.name = opts.name || 'blobs';
    scene.add(mesh);
    return mesh;
  }

  /* 컬러 버텍스 병합 지오메트리 */
  function coloredGeo(parts) {
    const norm = parts.map(function (p) {
      let c = p.color;
      if (c == null) c = new T.Color(1, 1, 1);
      else if (!c.isColor) c = new T.Color(c);
      return { geo: p.geo, matrix: p.matrix || null, color: c };
    });
    return U.mergeGeos(norm, true);
  }

  /* 기본 스폰서 보드 배치 */
  function defaultPlacements(startS, gap) {
    const L = KTRACK.L; const out = []; let i = 0;
    const g = gap || 28;
    for (let s = (startS || 16); s < L - 16; s += g) {
      out.push({ s: s, side: 1, cell: i++ });
      if (s + g * 0.5 < L - 16) out.push({ s: s + g * 0.5, side: -1, cell: i++ });
    }
    return out;
  }

  /* 트랙 공통 파트 (노면·결승선·연석·가드레일·보드) */
  function addTrack(scene, o) {
    scene.add(KTRACK.buildRoad(o.roadMat));
    scene.add(KTRACK.buildFinishLine());
    scene.add(KTRACK.buildCurbs(o.curbA, o.curbB));
    scene.add(KTRACK.buildGuardrails(o.railMat, o.postMat, o.railOpts || {}));
    const atlas = TX.bannerAtlas(o.boardDefs);
    const placements = o.placements || defaultPlacements();
    scene.add(KTRACK.buildBoards(atlas, placements, { emissive: o.boardEmissive || 0 }));
  }

  /* 그림자 카메라 설정 — ⚡ 20270101m: 터치 기기(모바일·태블릿)는 1536 → 1024 로 낮춰 그림자 패스 부담 절감 (데스크톱은 그대로) */
  function setupShadow(light, size, half) {
    if (size > 1024 && U.isTouch && U.isTouch()) size = 1024;
    light.castShadow = true;
    light.shadow.mapSize.set(size, size);
    const c = light.shadow.camera;
    c.left = -half; c.right = half; c.top = half; c.bottom = -half;
    c.near = 10; c.far = 280;
    c.updateProjectionMatrix();
    light.shadow.bias = -0.0005;
    light.shadow.normalBias = 0.05;
  }

  /* ============================================================
     1. 서킷 파크 (맑은 낮 · 꽃잎 · 언덕 · 관중석)
     ============================================================ */
  THEMES.park = function (scene, renderer) {
    const api = { id: 'park', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#1550cf'], [0.14, '#1e63dc'], [0.30, '#3b8cf2'], [0.42, '#7cc0ff'],
      [0.50, '#d2efff'], [0.525, '#c2e5a0'], [0.60, '#86c266'], [1.00, '#5f9f50'],
    ]);
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xbfe2ff, 0.0026);
    scene.add(new T.HemisphereLight(0xd4ecff, 0x5e8f45, 0.86));
    scene.add(new T.AmbientLight(0xffffff, 0.10));
    const sun = new T.DirectionalLight(0xfff0d2, 3.8);
    const sunDir = new V3(-62, 60, 50).normalize();
    setupShadow(sun, 1536, 46);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'park');
    scene.environment = rt.texture; api.envRT = rt;

    const field = ENV.makeField(function (x, z) {
      let h = 2.5 * Math.sin(x * 0.034 + 0.7) * Math.cos(z * 0.027 - 0.4)
        + 1.5 * Math.sin((x + z) * 0.046 + 1.3)
        + 0.9 * Math.sin(x * 0.083 - 1.0) * Math.sin(z * 0.07 + 0.5);
      const dx = x - cx, dz = z - cz;
      const r = Math.sqrt(dx * dx + dz * dz * 0.92);
      const a = Math.atan2(dz, dx);
      h += U.smoothstep(105, 205, r) * (16 + 6 * Math.sin(a * 4.0 + 0.9) + 3.5 * Math.sin(a * 9.0 + 2.1));
      h += U.smoothstep(120, 230, cx - x) * 8 * (1 + 0.3 * Math.sin(z * 0.055 + 1.0));
      h += U.smoothstep(120, 230, x - cx) * 8 * (1 + 0.3 * Math.sin(z * 0.06));
      h += U.smoothstep(120, 230, cz - z) * 9 * (1 + 0.25 * Math.sin(x * 0.05 + 1.0));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 120, x1: b.maxX + 120, z0: b.minZ - 120, z1: b.maxZ + 120 },
      step: 2.7, uvScale: 13, noiseSeed: 5, blades: 2200,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.062 + Math.sin(z * 0.043) * 2.1) * Math.cos(z * 0.051 - 0.6);
        cA.setRGB(0.20, 0.56, 0.14); cB.setRGB(0.50, 0.80, 0.24); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        const far = U.smoothstep(10, 26, info.h); cC.setRGB(0.26, 0.58, 0.34); c.lerp(cC, far * 0.55);
        const edge = 1 - U.smoothstep(HW + 1.0, HW + 4.2, info.n.dist); cC.setRGB(0.66, 0.58, 0.36); c.lerp(cC, edge * 0.42);
      },
    }));
    scene.add(ENV.buildSkirt(0x4f6d35, 0x3a5428, 1.7));

    // 구름
    scene.add(ENV.buildClouds([
      [cx - 120, 88, cz - 190, 1.45], [cx + 20, 102, cz - 240, 1.6], [cx + 140, 80, cz - 180, 1.25],
      [cx - 40, 68, cz - 140, 0.72], [cx + 80, 112, cz - 260, 1.7], [cx - 200, 96, cz - 210, 1.5],
      [cx + 210, 92, cz - 130, 1.4], [cx - 250, 100, cz - 60, 1.55], [cx + 250, 86, cz + 60, 1.3],
      [cx - 150, 94, cz + 150, 1.45], [cx + 40, 98, cz + 230, 1.35], [cx - 270, 86, cz + 40, 1.3],
    ]));

    // 트랙
    const asphalt = TX.asphalt({ base: '#5b606c', line: '#f8f4e6', seed: 12 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: asphalt, roughness: 0.84, metalness: 0.0, envMapIntensity: 0.45 }),
      curbA: new T.MeshStandardMaterial({ color: 0xe23a2f, roughness: 0.42 }),
      curbB: new T.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.42 }),
      railMat: new T.MeshStandardMaterial({ color: 0xd8dfe9, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.3 }),
      postMat: new T.MeshStandardMaterial({ color: 0x77808f, roughness: 0.42, metalness: 0.7 }),
      boardDefs: [
        { text: '슝슝 카트', bg1: '#ffcf3a', bg2: '#ff9a1f', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '슝슝 레이싱', bg1: '#3fa9ff', bg2: '#1a63e0', fg: '#ffffff', stroke: 'rgba(8,32,96,.95)' },
        { text: '해피 드라이브', bg1: '#59d97c', bg2: '#1e9d55', fg: '#ffffff', stroke: 'rgba(6,60,28,.95)' },
        { text: '튼튼 타이어', bg1: '#ff7ac2', bg2: '#d43b90', fg: '#ffffff', stroke: 'rgba(84,8,52,.95)' },
        { text: '출발! 출발!', bg1: '#ff5d52', bg2: '#c81f2e', fg: '#ffffff', stroke: 'rgba(84,10,10,.95)' },
        { text: '꿀맛 주스', bg1: '#ffb347', bg2: '#f07a1c', fg: '#ffffff', stroke: 'rgba(84,36,0,.95)' },
        { text: '무지개 세차', bg1: '#9b7bff', bg2: '#4a24c8', fg: '#ffffff', stroke: 'rgba(30,12,80,.95)' },
        { text: '점프! 점프!', bg1: '#33d6d6', bg2: '#0a8a9a', fg: '#ffffff', stroke: 'rgba(4,50,60,.95)' },
      ],
    });

    // ---- 나무 (인스턴스: 줄기 1 + 잎 블롭 1) ----
    const PAL = {
      green: [0x3f9e35, 0x4fb343, 0x62c24f, 0x348a2e, 0x57b948],
      lime: [0x6cbb35, 0x82cc42, 0x58a82c, 0x96d753, 0x76c23c],
      blossom: [0xff8fbf, 0xffa8ce, 0xff7cb0, 0xffbedc, 0xff96c4],
    };
    const BLOBS = [[0, 3.55, 0, 2.05], [1.28, 3.05, 0.22, 1.36], [-1.24, 3.10, -0.18, 1.42], [0.22, 3.02, 1.18, 1.26], [-0.25, 3.08, -1.18, 1.32], [0.32, 4.72, 0.08, 1.36]];
    const rng = U.mulberry32(8801);
    const trees = [];
    const placed = [];
    function tryTree(x, z, kind, sc) {
      for (let k = 0; k < placed.length; k++) {
        const d2 = (placed[k][0] - x) * (placed[k][0] - x) + (placed[k][1] - z) * (placed[k][1] - z);
        if (d2 < 34) return false;
      }
      const near = KTRACK.nearest(x, z, 5);
      if (near.dist < HW + 4.6) return false;
      placed.push([x, z]);
      trees.push({ x: x, z: z, y: field.h(x, z) - 0.22, kind: kind, sc: sc, seed: Math.floor(rng() * 9999) });
      return true;
    }
    const hero = [
      [-36, -10.6, 1.35, 'green'], [-40, -15.5, 1.55, 'lime'], [-10, -24.2, 1.85, 'green'], [0, -25.2, 1.8, 'lime'],
      [9, -24.0, 1.78, 'green'], [17, -25.6, 1.85, 'blossom'], [25, -10.9, 1.35, 'green'], [26.5, -16.8, 1.55, 'blossom'],
      [33, -12.8, 1.55, 'green'], [33, -19.5, 1.35, 'lime'], [40, -10.8, 1.15, 'green'], [47, -13.2, 1.5, 'green'],
      [55, -10.6, 1.25, 'lime'], [63, -11.8, 1.4, 'green'], [72, -10.4, 1.2, 'blossom'], [82, -11.5, 1.35, 'green'],
      [-34, 10.2, 1.3, 'green'], [-27, 13.5, 1.55, 'lime'], [-34, 16.5, 1.5, 'green'], [-21, 9.6, 1.12, 'green'],
      [-17.5, 14.4, 1.5, 'blossom'], [-1.5, 11.4, 1.38, 'lime'], [3.5, 15.8, 1.5, 'green'], [10.5, 9.6, 1.2, 'green'],
      [10, 15.2, 1.45, 'blossom'], [18, 11.0, 1.5, 'green'], [26, 9.6, 1.2, 'lime'], [34, 11.5, 1.45, 'green'],
      [44, 10.2, 1.3, 'green'], [54, 12.0, 1.5, 'lime'], [64, 10.6, 1.25, 'green'], [-3, 24, 1.7, 'green'],
      [14, 24, 1.6, 'lime'], [-12, 31, 1.75, 'green'],
    ];
    hero.forEach(function (t) {
      const fr = KTRACK.getFrame(t[0]);
      const p = fr.p.clone().addScaledVector(fr.r, t[1]);
      tryTree(p.x, p.z, t[3], t[2]);
    });
    let tries = 0;
    while (trees.length < 118 && tries++ < 1400) {
      const s = rng() * L;
      const side = rng() < 0.5 ? -1 : 1;
      const latAbs = HW + 5.4 + Math.pow(rng(), 1.4) * 24;
      const fr = KTRACK.getFrame(s);
      const p = fr.p.clone().addScaledVector(fr.r, side * latAbs);
      if ((s > L - 20 || s < 20) && latAbs < 23) { if (rng() < 0.88) continue; }
      if (s > L - 15 && s < 23 && side < 0 && latAbs < 22) continue;
      const kr = rng();
      const kind = kr < 0.14 ? 'lime' : (kr < 0.2 ? 'blossom' : 'green');
      tryTree(p.x, p.z, kind, 0.95 + rng() * 0.75);
    }
    // 먼 언덕 나무
    const farRng = U.mulberry32(5150);
    for (let i = 0; i < 52; i++) {
      const ang = farRng() * Math.PI * 2, rad = 105 + farRng() * 85;
      const x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad * 0.95;
      const h = field.h(x, z);
      if (h < 1.5) continue;
      trees.push({ x: x, z: z, y: h - 0.4, kind: farRng() < 0.25 ? 'lime' : 'green', sc: 1.5 + farRng() * 1.2, seed: i + 500, far: true });
    }
    // 줄기 인스턴스
    const trunkGeo = new T.CylinderGeometry(0.24, 0.40, 2.6, 7, 1);
    trunkGeo.translate(0, 1.1, 0);
    const trunkItems = [];
    const blobList = [];
    trees.forEach(function (tr) {
      const r = U.mulberry32(tr.seed || 7);
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, tr.seed * 1.3, 0));
      trunkItems.push({ m: new T.Matrix4().compose(new V3(tr.x, tr.y, tr.z), q, new V3(tr.sc, tr.sc, tr.sc)) });
      const pal = PAL[tr.kind];
      const cq = new T.Quaternion().setFromEuler(new T.Euler(0, tr.seed * 1.3, 0));
      for (let k = 0; k < 6; k++) {
        const b = BLOBS[k];
        const bt = b[3] * (0.93 + r() * 0.14);
        const lp = new V3(b[0] * (0.92 + r() * 0.16) * tr.sc, b[1] * tr.sc, b[2] * (0.92 + r() * 0.16) * tr.sc).applyQuaternion(cq);
        blobList.push({
          pos: [tr.x + lp.x, tr.y + lp.y, tr.z + lp.z],
          scl: [bt * 1.06 * tr.sc, bt * 0.9 * tr.sc, bt * 1.06 * tr.sc],
          rotY: 0, color: pal[k % pal.length],
        });
      }
    });
    scene.add(U.makeInstanced(trunkGeo, new T.MeshStandardMaterial({ color: 0x7a4e2c, roughness: 0.9 }), trunkItems, { castShadow: true, receiveShadow: true, frustumCulled: false }));
    // 덤불
    for (let i = 0; i < 34; i++) {
      const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
      const lat = side * (HW + 2.0 + rng() * 2.8);
      const fr = KTRACK.getFrame(s);
      const p = fr.p.clone().addScaledVector(fr.r, lat);
      if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 1.75) continue;
      if (side < 0 && s > L - 15 && s < 23 && lat < 22) continue;
      const sc = 0.7 + rng() * 0.6;
      const gy = field.h(p.x, p.z) - 0.08;
      [[0, 0.5, 0, 0.78], [0.62, 0.4, 0.12, 0.55], [-0.55, 0.38, -0.1, 0.58], [0.1, 0.35, -0.5, 0.5]].forEach(function (bb, k) {
        blobList.push({ pos: [p.x + bb[0] * sc, gy + bb[1] * sc, p.z + bb[2] * sc], scl: [bb[3] * 1.1 * sc, bb[3] * 0.82 * sc, bb[3] * 1.1 * sc], color: PAL.green[(k + 2) % 5] });
      });
      for (let k = 0; k < 3; k++) {
        blobList.push({ pos: [p.x + (rng() - 0.5) * 1.1 * sc, gy + (0.78 + rng() * 0.2) * sc, p.z + (rng() - 0.5) * 0.8 * sc], scl: [0.09, 0.09, 0.09], color: k % 2 ? 0xff8fbf : 0xffe066 });
      }
    }
    instBlobs(scene, blobList, { name: 'parkFoliage', seg: 'std' });
    // 들꽃
    const flowerList = [];
    const fRng = U.mulberry32(31337);
    const fCols = [0xff8fbf, 0xffe066, 0xffffff, 0x8fd6ff, 0xc79bff, 0xffa25c];
    let guard = 0;
    while (flowerList.length < 420 && guard++ < 3000) {
      const s = fRng() * L, side = fRng() < 0.5 ? -1 : 1;
      const lat = side * (HW + 2.4 + fRng() * fRng() * 11);
      const fr = KTRACK.getFrame(s);
      const p = fr.p.clone().addScaledVector(fr.r, lat);
      if (KTRACK.nearest(p.x, p.z, 6).dist < HW + 2.1) continue;
      const sc = 0.075 + fRng() * 0.075;
      flowerList.push({ pos: [p.x, field.h(p.x, p.z) + 0.07, p.z], scl: [sc, sc * 0.8, sc], color: fCols[Math.floor(fRng() * fCols.length)] });
    }
    instBlobs(scene, flowerList, { name: 'parkFlowers', seg: 'lo', castShadow: false });

    /* ---- 관중석 ---- */
    (function buildGrandstand() {
      const fr = KTRACK.getFrame(4.2);
      const G = frameTURMat(fr, -(HW + 4.2));
      const ga = new BagAt(G);
      const W = 29, tiers = 5, depth = 1.46, rise = 0.56;
      ga.add('conc', U.roundedBoxGeometry(W, 0.6, 8.6, 0.2, 0.08), M(0, 0.3, -4.1));
      const tierBagA = new BagAt(G);
      for (let k = 0; k < tiers; k++) {
        tierBagA.add('conc', U.roundedBoxGeometry(W, rise + 0.09, depth + 0.05, 0.06, 0.03), M(0, 0.6 + rise * (k + 0.5), -(1.9 + depth * (k + 0.5))));
      }
      // 난간·기둥·깃대 → white
      const wb = new BagAt(G);
      wb.add('white', U.roundedBoxGeometry(W, 0.10, 0.10, 0.04, 0.02), M(0, 1.72, -1.1));
      for (let x = -13.5; x <= 13.5; x += 3.0) wb.add('white', new T.CylinderGeometry(0.05, 0.05, 0.95, 6), M(x, 1.25, -1.1));
      for (let x = -13.8; x <= 13.8; x += 4.6) wb.add('white', new T.CylinderGeometry(0.14, 0.14, 5.7, 8), M(x, 3.4, 0.2));
      for (let x = -12.5; x <= 12.5; x += 8.3) wb.add('conc', new T.CylinderGeometry(0.16, 0.16, 6.9, 8), M(x, 3.4, -8.6));
      for (let k = 0; k < 6; k++) wb.add('white', new T.CylinderGeometry(0.035, 0.035, 2.0, 5), M(-12.5 + k * 5.0, 7.4, -1.0));
      wb.add('white', U.roundedBoxGeometry(W + 1.8, 0.72, 0.16, 0.06, 0.03), M(0, 5.86, 0.42));
      // 지붕 (줄무늬)
      const roofTex = stripeTex('#ff5d52', '#fff6ec', 14, false);
      roofTex.repeat.set(3, 1);
      const roofMat = new T.MeshStandardMaterial({ map: roofTex, roughness: 0.55, metalness: 0.0, emissive: 0xffffff, emissiveMap: roofTex, emissiveIntensity: 0.12 });
      const roofSideMat = new T.MeshStandardMaterial({ color: 0xff5d52, roughness: 0.6, emissive: 0xff5d52, emissiveIntensity: 0.1 });
      const roof = new T.Mesh(new T.BoxGeometry(W + 1.8, 0.26, 9.8), [roofSideMat, roofSideMat, roofMat, roofMat, roofSideMat, roofSideMat]);
      roof.matrixAutoUpdate = false;
      roof.matrix.copy(G.clone().multiply(M(0, 6.28, -4.3, -0.07, 0, 0)));
      roof.castShadow = true; roof.receiveShadow = true;
      scene.add(roof); roof.updateMatrixWorld(true);
      // 현수막 "응원석"
      const banTex = TX.banner('응원석', { w: 1024, h: 150, bg1: '#2f7bff', bg2: '#1546c9', size: 0.68, check: false, stroke: 'rgba(8,26,90,0.9)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.18 });
      const ban = new T.Mesh(new T.PlaneGeometry(10.6, 0.98), banMat);
      ban.matrixAutoUpdate = false;
      ban.matrix.copy(G.clone().multiply(M(4.1, 5.86, 0.535)));
      scene.add(ban); ban.updateMatrixWorld(true);
      // 삼각 깃발
      const flagParts = [];
      const flagCols = [0xffd23f, 0xff5d52, 0x3fa9ff, 0x59d97c, 0xff7ac2];
      for (let k = 0; k < 6; k++) {
        const x = -12.5 + k * 5.0;
        const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(1.05, -0.28); sh.lineTo(0, -0.56); sh.closePath();
        const g = new T.ShapeGeometry(sh);
        flagParts.push({ geo: g, matrix: G.clone().multiply(M(x + 0.03, 8.35, -1.0, 0, 0.15, 0)), color: flagCols[k % 5] });
      }
      const flagMesh = new T.Mesh(coloredGeo(flagParts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }));
      scene.add(flagMesh);

      ga.build({ conc: new T.MeshStandardMaterial({ color: 0xc7ccd8, roughness: 0.85 }) }).forEach(function (m) { scene.add(m); });
      tierBagA.build({ conc: new T.MeshStandardMaterial({ color: 0xa9b0c2, roughness: 0.9 }) }).forEach(function (m) { scene.add(m); });
      wb.build({ white: new T.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.42, metalness: 0.15 }), conc: new T.MeshStandardMaterial({ color: 0xa9b0c2, roughness: 0.9 }) }).forEach(function (m) { scene.add(m); });

      // 관중 (인스턴스 2개)
      const cr = U.mulberry32(2027);
      const bodyCols = [0xff4d4d, 0xffd23f, 0x4d8dff, 0x4dd47a, 0xff7ac2, 0xff9640, 0x33d6d6, 0xffffff, 0x9b7bff];
      const skins = [0xffd9b8, 0xf7c49a, 0xffe2c6, 0xeeb68c];
      const bodyGeo = new T.BoxGeometry(0.46, 0.68, 0.38);
      const headGeo = new T.SphereGeometry(0.175, 7, 5);
      const bItems = [], hItems = [];
      for (let k = 0; k < tiers; k++) {
        const yTop = 0.6 + rise * (k + 1) + 0.045;
        for (let x = -13.9; x <= 13.9; x += 0.86) {
          if (cr() < 0.2) continue;
          const lx = x + (cr() - 0.5) * 0.3, lz = -(1.9 + depth * (k + 0.5)) + (cr() - 0.5) * 0.25;
          const s = 0.88 + cr() * 0.26;
          const base = G.clone().multiply(M(lx, yTop, lz));
          const sc = new V3(s, s, s), q = new T.Quaternion();
          const m1 = new T.Matrix4().compose(new V3(0, 0.34 * s, 0).applyMatrix4(base), q, sc);
          const m2 = new T.Matrix4().compose(new V3(0, 0.84 * s, -0.015).applyMatrix4(base), q, sc);
          bItems.push({ m: m1, color: bodyCols[Math.floor(cr() * bodyCols.length)] });
          hItems.push({ m: m2, color: skins[Math.floor(cr() * skins.length)] });
        }
      }
      scene.add(U.makeInstanced(bodyGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), bItems, { castShadow: true, frustumCulled: false }));
      scene.add(U.makeInstanced(headGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), hItems, { castShadow: true, frustumCulled: false }));
    })();

    /* ---- 텐트 3동 ---- */
    (function buildTents() {
      const roofTex = stripeTex('#ffd23f', '#fff7e6', 6, false);
      roofTex.repeat.set(2, 1);
      const legBag = new U.PartBag();
      const clothBag = new U.PartBag();
      const colorBag = new U.PartBag();
      const defs = [
        { s: -12.5, side: 1, lat: 11.2, body: 0xffe9d2 },
        { s: -6.6, side: 1, lat: 11.8, body: 0xdcefff },
        { s: 24, side: 1, lat: 11.0, body: 0xdff7e2 },
      ];
      defs.forEach(function (d) {
        const fr = KTRACK.getFrame(d.s);
        const pos = fr.p.clone().addScaledVector(fr.r, d.side * d.lat);
        const gy = field.h(pos.x, pos.z) - 0.03;
        const G = new T.Matrix4().compose(new V3(pos.x, gy, pos.z), new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.t, fr.u, fr.r)), new V3(1, 1, 1));
        const W = 3.4, D = 3.0, H = 2.45;
        for (let sx = -1; sx <= 1; sx += 2) for (let sz = -1; sz <= 1; sz += 2) {
          legBag.add('leg', new T.CylinderGeometry(0.055, 0.055, H, 6), G.clone().multiply(M(sx * W / 2, H / 2, sz * D / 2)));
        }
        const roof = new T.ConeGeometry(W * 0.80, 1.25, 4, 1);
        clothBag.add('cloth', roof, G.clone().multiply(M(0, H + 0.60, 0, 0, Math.PI / 4, 0)));
        clothBag.add('cloth', new T.BoxGeometry(W + 0.35, 0.34, D + 0.35), G.clone().multiply(M(0, H - 0.05, 0)));
        colorBag.add('vc', U.roundedBoxGeometry(W * 0.8, 0.95, 0.6, 0.08, 0.04), G.clone().multiply(M(0, 0.475, 0.55)), d.body);
        const boxCols = [0xffd23f, 0xff6b5e, 0x5ac8ff, 0x8be07a];
        for (let k = 0; k < 4; k++) {
          colorBag.add('vc', U.roundedBoxGeometry(0.34, 0.3, 0.34, 0.06, 0.03), G.clone().multiply(M(-1.0 + k * 0.62, 1.10, 0.52, 0, k * 0.4, 0)), boxCols[k]);
        }
      });
      legBag.build({ leg: new T.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.35, metalness: 0.4 }) }).forEach(function (m) { scene.add(m); });
      clothBag.build({ cloth: new T.MeshStandardMaterial({ map: roofTex, roughness: 0.6, side: T.DoubleSide }) }).forEach(function (m) { scene.add(m); });
      colorBag.build({ vc: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }) }).forEach(function (m) { scene.add(m); });
    })();

    /* ---- 결승 아치 (풍선 아치 + 현수막) ---- */
    (function buildArch() {
      const fr = KTRACK.getFrame(0.001);
      const G = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.85, H = 5.45;
      const candyTex = stripeTex('#ff4d55', '#ffffff', 7, true);
      candyTex.repeat.set(1, 5);
      const pillarBag = new BagAt(G), whiteBag = new BagAt(G), goldBag = new BagAt(G);
      for (let s = -1; s <= 1; s += 2) {
        pillarBag.add('candy', new T.CylinderGeometry(0.30, 0.34, H, 12), M(s * PX, H / 2, 0));
        whiteBag.add('white', new T.CylinderGeometry(0.52, 0.60, 0.42, 12), M(s * PX, 0.21, 0));
        [0.62, H - 0.25].forEach(function (y) { goldBag.add('gold', new T.TorusGeometry(0.345, 0.07, 6, 14), M(s * PX, y, 0, Math.PI / 2, 0, 0)); });
      }
      whiteBag.add('white', U.roundedBoxGeometry(PX * 2 + 1.0, 0.44, 0.46, 0.2, 0.05), M(0, H + 0.16, 0));
      // 풍선 (인스턴스)
      const balloonCols = [0xff3a4e, 0xffc61a, 0x1e8fff, 0xffffff, 0xff55ad, 0x2fcb5a, 0xff8a1e];
      const bList = [];
      const NB = 25;
      for (let i = 0; i < NB; i++) {
        const t = i / (NB - 1);
        const x = (t - 0.5) * (PX * 2 + 2.4);
        const arc = Math.sin(t * Math.PI);
        const y = H + 0.70 + arc * 0.78 + (i % 2) * 0.06;
        const z = (i % 2 ? 0.10 : -0.10) + Math.sin(i * 2.3) * 0.06;
        const r = 0.33 + (i % 3) * 0.045;
        bList.push({ pos: [x, y, z], r: r, color: balloonCols[i % 7] });
      }
      for (let s = -1; s <= 1; s += 2) {
        for (let k = 0; k < 4; k++) {
          bList.push({ pos: [s * PX + Math.cos(k * 1.7) * 0.34, H + 0.52 + (k % 2) * 0.36, Math.sin(k * 1.7) * 0.22], r: 0.30 + (k % 2) * 0.06, color: balloonCols[(k + (s > 0 ? 1 : 0)) % 5] });
        }
      }
      const bItems = bList.map(function (b) {
        return { m: G.clone().multiply(M(b.pos[0], b.pos[1], b.pos[2], 0, 0, 0, b.r, b.r * 1.08, b.r)), color: b.color };
      });
      const balloonMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0.05, envMapIntensity: 1.1 });
      const balloons = U.makeInstanced(blobUnit('std'), balloonMat, bItems, { castShadow: true, frustumCulled: false });
      scene.add(balloons);
      // 현수막
      const banTex = TX.banner('서킷 파크 그랑프리', { w: 1280, h: 200, bg1: '#ff7a3c', bg2: '#e0213a', size: 0.58, check: true, stroke: 'rgba(96,18,10,0.92)', border: 'rgba(255,250,225,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.16 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, H + 0.14, 0.265)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: G.clone().multiply(M(0, H + 0.14, -0.265, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
      pillarBag.build({ candy: new T.MeshStandardMaterial({ map: candyTex, roughness: 0.32, metalness: 0.05, emissive: 0xffffff, emissiveMap: candyTex, emissiveIntensity: 0.06 }) }).forEach(function (m) { scene.add(m); });
      whiteBag.build({ white: new T.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.32, metalness: 0.05 }) }).forEach(function (m) { scene.add(m); });
      goldBag.build({ gold: new T.MeshStandardMaterial({ color: 0xffc531, roughness: 0.25, metalness: 0.85 }) }).forEach(function (m) { scene.add(m); });
    })();

    /* ---- 페더 깃발 ---- */
    (function buildFlags() {
      const items = [
        { s: -30, side: 1 }, { s: -24, side: 1 }, { s: -18, side: 1 }, { s: -1, side: 1 }, { s: 7, side: 1 },
        { s: 26, side: -1 }, { s: 34, side: -1 }, { s: 42, side: -1 }, { s: 51, side: -1 },
      ];
      const cols = [0xffd23f, 0xff5d52, 0x3fa9ff, 0x59d97c, 0xff7ac2, 0xff9640, 0x9b7bff];
      const shape = new T.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(0.42, 0.25, 0.40, 1.1);
      shape.quadraticCurveTo(0.36, 1.9, 0.06, 2.35);
      shape.lineTo(0, 2.35); shape.closePath();
      const flagGeo = new T.ShapeGeometry(shape, 6);
      const poleBag = new U.PartBag(), flagBag = new U.PartBag();
      items.forEach(function (it, i) {
        const fr = KTRACK.getFrame(it.s);
        const base = fr.p.clone().addScaledVector(fr.r, it.side * (HW + 1.62));
        poleBag.add('pole', new T.CylinderGeometry(0.04, 0.05, 3.7, 5), new T.Matrix4().compose(base.clone().addScaledVector(fr.u, 1.6), new T.Quaternion(), new V3(1, 1, 1)));
        const zdir = fr.t.clone().multiplyScalar(-1);
        const yy = fr.u.clone();
        const xx = new V3().crossVectors(yy, zdir).normalize();
        const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xx, yy, zdir));
        flagBag.add('vc', flagGeo, new T.Matrix4().compose(base.clone().addScaledVector(fr.u, 1.38), q, new V3(1, 1, 1)), cols[i % cols.length]);
      });
      poleBag.build({ pole: new T.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.4, metalness: 0.3 }) }, { shadow: false }).forEach(function (m) { m.castShadow = false; scene.add(m); });
      flagBag.build({ vc: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }) }, { shadow: false }).forEach(function (m) { m.castShadow = false; scene.add(m); });
    })();

    /* ---- 꽃잎 파티클 ---- */
    const petals = ENV.buildParticles({
      count: 170, texture: TX.leafShape('petal'), size: 0.22, opacity: 0.92, seed: 777,
      colors: [0xffb7d6, 0xffe27a, 0xffffff, 0xff9ec4, 0xc9f2a0],
      hx: 26, hz: 34, y0: 0.4, y1: 9, vy: -0.9, vx: 0.5, vz: -0.4, sway: 0.9, swayF: 1.3, swayY: 0.3, speed: 1, name: 'petals',
    });
    scene.add(petals.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      petals.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     2. 네온 밤 시티 (비 오는 야경 · 젖은 노면 반사 · 빌딩 협곡)
     ============================================================ */
  function boxSidesGeo(w, h, d, uScale, vScale) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const P = [], N = [], UV = [];
    function quad(a, b, c, dd, n, ua, ub) {
      [a, b, c, a, c, dd].forEach(function (p) {
        P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]);
      });
      UV.push(ua[0], ua[1], ub[0], ua[1], ub[0], ub[2], ua[0], ua[1], ub[0], ub[2], ua[0], ub[2]);
    }
    // +Z
    quad([-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], [0, 0, 1], [0, 0], [w / uScale, 0, h / vScale]);
    // -Z
    quad([hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], [0, 0, -1], [0, 0], [w / uScale, 0, h / vScale]);
    // +X
    quad([hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], [1, 0, 0], [0, 0], [d / uScale, 0, h / vScale]);
    // -X
    quad([-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], [-1, 0, 0], [0, 0], [d / uScale, 0, h / vScale]);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
    return g;
  }
  function moonTex() {
    const S = 256;
    const c = U.canvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    const gr = g.createRadialGradient(100, 90, 10, 128, 128, 124);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#e6edff'); gr.addColorStop(1, '#b9c6ee');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.fill();
    const R = U.mulberry32(77);
    for (let i = 0; i < 16; i++) {
      const a = R() * 6.28, rr = Math.sqrt(R()) * 100;
      const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
      const r = 6 + R() * 20;
      g.fillStyle = 'rgba(150,166,214,' + (0.18 + R() * 0.22).toFixed(2) + ')';
      g.beginPath(); g.ellipse(x, y, r, r * (0.7 + R() * 0.5), R() * 3, 0, Math.PI * 2); g.fill();
    }
    const sh = g.createRadialGradient(150, 150, 60, 128, 128, 124);
    sh.addColorStop(0, 'rgba(60,70,120,0)'); sh.addColorStop(1, 'rgba(40,50,100,0.45)');
    g.fillStyle = sh; g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.fill();
    return TX.tex(c, { aniso: 4 });
  }

  THEMES.neon = function (scene, renderer) {
    const api = { id: 'neon', night: true };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const NEON_COLS = [0x2ff3ff, 0xff3fd0, 0xffd23f, 0x9b6bff, 0x3cffb0, 0xff6a3c, 0xff2d6a];

    const sky = ENV.buildSky([
      [0.00, '#050222'], [0.20, '#0b0638'], [0.36, '#1d0d58'], [0.455, '#43187c'],
      [0.495, '#842a9e'], [0.512, '#3a1668'], [0.55, '#100a2a'], [1.00, '#06060f'],
    ]);
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0x160b38, 0.0082);
    scene.add(ENV.buildStars(1300, 400));

    const moonDir = new V3(-0.228, 0.369, -0.901).normalize();
    const moonPos = moonDir.clone().multiplyScalar(360);
    const moon = new T.Mesh(new T.SphereGeometry(17.0, 20, 14), new T.MeshBasicMaterial({ map: moonTex(), toneMapped: false, fog: false }));
    moon.position.copy(moonPos); scene.add(moon);
    const moonGlow = new T.Sprite(new T.SpriteMaterial({ map: U.glowTexture([190, 210, 255], null, 2.2), color: 0xbcd2ff, transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    moonGlow.scale.set(185, 185, 1); moonGlow.position.copy(moonPos); scene.add(moonGlow);

    scene.add(new T.HemisphereLight(0x6a5cd8, 0x15122c, 0.56));
    scene.add(new T.AmbientLight(0x8a7cff, 0.10));
    const moonLight = new T.DirectionalLight(0xaac2ff, 0.78);
    const ldir = new V3(0.24, 0.46, -0.85).normalize();
    setupShadow(moonLight, 1024, 46);
    scene.add(moonLight); scene.add(moonLight.target);
    api.sun = moonLight; api.sunDir = ldir; api.sunDist = 110;
    const fill = new T.DirectionalLight(0x8c7bff, 0.42);
    fill.position.set(cx - 40, 60, cz + 70);
    scene.add(fill);
    const rt = ENV.buildEnvMap(renderer, 'neon');
    scene.environment = rt.texture; api.envRT = rt;

    // 지형
    const field = ENV.makeField(function (x, z) {
      return 1.2 * Math.sin(x * 0.05 + 0.4) * Math.cos(z * 0.045) + 0.7 * Math.sin((x - z) * 0.06);
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 110, x1: b.maxX + 110, z0: b.minZ - 110, z1: b.maxZ + 110 },
      step: 3.0, uvScale: 12, noiseSeed: 21, blades: 700, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.85,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.09 + z * 0.05);
        cA.setRGB(0.075, 0.065, 0.17); cB.setRGB(0.13, 0.09, 0.24); c.copy(cA).lerp(cB, t);
        const edge = 1 - U.smoothstep(HW + 1, HW + 4, info.n.dist);
        cC.setRGB(0.05, 0.05, 0.11); c.lerp(cC, edge * 0.6);
      },
    }));
    scene.add(ENV.buildSkirt(0x14142c, 0x0b0c1c, 1.7));

    // 트랙
    const asphalt = TX.asphalt({ base: '#1d2130', line: '#c9d6ff', seed: 31 });
    addTrack(scene, {
      roadMat: new T.MeshPhysicalMaterial({ map: asphalt, roughness: 0.85, metalness: 0.0, clearcoat: 0.16, clearcoatRoughness: 0.45, envMapIntensity: 0.25 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff3348, roughness: 0.35, emissive: 0xff2233, emissiveIntensity: 0.42 }),
      curbB: new T.MeshStandardMaterial({ color: 0xe9edff, roughness: 0.35, emissive: 0xbfd0ff, emissiveIntensity: 0.30 }),
      railMat: new T.MeshStandardMaterial({ color: 0x8f9cc0, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.6 }),
      postMat: new T.MeshStandardMaterial({ color: 0x3b4160, roughness: 0.45, metalness: 0.7 }),
      boardDefs: [
        { text: 'NEON CITY', bg1: '#ff3fd0', bg2: '#7a1ca8' },
        { text: 'SPEED 777', bg1: '#2fe9ff', bg2: '#1258b8' },
        { text: '밤의 질주', bg1: '#ffd23f', bg2: '#d66a00', stroke: 'rgba(60,24,0,.95)' },
        { text: '서킷 ★ 나이트', bg1: '#9b7bff', bg2: '#3a1c9a' },
        { text: 'TURBO!', bg1: '#ff7a3c', bg2: '#a81e1e' },
        { text: '드리프트', bg1: '#3cffb0', bg2: '#0a8a6a', stroke: 'rgba(4,44,34,.95)' },
        { text: '빗길 질주', bg1: '#2fe9ff', bg2: '#6a3fd8' },
        { text: '네온 ★ 스타', bg1: '#ff3f8e', bg2: '#5a126a' },
      ],
      boardEmissive: 0.95,
    });

    // ---- 네온 아치 게이트 5개 (병합) ----
    const gateDefs = [
      { s: 0.01, col: 0xff3fd0, text: 'NEON CITY', sign: '#ff54e0' },
      { s: L * 0.13, col: 0x2fe9ff, text: 'SPEED 777', sign: '#35e6ff' },
      { s: L * 0.36, col: 0xffd23f, text: '밤의 질주', sign: '#ffd23f' },
      { s: L * 0.58, col: 0x9b6bff, text: 'TURBO', sign: '#9b6bff' },
      { s: L * 0.80, col: 0x3cffb0, text: 'NIGHT', sign: '#3cffb0' },
    ];
    const signAtlasDefs = gateDefs.map(function (g) { return [g.text, g.sign]; }).concat([
      ['NEON', '#ff54e0'], ['SPEED', '#35e6ff'], ['질주', '#ffd23f'],
    ]);
    const signAtlas = TX.signAtlas(signAtlasDefs);
    const gateParts = [], gatePostParts = [], gateGlowPos = [], gateGlowCol = [], signParts = [];
    const signAtlasQuads = [];
    const glowTexW = U.glowTexture([255, 255, 255], null, 2.2);
    gateDefs.forEach(function (gt, gi) {
      const fr = KTRACK.getFrame(gt.s);
      const G = frameBasisMat(fr, 0, 0);
      const R = 8.05;
      gateParts.push({ geo: new T.TorusGeometry(R, 0.21, 8, 44, Math.PI), matrix: G.clone(), color: gt.col });
      gateParts.push({ geo: new T.TorusGeometry(R, 0.075, 6, 44, Math.PI), matrix: G.clone(), color: 0xffffff });
      for (let sd = -1; sd <= 1; sd += 2) {
        gateParts.push({ geo: new T.TorusGeometry(0.42, 0.08, 6, 14), matrix: G.clone().multiply(M(sd * R, 1.32, 0, Math.PI / 2, 0, 0)), color: gt.col });
        gatePostParts.push({ geo: new T.CylinderGeometry(0.30, 0.40, 1.4, 8), matrix: G.clone().multiply(M(sd * R, 0.6, 0)), color: 0x1b1838 });
      }
      const NB = 9;
      for (let i = 0; i < NB; i++) {
        const a = (i + 0.5) / NB * Math.PI;
        const p = new V3(Math.cos(a) * R, Math.sin(a) * R, 0.15).applyMatrix4(G);
        gateGlowPos.push(p.x, p.y, p.z);
        const cc = new T.Color(gt.col);
        gateGlowCol.push(cc.r, cc.g, cc.b);
      }
      // 사인 (앞/뒤) + 받침판
      const uvR = TX.signCellUV(signAtlas, gi);
      [1, -1].forEach(function (side) {
        const q = new T.PlaneGeometry(5.0, 1.74);
        const uv = q.getAttribute('uv');
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uvR[0] + (uvR[2] - uvR[0]) * uv.getX(k), uvR[1] + (uvR[3] - uvR[1]) * uv.getY(k));
        signAtlasQuads.push({ geo: q, matrix: G.clone().multiply(M(0, R - 1.02, side * 0.42, 0, side < 0 ? Math.PI : 0, 0)) });
      });
      gatePostParts.push({ geo: U.roundedBoxGeometry(5.4, 2.05, 0.22, 0.5, 0.06, 4), matrix: G.clone().multiply(M(0, R - 1.02, 0)), color: 0x0c0a22 });
    });
    const gatesMesh = new T.Mesh(coloredGeo(gateParts.concat(gatePostParts)), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    gatesMesh.frustumCulled = false;
    scene.add(gatesMesh);
    // 게이트 글로우 (Points)
    (function () {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(gateGlowPos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(gateGlowCol, 3));
      const m = new T.PointsMaterial({ map: glowTexW, size: 3.4, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4;
      scene.add(pts);
    })();
    // 게이트 포인트 라이트 2개 (출발선)
    [[-0.5, -5.6, 0xff44d0], [-0.5, 5.6, 0x33dcff]].forEach(function (d) {
      const fr = KTRACK.getFrame(d[0]);
      const p = fr.p.clone().addScaledVector(fr.r, d[1]).addScaledVector(UPV, 5.2);
      const L2 = new T.PointLight(d[2], 12, 22, 2);
      L2.position.copy(p); scene.add(L2);
    });

    // ---- 네온 빌딩 협곡 ----
    const rng = U.mulberry32(60606);
    const bldgs = [];
    const placed = [];
    function tryBuilding(s, side) {
      const fr = KTRACK.getFrame(s);
      const depth = 6.0 + rng() * 4.8;
      const w = 6.4 + rng() * 5.6;
      const nearStart = (s < 62 || s > L - 34);
      let h = 12 + Math.pow(rng(), 1.35) * 34;
      if (nearStart && side > 0) h = 6.5 + rng() * 5.0;
      else if (nearStart && side < 0) h = 9 + rng() * 9;
      const extra = 1.0 + rng() * 3.6 + ((nearStart && side > 0) ? 2.2 : 0);
      const latAbs = HW + 4.4 + depth / 2 + extra;
      const c = fr.p.clone().addScaledVector(fr.r, side * latAbs).addScaledVector(fr.t, (rng() - 0.5) * 2.0);
      const near = KTRACK.nearest(c.x, c.z, 4);
      const halfDiag = Math.hypot(w, depth) * 0.5;
      if (near.dist < HW + 2.6 + halfDiag * 0.86) return false;
      for (let k = 0; k < placed.length; k++) {
        const q = placed[k];
        if (Math.abs(q.x - c.x) < (q.w + w) * 0.5 + 2.2 && Math.abs(q.z - c.z) < (q.d + depth) * 0.5 + 2.2) return false;
      }
      placed.push({ x: c.x, z: c.z, w: w + depth, d: w + depth });
      const gY = field.h(c.x, c.z) - 2.2;
      const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.t, UPV, fr.r));
      bldgs.push({ s: s, side: side, w: w, depth: depth, h: h, c: c, gY: gY, q: q, fr: fr, latAbs: latAbs, variant: Math.floor(rng() * 4), trim: Math.floor(rng() * NEON_COLS.length), signI: rng() < 0.8 && h > 14 ? Math.floor(rng() * 8) : -1, hasSign: h > 14 });
      return true;
    }
    for (let pass = 0; pass < 2; pass++) {
      const stepS = pass === 0 ? 5.6 : 9.5;
      for (let s = 3 + pass * 2; s < L - 2; s += stepS) {
        for (let side = -1; side <= 1; side += 2) {
          const nearStart = (s < 46 || s > L - 34);
          if (!nearStart && rng() < 0.22) continue;
          if (pass === 1 && rng() < 0.45) continue;
          tryBuilding(s + (rng() - 0.5) * 3.2, side);
        }
      }
    }
    // 4종 외벽 텍스처
    const facadeTex = [TX.facade(101, { cols: 8, rows: 16, litP: 0.42 }), TX.facade(202, { cols: 7, rows: 14, litP: 0.36 }), TX.facade(303, { cols: 9, rows: 18, litP: 0.48 }), TX.facade(404, { cols: 6, rows: 12, litP: 0.4 })];
    const wallParts = [[], [], [], []];
    const trimParts = [], skyParts = [], glowPos = [], glowCol = [], roofSignParts = [];
    const trimColor = new T.Color();
    bldgs.forEach(function (bd) {
      const base = new T.Matrix4().compose(new V3(bd.c.x, bd.gY + bd.h / 2, bd.c.z), bd.q, new V3(1, 1, 1));
      const wall = boxSidesGeo(bd.w, bd.h, bd.depth, 9.5, 11.0);
      wallParts[bd.variant].push({ geo: wall, matrix: base });
      // 네온 트림 (정면 모서리 2 + 상단 가로 1)
      const tc = NEON_COLS[bd.trim];
      const zf = -bd.side * (bd.depth / 2 + 0.04);
      const tr = 0.24;
      [1, -1].forEach(function (sd) {
        trimParts.push({ geo: new T.BoxGeometry(tr, bd.h * 0.94, tr), matrix: base.clone().multiply(M(sd * (bd.w / 2 - 0.1), 0, zf)), color: tc });
      });
      trimParts.push({ geo: new T.BoxGeometry(bd.w * 0.97, tr, tr), matrix: base.clone().multiply(M(0, bd.h * 0.47, zf)), color: tc });
      // 모서리 글로우
      const cc = trimColor.setHex(tc);
      [1, -1].forEach(function (sd) {
        [0.22, 0.5, 0.86].forEach(function (fy) {
          const p = new V3(sd * (bd.w / 2 - 0.1), -bd.h / 2 + bd.h * fy, zf).applyMatrix4(base);
          glowPos.push(p.x, p.y, p.z); glowCol.push(cc.r, cc.g, cc.b);
        });
      });
      // 옥상 사인
      if (bd.signI >= 0) {
        const sw = Math.min(bd.w * 0.84, 6.2), sh = sw * 0.34;
        const q = new T.PlaneGeometry(sw, sh);
        const uvR = TX.signCellUV(signAtlas, bd.signI);
        const uv = q.getAttribute('uv');
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uvR[0] + (uvR[2] - uvR[0]) * uv.getX(k), uvR[1] + (uvR[3] - uvR[1]) * uv.getY(k));
        const ly = bd.h / 2 - 2.2 - rng() * 1.4;
        roofSignParts.push({ geo: q, matrix: base.clone().multiply(M(0, ly, zf - 0.12 * bd.side, 0, 0, 0)) });
      }
    });
    wallParts.forEach(function (parts, vi) {
      if (!parts.length) return;
      const geo = U.mergeGeos(parts, false);
      const mat = new T.MeshStandardMaterial({ map: facadeTex[vi], emissiveMap: facadeTex[vi], emissive: 0xffffff, emissiveIntensity: 1.25, color: 0x4c5088, roughness: 0.7, metalness: 0.25 });
      const mesh = new T.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
    });
    const trimMesh = new T.Mesh(coloredGeo(trimParts), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    trimMesh.frustumCulled = false; scene.add(trimMesh);
    // 스카이라인 (47동 병합)
    const srng = U.mulberry32(909);
    const skyMat = new T.MeshStandardMaterial({ color: 0x0c0d26, roughness: 0.9, metalness: 0.1, emissive: 0x180a44, emissiveIntensity: 0.35 });
    for (let i = 0; i < 44; i++) {
      const ang = srng() * Math.PI * 2, rad = 160 + srng() * 95;
      const x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad;
      const w = 14 + srng() * 16, d = 14 + srng() * 16, h = 14 + srng() * 24;
      skyParts.push({ geo: new T.BoxGeometry(w, h, d), matrix: M(x, field.h(x, z) + h / 2 - 4, z, 0, srng() * 3.14, 0) });
    }
    const skyline = new T.Mesh(U.mergeGeos(skyParts, false), skyMat);
    skyline.frustumCulled = false; scene.add(skyline);
    // 사인 병합 (아틀라스 1텍스처 → 1드로우)
    const signMesh = new T.Mesh(U.mergeGeos(signAtlasQuads.concat(roofSignParts), false),
      new T.MeshBasicMaterial({ map: signAtlas, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    signMesh.frustumCulled = false; signMesh.renderOrder = 5;
    scene.add(signMesh);
    // 글로우 Points
    (function () {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(glowPos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(glowCol, 3));
      const m = new T.PointsMaterial({ map: glowTexW, size: 2.5, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4;
      scene.add(pts);
    })();

    // ---- 레일 네온 라인 (병합 1드로우) ----
    (function () {
      const N = KTRACK.N;
      const layers = [
        { lat: HW + 1.335, h0: 0.715, h1: 0.835, color: 0x27d4ff, a: 0.34 },
        { lat: HW + 1.335, h0: 0.762, h1: 0.792, color: 0xd6fbff, a: 0.95 },
      ];
      const parts = [];
      layers.forEach(function (ly) {
        [-1, 1].forEach(function (side) {
          const rows = N + 1, M2 = 2;
          const pos = new Float32Array(rows * M2 * 3), col = new Float32Array(rows * M2 * 3), idx = [];
          const cc = new T.Color(ly.color);
          for (let i = 0; i < rows; i++) {
            const fr = KTRACK.samples[i % N];
            const lat = side * ly.lat;
            for (let j = 0; j < M2; j++) {
              const h = j === 0 ? ly.h0 : ly.h1;
              const o = (i * M2 + j) * 3;
              pos[o] = fr.p.x + fr.r.x * lat + fr.u.x * h;
              pos[o + 1] = fr.p.y + fr.r.y * lat + fr.u.y * h;
              pos[o + 2] = fr.p.z + fr.r.z * lat + fr.u.z * h;
              col[o] = cc.r * ly.a; col[o + 1] = cc.g * ly.a; col[o + 2] = cc.b * ly.a;
            }
          }
          for (let i = 0; i < N; i++) {
            const a = i * 2, b2 = a + 1, c2 = a + 2, d2 = a + 3;
            idx.push(a, c2, b2, b2, c2, d2);
          }
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(pos, 3));
          g.setAttribute('color', new T.BufferAttribute(col, 3));
          g.setIndex(idx);
          parts.push(g);
        });
      });
      // 두 레이어 병합
      const posArr = [], colArr = [], idxArr = []; let off = 0;
      parts.forEach(function (g) {
        const p = g.getAttribute('position').array, c = g.getAttribute('color').array, ix = g.index.array;
        for (let i = 0; i < p.length; i++) { posArr.push(p[i]); colArr.push(c[i]); }
        for (let i = 0; i < ix.length; i++) idxArr.push(ix[i] + off);
        off += p.length / 3; g.dispose();
      });
      const gg = new T.BufferGeometry();
      gg.setAttribute('position', new T.Float32BufferAttribute(posArr, 3));
      gg.setAttribute('color', new T.Float32BufferAttribute(colArr, 3));
      gg.setIndex(idxArr);
      const mesh = new T.Mesh(gg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
      mesh.frustumCulled = false; mesh.renderOrder = 4;
      scene.add(mesh);
    })();

    // ---- 젖은 노면 반사 스트릭 (병합 1드로우) + 웅덩이 ----
    const streakTex = TX.streak();
    const streakParts = [];
    function addStreak(s, lateral, width, length, colorHex, opacity, height) {
      const fr = KTRACK.getFrame(s);
      const g = new T.PlaneGeometry(width, length);
      const cc = new T.Color(colorHex).multiplyScalar(opacity);
      const x = fr.r.clone(), y = fr.t.clone(), z = new V3().crossVectors(x, y).normalize();
      const p = fr.p.clone().addScaledVector(fr.r, lateral).addScaledVector(fr.u, height || 0.02).addScaledVector(y, -length / 2 + 1);
      const m = new T.Matrix4().compose(p, new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), new V3(1, 1, 1));
      streakParts.push({ geo: g, matrix: m, color: cc });
    }
    const g0 = gateDefs[0].s, g1 = gateDefs[1].s;
    addStreak(g0 + 1, -3.3, 2.0, 20, 0xff3fd0, 0.52);
    addStreak(g0 + 1, 3.4, 1.9, 18, 0x2fe9ff, 0.48);
    addStreak(g0 + 1, 0.1, 1.0, 13, 0xffc4ef, 0.22);
    addStreak(g1 - 0.5, -1.7, 1.8, 16, 0x2fe9ff, 0.40);
    addStreak(g1 - 0.5, 2.5, 1.3, 14, 0xffd23f, 0.28);
    addStreak(g1 - 0.5, 0.3, 0.9, 12, 0xffffff, 0.13);
    const edgeStreaks = [
      [8.5, -HW + 1.05, 0.8, 8, 0xffb347, 0.20], [13, HW - 1.05, 0.85, 9, 0xff3fd0, 0.18],
      [21, -HW + 1.05, 0.75, 8, 0x2fe9ff, 0.18], [26.5, HW - 1.05, 0.8, 8, 0xffd23f, 0.17],
      [31, -HW + 1.1, 0.8, 8, 0x9b6bff, 0.18], [42, HW - 1.15, 0.8, 8, 0x2fe9ff, 0.16],
      [L - 9, -HW + 1.05, 0.75, 7, 0xff8a3c, 0.17], [L - 15, HW - 1.05, 0.75, 7, 0x3cffb0, 0.15],
    ];
    edgeStreaks.forEach(function (e) { addStreak(e[0], e[1], e[2], e[3], e[4], e[5]); });
    addStreak(6, 0.6, 2.8, 20, 0x9fb8ff, 0.075);
    const streakMesh = new T.Mesh(coloredGeo(streakParts), new T.MeshBasicMaterial({ map: streakTex, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    streakMesh.renderOrder = 5; streakMesh.frustumCulled = false;
    scene.add(streakMesh);
    // 웅덩이 (병합 1드로우)
    const puddleTex = U.glowTexture([200, 220, 255], null, 1.6);
    const puddleParts = [];
    const puddleDefs = [[-8, -2.6, 3.4, 6.0, 0.055], [4.5, 2.8, 3.0, 5.5, 0.06], [14, -1.8, 3.6, 6.5, 0.05], [23, 1.6, 3.0, 5.5, 0.055], [L - 17, 1.2, 3.6, 7, 0.045]];
    puddleDefs.forEach(function (pd) {
      const fr = KTRACK.getFrame(pd[0]);
      const x = fr.r.clone(), y = fr.t.clone(), z = new V3().crossVectors(x, y).normalize();
      const p = fr.p.clone().addScaledVector(fr.r, pd[1]).addScaledVector(fr.u, 0.018);
      const cc = new T.Color(0xcfe0ff).multiplyScalar(pd[4]);
      puddleParts.push({ geo: new T.PlaneGeometry(pd[2], pd[3]), matrix: new T.Matrix4().compose(p, new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), new V3(1, 1, 1)), color: cc });
    });
    const puddleMesh = new T.Mesh(coloredGeo(puddleParts), new T.MeshBasicMaterial({ map: puddleTex, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    puddleMesh.renderOrder = 3; puddleMesh.frustumCulled = false;
    scene.add(puddleMesh);

    // ---- 빗방울 물보라 링 (인스턴스) ----
    const splashCount = 24;
    const splashGeo = new T.RingGeometry(0.17, 0.23, 12);
    const splashMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide });
    const splashMesh = new T.InstancedMesh(splashGeo, splashMat, splashCount);
    const sRng = U.mulberry32(4411);
    const splashes = [];
    for (let i = 0; i < splashCount; i++) {
      const s = (sRng() - 0.5) * 60;
      const lat = (sRng() * 2 - 1) * (HW - 1.2);
      const fr = KTRACK.getFrame(s);
      const x = fr.r.clone(), y = fr.t.clone(), z = new V3().crossVectors(x, y).normalize();
      splashes.push({ q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), p: fr.p.clone().addScaledVector(fr.r, lat).addScaledVector(fr.u, 0.045), phase: sRng() });
    }
    splashMesh.frustumCulled = false; splashMesh.renderOrder = 6;
    scene.add(splashMesh);
    const splashColor = new T.Color();
    const _spMat = new T.Matrix4(), _spSc = new V3();      // ⚡ 20270101m 매 프레임 재사용(할당 0)
    function updateSplashes(t) {
      for (let i = 0; i < splashCount; i++) {
        const sp = splashes[i];
        const p = ((t * 1.5 + sp.phase) % 1 + 1) % 1;
        const sc = 0.45 + p * 1.45;
        _spSc.set(sc, sc, sc);
        _spMat.compose(sp.p, sp.q, _spSc);
        splashMesh.setMatrixAt(i, _spMat);
        const k = 0.5 * (1 - p) * (1 - p);
        splashColor.setRGB(0.7 * k, 0.86 * k, k);
        splashMesh.setColorAt(i, splashColor);
      }
      splashMesh.instanceMatrix.needsUpdate = true;
      if (splashMesh.instanceColor) splashMesh.instanceColor.needsUpdate = true;
    }
    updateSplashes(0);

    // ---- 3D 빗줄기 ----
    const rain = ENV.buildParticles({
      count: 3000, texture: TX.rainDrop(), size: 0.62, opacity: 0.62, seed: 919, additive: true, color: 0xcfe8ff,
      hx: 30, hz: 40, y0: 0.2, y1: 26, vy: -24, vx: -2.2, vz: 0, speed: 1.15, aheadZ: -14, name: 'rain', renderOrder: 8,
    });
    scene.add(rain.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      rain.update(dt, t, camPos);
      updateSplashes(t);
    };
    return api;
  };

  window.__THEME_HELPERS__ = { M: M, frameBasisMat: frameBasisMat, frameTURMat: frameTURMat, BagAt: BagAt, stripeTex: stripeTex, instBlobs: instBlobs, coloredGeo: coloredGeo, blobUnit: blobUnit, defaultPlacements: defaultPlacements, addTrack: addTrack, setupShadow: setupShadow, boxSidesGeo: boxSidesGeo,
    clearCache: function () { Object.keys(_blobUnit).forEach(function (k) { _blobUnit[k].dispose(); delete _blobUnit[k]; }); } };
})();
