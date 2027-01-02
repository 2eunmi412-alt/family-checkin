/* ============================================================
   kart-3d-full — env.js
   지형·스커트·하늘·환경맵·구름·파티클(비/눈/잎/모래/물보라) 공용
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const V3 = T.Vector3;
  const ENV = (window.KENV = {});

  /* ============================================================
     지형 필드: 트랙 근처는 노면 높이에 맞춰 깎고, 멀어지면 base(x,z)
     ============================================================ */
  ENV.makeField = function (baseFn, opts) {
    opts = opts || {};
    const nearW = opts.nearW == null ? 1.5 : opts.nearW;
    const farW = opts.farW == null ? 14.0 : opts.farW;
    const drop = opts.drop == null ? 0.12 : opts.drop;
    const info = function (x, z) {
      const n = KTRACK.nearest(x, z, 7);
      const base = baseFn(x, z);
      const hwN = (KTRACK.samples[n.i] && KTRACK.samples[n.i].hw) || KTRACK.HALF_W;
      const w = U.smoothstep(hwN + nearW, hwN + farW, n.dist);
      const h = U.lerp(n.ySurf - drop, base, w);
      return { h: h, n: n, w: w, base: base };
    };
    return { info: info, h: function (x, z) { return info(x, z).h; } };
  };

  /* ============================================================
     지형 메쉬 (버텍스 컬러 + 노이즈 텍스처)
     ============================================================ */
  ENV.buildTerrain = function (field, o) {
    o = o || {};
    const b = o.bounds;
    const STEP = o.step || 2.5;
    const X0 = b.x0, X1 = b.x1, Z0 = b.z0, Z1 = b.z1;
    const nx = Math.round((X1 - X0) / STEP), nz = Math.round((Z1 - Z0) / STEP);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
    const col = new Float32Array((nx + 1) * (nz + 1) * 3);
    const uv = new Float32Array((nx + 1) * (nz + 1) * 2);
    const idx = [];
    const c = new T.Color();
    for (let iz = 0; iz <= nz; iz++) {
      for (let ix = 0; ix <= nx; ix++) {
        const x = X0 + ix * STEP, z = Z0 + iz * STEP;
        const info = field.info(x, z);
        const k = (iz * (nx + 1) + ix);
        pos[k * 3] = x; pos[k * 3 + 1] = info.h; pos[k * 3 + 2] = z;
        uv[k * 2] = x / (o.uvScale || 13.0); uv[k * 2 + 1] = z / (o.uvScale || 13.0);
        c.setRGB(1, 1, 1);
        if (o.colorFn) o.colorFn(c, x, z, info);
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
    }
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const a = iz * (nx + 1) + ix, b2 = a + 1, d = a + nx + 1, e = d + 1;
      idx.push(a, d, b2, b2, d, e);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const noise = TX.groundNoise(o.noiseSeed || 5, { blades: o.blades || 2400 });
    noise.repeat.set(1, 1);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, map: noise,
      roughness: o.roughness == null ? 0.95 : o.roughness,
      metalness: o.metalness || 0,
      envMapIntensity: o.envMapIntensity == null ? 0.25 : o.envMapIntensity,
    });
    const mesh = new T.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = 'terrain';
    return mesh;
  };

  /* ============================================================
     노면 옆 흙막이 스커트 (양쪽 1메시로 병합)
     ============================================================ */
  ENV.buildSkirt = function (color, color2, depth) {
    const N = KTRACK.N, L = KTRACK.L, HW = KTRACK.HALF_W;
    const D = depth || 1.7;
    const parts = [];
    [-1, 1].forEach(function (side) {
      const prof = [[HW + 0.36, 0.02], [HW + 0.55, -0.45], [HW + 0.45, -D]];
      const rows = N + 1, M = prof.length;
      const pos = new Float32Array(rows * M * 3), col = new Float32Array(rows * M * 3), idx = [];
      const c1 = new T.Color(color), c2 = new T.Color(color2), c = new T.Color();
      for (let i = 0; i < rows; i++) {
        const fr = KTRACK.samples[i % N];
        const hwS = fr.hw == null ? HW : fr.hw;
        for (let j = 0; j < M; j++) {
          const lat = side * (prof[j][0] - HW + hwS), h = prof[j][1];
          const o = (i * M + j) * 3;
          pos[o] = fr.p.x + fr.r.x * lat + fr.u.x * h;
          pos[o + 1] = fr.p.y + fr.r.y * lat + fr.u.y * h;
          pos[o + 2] = fr.p.z + fr.r.z * lat + fr.u.z * h;
          c.copy(c1).lerp(c2, j / (M - 1));
          col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
        }
      }
      for (let i = 0; i < N; i++) for (let j = 1; j < M - 1; j++) {
        const a = i * M + j, b = a + 1, d = a + M, e = d + 1;
        if (side > 0) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals();
      parts.push(g);
    });
    // 두 스커트를 하나로
    const posA = parts[0].getAttribute('position').array, posB = parts[1].getAttribute('position').array;
    const colA = parts[0].getAttribute('color').array, colB = parts[1].getAttribute('color').array;
    const nA = parts[0].getAttribute('normal').array, nB = parts[1].getAttribute('normal').array;
    const iA = Array.from(parts[0].index.array), iB = Array.from(parts[1].index.array);
    const off = posA.length / 3;
    const pos = new Float32Array(posA.length + posB.length); pos.set(posA); pos.set(posB, posA.length);
    const col = new Float32Array(colA.length + colB.length); col.set(colA); col.set(colB, colA.length);
    const nor = new Float32Array(nA.length + nB.length); nor.set(nA); nor.set(nB, nA.length);
    const idx = iA.concat(iB.map(function (v) { return v + off; }));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setIndex(idx);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide });
    const m = new T.Mesh(g, mat);
    m.receiveShadow = true;
    m.name = 'skirt';
    return m;
  };

  /* ============================================================
     하늘 돔
     ============================================================ */
  ENV.buildSky = function (stops, opts) {
    opts = opts || {};
    const tex = TX.skyGradient(stops, opts);
    tex.wrapS = T.RepeatWrapping;
    const geo = new T.SphereGeometry(opts.radius || 430, 32, 20);
    const mat = new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false });
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    mesh.name = 'sky';
    return mesh;
  };

  /* ============================================================
     PMREM 환경맵 (테마별)
     ============================================================ */
  const ENV_KINDS = {
    park: { sky: [[0, '#2f79e0'], [0.3, '#6db3ff'], [0.46, '#cdeaff'], [0.5, '#f3fbff'], [0.54, '#9ccc72'], [0.72, '#5a9a44'], [1, '#3e7534']], sun: [9, 8.2, 6.4], sunPos: [-60, 92, 120], band: [1.6, 1.7, 1.9] },
    neon: { sky: [[0, '#02010c'], [0.30, '#080424'], [0.44, '#150836'], [0.5, '#241046'], [0.55, '#070512'], [1, '#020208']], neonPanels: true, moon: [0.8, 0.9, 1.15], moonPos: [44, 34, -60] },
    ice: { sky: [[0, '#3f7fd8'], [0.28, '#7fb8f0'], [0.46, '#d8f1ff'], [0.5, '#ffffff'], [0.54, '#cfe6f5'], [0.75, '#a9cfe8'], [1, '#8fbcd8']], sun: [6.0, 6.8, 8.0], sunPos: [-40, 70, 110], band: [2.0, 2.2, 2.4] },
    autumn: { sky: [[0, '#3a6fc4'], [0.28, '#7da9dc'], [0.44, '#f6d9a8'], [0.5, '#ffe2b0'], [0.54, '#c8833e'], [0.75, '#8e5a2c'], [1, '#6b4320']], sun: [10, 7.2, 4.6], sunPos: [90, 46, 80], band: [2.0, 1.6, 1.1] },
    desert: { sky: [[0, '#3f8fe0'], [0.28, '#8fc4f2'], [0.44, '#ffe9bd'], [0.5, '#fff3d6'], [0.54, '#e7c07a'], [0.75, '#d2a35c'], [1, '#b98745']], sun: [11, 10.5, 8.6], sunPos: [30, 110, 80], band: [2.3, 2.0, 1.5] },
    bridge: { sky: [[0, '#2a76d8'], [0.3, '#66aef2'], [0.46, '#cdeaff'], [0.5, '#eaf8ff'], [0.53, '#7ec2ea'], [0.7, '#2f8ad0'], [1, '#1f6cb4']], sun: [9, 8.8, 7.6], sunPos: [50, 100, 70], band: [1.9, 2.1, 2.3] },
    coast: { sky: [[0, '#1a6be0'], [0.28, '#3f97f2'], [0.44, '#9fdcff'], [0.5, '#f0fcff'], [0.53, '#7fe4d0'], [0.72, '#2fb8c8'], [1, '#0f8fa8']], sun: [10, 9.6, 8.2], sunPos: [-50, 92, 70], band: [1.5, 2.0, 1.9] },
    rainbow: { sky: [[0, '#04021a'], [0.30, '#120a3c'], [0.45, '#3a2496'], [0.5, '#8f6cff'], [0.55, '#1a1048'], [1, '#05030f']], moon: [1.1, 1.0, 1.5], moonPos: [-30, 50, -70], neonPanels: true },
    lava: { sky: [[0, '#180508'], [0.30, '#3a100c'], [0.46, '#8a2a10'], [0.5, '#ff7a24'], [0.55, '#40120c'], [1, '#160606']], sun: [1.8, 0.7, 0.25], sunPos: [30, 26, 80], band: [1.6, 0.5, 0.2] },
    sky: { sky: [[0, '#4a9cff'], [0.30, '#8fc8ff'], [0.46, '#e8f6ff'], [0.5, '#ffffff'], [0.54, '#cfe8ff'], [0.75, '#b0d4ff'], [1, '#9cc4f4']], sun: [10, 10, 9.5], sunPos: [-40, 90, 80], band: [2.0, 2.1, 2.2] },
    candy: { sky: [[0, '#ff9ecf'], [0.30, '#ffc4e4'], [0.46, '#fff0f8'], [0.5, '#fff6fb'], [0.54, '#d8f7ec'], [0.75, '#a8e8d0'], [1, '#90dcc0']], sun: [10, 9, 8.5], sunPos: [-50, 80, 70], band: [2.1, 1.8, 2.0] },
    town: { sky: [[0, '#3f86e0'], [0.30, '#7ab4f4'], [0.46, '#cfeaff'], [0.5, '#eef8ff'], [0.54, '#cfe6f0'], [0.75, '#b8d8e8'], [1, '#a8cfe4']], sun: [9.5, 9, 8], sunPos: [-50, 90, 80], band: [1.9, 2.0, 2.1] },
    school: { sky: [[0, '#2f78e0'], [0.30, '#6fb0f6'], [0.46, '#cdeaff'], [0.5, '#f4fbff'], [0.54, '#cfe8c8'], [0.75, '#a8d6a4'], [1, '#94c890']], sun: [10, 9.4, 8.2], sunPos: [-52, 90, 78], band: [1.9, 2.1, 1.8] },
    mart: { sky: [[0, '#283a8e'], [0.30, '#8a5fc0'], [0.45, '#ff9e78'], [0.5, '#ffd8a0'], [0.55, '#6a5478'], [1, '#3a3454']], sun: [9.5, 5.2, 2.6], sunPos: [-70, 40, 70], band: [1.6, 1.1, 1.0] },
    playground: { sky: [[0, '#2f8cf0'], [0.30, '#7cc0ff'], [0.46, '#d8f2ff'], [0.5, '#fffaf0'], [0.54, '#ffe2b0'], [0.75, '#e8c890'], [1, '#d8b078']], sun: [10.5, 9.6, 8], sunPos: [-48, 94, 76], band: [2.1, 2.0, 1.7] },
    waterpark: { sky: [[0, '#1a6fe0'], [0.30, '#4fa8f6'], [0.46, '#bfe8ff'], [0.5, '#f0fcff'], [0.54, '#8fe8f0'], [0.75, '#4fd0e8'], [1, '#2fb8d8']], sun: [10.5, 10.5, 9.5], sunPos: [-46, 100, -30], band: [1.6, 2.1, 2.2] },
  };

  ENV.buildEnvMap = function (renderer, kind) {
    const K = ENV_KINDS[kind] || ENV_KINDS.park;
    const es = new T.Scene();
    const domeTex = TX.skyGradient(K.sky);
    const dome = new T.Mesh(new T.SphereGeometry(60, 24, 16), new T.MeshBasicMaterial({ map: domeTex, side: T.BackSide, toneMapped: false }));
    es.add(dome);
    function hdrSphere(rgb, pos, r) {
      const mat = new T.MeshBasicMaterial({ toneMapped: false });
      mat.color.setRGB(rgb[0], rgb[1], rgb[2]);
      const m = new T.Mesh(new T.SphereGeometry(r || 5, 12, 8), mat);
      m.position.copy(new V3(pos[0], pos[1], pos[2]).normalize().multiplyScalar(52));
      es.add(m);
    }
    if (K.sun) hdrSphere(K.sun, K.sunPos, K.sun === ENV_KINDS.ice.sun ? 7.5 : 5.5);
    if (K.moon) hdrSphere(K.moon, K.moonPos, 4.5);
    if (K.band) {
      const mat = new T.MeshBasicMaterial({ toneMapped: false, side: T.BackSide });
      mat.color.setRGB(K.band[0], K.band[1], K.band[2]);
      const band = new T.Mesh(new T.CylinderGeometry(55, 55, 9, 24, 1, true), mat);
      band.position.y = 6;
      es.add(band);
    }
    if (K.neonPanels) {
      const cols = [
        [[1.5, 0.16, 1.05], [-22, 14, 14], [10, 18]],
        [[0.16, 1.05, 1.5], [24, 16, 6], [9, 20]],
        [[1.6, 0.75, 0.16], [6, 10, 30], [16, 5]],
        [[0.7, 0.25, 1.5], [-4, 30, -24], [22, 6]],
        [[1.3, 0.3, 0.75], [18, 6, -22], [8, 10]],
      ];
      cols.forEach(function (c) {
        const m = new T.MeshBasicMaterial({ toneMapped: false });
        m.color.setRGB(c[0][0], c[0][1], c[0][2]);
        const p = new T.Mesh(new T.PlaneGeometry(c[2][0], c[2][1]), m);
        p.position.set(c[1][0], c[1][1], c[1][2]);
        p.lookAt(0, 4, 0);
        es.add(p);
      });
    }
    const pm = new T.PMREMGenerator(renderer);
    pm.compileCubemapShader();
    const rt = pm.fromScene(es, 0.035, 0.5, 200);
    pm.dispose();
    es.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    domeTex.dispose();
    rt._kind = kind;
    return rt;
  };

  /* ============================================================
     3D 구름 (모두 1메시로 병합)
     ============================================================ */
  ENV.buildClouds = function (spots, opts) {
    opts = opts || {};
    const rng = U.mulberry32(opts.seed || 4242);
    const puffs = [];
    const unit = new T.SphereGeometry(1, 12, 9);
    spots.forEach(function (s) {
      const n = 6 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const ang = (t - 0.5) * 2.3;
        const r = (i === 0 ? 16 : 9 + rng() * 8) * (s[3] || 1);
        const px = s[0] + (Math.sin(ang) * 30 + (rng() - 0.5) * 7) * (s[3] || 1);
        const py = s[1] + (i === 0 ? 4 : rng() * 6 - 1) * (s[3] || 1);
        const pz = s[2] + (rng() - 0.5) * 10 * (s[3] || 1);
        const m = new T.Matrix4().compose(new V3(px, py, pz), new T.Quaternion(), new V3(r * 1.4, r * 0.68, r * 1.05));
        puffs.push({ geo: unit, matrix: m });
      }
    });
    const geo = U.mergeGeos(puffs, false);
    const mat = new T.MeshStandardMaterial({ color: opts.color || 0xffffff, roughness: 1.0, metalness: 0.0, emissive: opts.emissive || 0xd6e8ff, emissiveIntensity: opts.emissiveIntensity == null ? 0.62 : opts.emissiveIntensity, fog: false });
    const mesh = new T.Mesh(geo, mat);
    mesh.name = 'clouds';
    mesh.frustumCulled = false;
    return mesh;
  };

  /* ============================================================
     별 (Points 1드로우)
     ============================================================ */
  ENV.buildStars = function (count, radius) {
    const N = count || 1400;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const R = U.mulberry32(1203);
    const c = new T.Color();
    for (let i = 0; i < N; i++) {
      const az = R() * Math.PI * 2;
      const el = Math.asin(0.04 + R() * 0.94);
      const r = radius || 400;
      pos[i * 3] = Math.cos(az) * Math.cos(el) * r;
      pos[i * 3 + 1] = Math.sin(el) * r;
      pos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * r;
      const tint = R();
      if (tint < 0.2) c.setRGB(1.0, 0.85, 0.7); else if (tint < 0.45) c.setRGB(0.7, 0.85, 1.0); else c.setRGB(1, 1, 1);
      const b = 0.5 + R() * 0.5;
      col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.PointsMaterial({ size: 3.2, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false, map: U.glowTexture([255, 255, 255], null, 1.6), blending: T.AdditiveBlending });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    return pts;
  };

  /* ============================================================
     파티클 (비·눈·꽃잎·단풍잎·모래·물보라)
     ============================================================ */
  ENV.buildParticles = function (o) {
    const COUNT = o.count;
    const pos = new Float32Array(COUNT * 3);
    const col = new Float32Array(COUNT * 3);
    const rng = U.mulberry32(o.seed || 919);
    const hx = o.hx, hz = o.hz, y0 = o.y0, y1 = o.y1;
    const spd = new Float32Array(COUNT);
    const ph = new Float32Array(COUNT);
    const cc = new T.Color();
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (rng() * 2 - 1) * hx;
      pos[i * 3 + 1] = y0 + rng() * (y1 - y0);
      pos[i * 3 + 2] = (rng() * 2 - 1) * hz;
      spd[i] = (o.speed || 1) * (0.7 + rng() * 0.6);
      ph[i] = rng() * 6.283;
      if (o.colors) {
        cc.set(o.colors[Math.floor(rng() * o.colors.length)]);
        col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (o.colors) geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.PointsMaterial({
      map: o.texture, size: o.size, sizeAttenuation: true, transparent: true, opacity: o.opacity == null ? 0.85 : o.opacity,
      depthWrite: false, vertexColors: !!o.colors, blending: o.additive ? T.AdditiveBlending : T.NormalBlending,
      color: o.color || 0xffffff, toneMapped: false,
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = o.renderOrder || 7;
    pts.name = o.name || 'particles';
    const vy = o.vy || 0, vx = o.vx || 0, vz = o.vz || 0;
    const sway = o.sway || 0, swayF = o.swayF || 1;
    const upd = function (dt, t, camPos) {
      const arr = geo.attributes.position.array;
      const cx = camPos.x + (o.aheadX || 0), cz = camPos.z + (o.aheadZ || 0);
      for (let i = 0; i < COUNT; i++) {
        let x = arr[i * 3] + (vx + (sway ? Math.sin(t * swayF + ph[i]) * sway : 0)) * dt;
        let y = arr[i * 3 + 1] + (vy + (sway && o.swayY ? Math.cos(t * swayF * 0.8 + ph[i]) * o.swayY : 0)) * dt;
        let z = arr[i * 3 + 2] + (vz + (sway ? Math.cos(t * swayF * 0.6 + ph[i]) * sway * 0.5 : 0)) * dt;
        // 카메라 주변 박스로 감싸기 (월드 좌표 유지)
        const wx = hx * 2, wz = hz * 2, wy = y1 - y0;
        x = cx - hx + (((x - (cx - hx)) % wx) + wx) % wx;
        z = cz - hz + (((z - (cz - hz)) % wz) + wz) % wz;
        y = y0 + (((y - y0) % wy) + wy) % wy;
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    };
    // 초기 위치를 (0,0) 중심에서 카메라 주변으로 이동
    upd(0, 0, new V3(0, 0, 0));
    return { points: pts, update: upd };
  };
})();
