/* ============================================================
   kart-3d-full — themes4.js  (2027-01-02a 신규 4코스 월드 빌더)
     13. 우리 학교 운동장·복도 (school)   — 연필 모양 트랙 · 운동장 · 학교 건물 · 체육관
     14. 동네 마트·주차장 램프 (mart)      — 옥상 주차장 · 쇼핑카트 슬라럼 · 마트 건물
     15. 대왕 놀이터·모래성 (playground)   — 세 탑 모래성 · 미끄럼틀 · 시소 · 터널
     16. 워터파크 슬라이드 (waterpark)     — 물방울 트랙 · 파란 튜브 슬라이드 · 물놀이장
   - 모든 정적 소품은 coloredGeo 병합 / Instanced 로 드로우콜 최소화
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
  const M = H.M, frameBasisMat = H.frameBasisMat, coloredGeo = H.coloredGeo, addTrack = H.addTrack, setupShadow = H.setupShadow, instBlobs = H.instBlobs;

  function tex2(W, Hh, draw, opts) {
    const c = U.canvas(W, Hh), g = c.getContext('2d');
    draw(g, W, Hh);
    return TX.tex(c, opts || {});
  }
  function stdMat(extra) {
    return new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.62, metalness: 0.02 }, extra || {}));
  }
  /* 트랙 주변(road) 밖으로 나가는 소품 배치용 헬퍼: s(미터), lat(좌우 m) */
  function at(s, lat) {
    const fr = KTRACK.getFrame(s);
    return { fr: fr, p: fr.p.clone().addScaledVector(fr.r, lat) };
  }

  /* ============================================================
     13. 우리 학교 운동장·복도 (school)
     ============================================================ */
  function schoolFacadeTex() {
    return tex2(512, 256, function (g, W, Hh) {
      // 밝은 크림색 교사 외벽 + 파란 지붕띠
      const gr = g.createLinearGradient(0, 0, 0, Hh);
      gr.addColorStop(0, '#fff3df'); gr.addColorStop(0.12, '#ffe9c8'); gr.addColorStop(1, '#f4d7b0');
      g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
      // 창문 3줄 × 8열
      const cols = 8, rows = 3;
      const cw = W / cols, ch = (Hh - 28) / rows;
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const x = q * cw + cw * 0.16, y = 22 + r * ch + ch * 0.16;
          const ww = cw * 0.68, wh = ch * 0.58;
          g.fillStyle = '#ffffff'; g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
          const gg = g.createLinearGradient(x, y, x + ww, y + wh);
          gg.addColorStop(0, '#9fd8ff'); gg.addColorStop(0.55, '#5aa8e8'); gg.addColorStop(1, '#b8ecff');
          g.fillStyle = gg; g.fillRect(x, y, ww, wh);
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.fillRect(x + ww * 0.49, y, 2.5, wh);
          g.fillRect(x, y + wh * 0.48, ww, 2.5);
        }
      }
      // 아래쪽 현관 띠
      g.fillStyle = 'rgba(90,120,170,0.38)'; g.fillRect(0, Hh - 20, W, 20);
      // 파란 처마 띠 (맨 위)
      g.fillStyle = '#3f8fe0'; g.fillRect(0, 0, W, 14);
      g.fillStyle = '#8fd0ff'; g.fillRect(0, 14, W, 4);
    }, { repeat: true, aniso: 8 });
  }

  THEMES.school = function (scene, renderer) {
    const api = { id: 'school', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#2f78e0'], [0.18, '#4f97f0'], [0.36, '#8cc6fa'], [0.45, '#c8e8ff'],
      [0.50, '#f4fbff'], [0.53, '#d8efd0'], [0.68, '#b2dcae'], [1.00, '#9ccf9c'],
    ], { sun: 'rgba(255,252,232,0.92)', sunY: 0.40 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xd8eeff, 0.0014);
    scene.add(new T.HemisphereLight(0xeef8ff, 0x86a878, 0.96));
    scene.add(new T.AmbientLight(0xffffff, 0.12));
    const sun = new T.DirectionalLight(0xfff4e0, 3.8);
    const sunDir = new V3(-52, 86, 62).normalize();
    setupShadow(sun, 1536, 54);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'school');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 학교 운동장 지형 (운동장 흙 + 빨간 트랙 링 + 잔디) ---- */
    const field = ENV.makeField(function (x, z) {
      let h = 0.6 + 0.16 * Math.sin(x * 0.04 + 0.5) * Math.cos(z * 0.033 - 0.2);
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz * 0.92), a = Math.atan2(dz, dx);
      h += U.smoothstep(120, 210, r) * (9 + 4 * Math.sin(a * 3.0 + 0.4) + 2 * Math.sin(a * 7.0 + 1.1));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 125, x1: b.maxX + 125, z0: b.minZ - 125, z1: b.maxZ + 125 },
      step: 2.7, uvScale: 12, noiseSeed: 53, blades: 1700, roughness: 0.94, envMapIntensity: 0.25,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.06 + Math.sin(z * 0.05) * 1.8) * Math.cos(z * 0.055 - 0.3);
        cA.setRGB(0.32, 0.62, 0.28); cB.setRGB(0.50, 0.76, 0.36); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 연필 몸통 안쪽 = 운동장 (모래 흙 + 빨간 트랙 링)
        const ex = (x + 12) / 78, ez = (z + 4) / 22;
        const e = Math.sqrt(ex * ex + ez * ez);
        const inside = U.smoothstep(1.06, 0.92, e) * U.smoothstep(1.02, 0.86, 1 - Math.abs(x + 12) / 82);
        if (inside > 0.01) {
          // 운동장 흙
          cC.setRGB(0.90, 0.80, 0.60); c.lerp(cC, inside * 0.86);
          // 빨간 트랙 링 (e 0.74~0.90)
          const ring = U.smoothstep(0.70, 0.76, e) * (1 - U.smoothstep(0.88, 0.94, e));
          cC.setRGB(0.78, 0.34, 0.28); c.lerp(cC, inside * ring * 0.9);
          const inner = 1 - U.smoothstep(0.60, 0.68, e);
          cC.setRGB(0.40, 0.68, 0.34); c.lerp(cC, inside * inner * 0.75);
        }
        // 도로 옆 = 학교 마당 잔디
        const walk = 1 - U.smoothstep(HW + 2.4, HW + 4.4, info.n.dist);
        cC.setRGB(0.58, 0.76, 0.42); c.lerp(cC, walk * 0.55);
        const far = U.smoothstep(9, 22, info.h); cC.setRGB(0.40, 0.60, 0.40); c.lerp(cC, far * 0.55);
      },
    }));
    scene.add(ENV.buildSkirt(0xb8c4a0, 0x94a888, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 150, 86, cz - 120, 1.35], [cx + 60, 98, cz - 160, 1.5], [cx + 190, 80, cz + 10, 1.2],
      [cx - 190, 90, cz + 70, 1.3], [cx - 30, 94, cz + 150, 1.35], [cx + 160, 92, cz + 130, 1.25],
    ], { color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 0.66 }));

    /* ---- 노면: 빨간 고무 운동장 트랙 + 흰색 레인 라인 ---- */
    const trackTex = TX.asphalt({ base: '#9a4c3c', line: '#fff6e6', seed: 47 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: trackTex, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.35 }),
      curbA: new T.MeshStandardMaterial({ color: 0x3f8fe0, roughness: 0.5 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.5 }),
      railMat: new T.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.42, metalness: 0.28 }),
      postMat: new T.MeshStandardMaterial({ color: 0x4f86c8, roughness: 0.5, metalness: 0.3 }),
      railOpts: { postStep: 3.6 },
      boardDefs: [
        { text: '우리 학교 운동장', bg1: '#4f9dff', bg2: '#1f5fd0' },
        { text: '체육 시간', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '운동회 그랑프리', bg1: '#ff6f61', bg2: '#c8322a' },
        { text: '1반 화이팅', bg1: '#59d97c', bg2: '#1e9d55' },
        { text: '모래밭 점프', bg1: '#ffb347', bg2: '#e08600' },
        { text: '교실 복도 급커브', bg1: '#9b7bff', bg2: '#4a24c8' },
        { text: '급식 시간', bg1: '#ff8fc4', bg2: '#c83a8a' },
        { text: '학교 종소리', bg1: '#3fd0c8', bg2: '#0f8a9a' },
      ],
    });

    /* ---- 학교 건물 (연필 몸통 안쪽, 잔디 운동장 북쪽) ---- */
    (function () {
      const facTex = schoolFacadeTex();
      const bx = -18, bz = -4;
      const gy = field.h(bx, bz);
      const bodyMat = new T.MeshStandardMaterial({ map: facTex, roughness: 0.82, metalness: 0.02 });
      const roofMat = new T.MeshStandardMaterial({ color: 0x3f8fe0, roughness: 0.6, metalness: 0.1 });
      const trimMat = new T.MeshStandardMaterial({ color: 0xfff3df, roughness: 0.7 });
      const g = new T.Group();
      const W = 54, D = 15, Hh = 10.5;
      // 벽체 4면 (텍스처 반복)
      const sideTex = facTex.clone(); sideTex.needsUpdate = true; sideTex.repeat.set(3, 1);
      const frontMat = new T.MeshStandardMaterial({ map: sideTex, roughness: 0.82 });
      const wall = new T.Mesh(new T.BoxGeometry(W, Hh, D), [bodyMat, bodyMat, roofMat, trimMat, frontMat, frontMat]);
      wall.position.set(bx, gy + Hh / 2, bz);
      wall.castShadow = true; wall.receiveShadow = true;
      g.add(wall);
      // 지붕 (둥근 파란 지붕)
      const roof = new T.Mesh(U.roundedBoxGeometry(W + 3, 1.2, D + 3, 0.5, 0.4), roofMat);
      roof.position.set(bx, gy + Hh + 0.5, bz); roof.castShadow = true; g.add(roof);
      // 현관 캐노피
      const porch = new T.Mesh(U.roundedBoxGeometry(12, 0.5, 4.5, 0.2, 0.2), trimMat);
      porch.position.set(bx + 8, gy + 3.4, bz + D / 2 + 2.2); porch.castShadow = true; g.add(porch);
      for (let k = -1; k <= 1; k += 2) {
        const col = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 3.2, 8), trimMat);
        col.position.set(bx + 8 + k * 5.4, gy + 1.7, bz + D / 2 + 4.0); col.castShadow = true; g.add(col);
      }
      // 시계 (둥근 흰 원 + 파란 테두리) — 정면 중앙 위
      const clockMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      const clockRim = new T.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.4 });
      const clk = new T.Mesh(new T.CircleGeometry(1.25, 24), clockMat);
      clk.position.set(bx, gy + Hh - 2.2, bz + D / 2 + 0.06); g.add(clk);
      const rim = new T.Mesh(new T.TorusGeometry(1.25, 0.16, 8, 24), clockRim);
      rim.position.copy(clk.position); g.add(rim);
      // 깃대 + 학교 깃발 (흰 바탕 + 하늘/분홍 줄)
      const pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 9, 8), new T.MeshStandardMaterial({ color: 0xcfd8e4, metalness: 0.8, roughness: 0.3 }));
      pole.position.set(bx - W / 2 + 4, gy + Hh + 5.0, bz); pole.castShadow = true; g.add(pole);
      const flagParts = [];
      const fcols = [0xffffff, 0x4f9dff, 0xffd23f, 0xff7ab0, 0x59d97c];
      for (let i = 0; i < 5; i++) flagParts.push({ geo: new T.PlaneGeometry(3.2, 0.42), matrix: M(1.65, 0, 0.9 - i * 0.42, 0, Math.PI / 2, 0), color: fcols[i] });
      const flag = new T.Mesh(coloredGeo(flagParts), stdMat({ side: T.DoubleSide, roughness: 0.8 }));
      flag.position.set(bx - W / 2 + 4, gy + Hh + 8.6, bz); flag.name = 'schoolFlag'; g.add(flag);
      api.flag = flag;
      scene.add(g);

      // 체육관 (둥근 아치 지붕) — 건물 오른쪽
      const gx = bx + W / 2 + 13, gz = -4, gGy = field.h(gx, gz);
      const gymParts = [];
      gymParts.push({ geo: U.roundedBoxGeometry(16, 6, 12, 0.6, 0.5), matrix: M(0, 3, 0), color: 0xfff0d8 });
      const archRoof = new T.CylinderGeometry(6.4, 6.4, 16.4, 20, 1, false, 0, Math.PI);
      archRoof.rotateZ(Math.PI / 2); archRoof.rotateY(Math.PI / 2);
      gymParts.push({ geo: archRoof, matrix: M(0, 6, 0, 0, 0, 0, 1, 0.55, 1), color: 0x3f8fe0 });
      gymParts.push({ geo: U.roundedBoxGeometry(4.4, 3.6, 0.4, 0.2, 0.2), matrix: M(0, 1.8, 6.0), color: 0x8fd0ff });
      const gym = new T.Mesh(coloredGeo(gymParts), stdMat({ roughness: 0.6 }));
      gym.position.set(gx, gGy, gz); gym.castShadow = true; gym.receiveShadow = true; gym.frustumCulled = false; gym.name = 'gym';
      scene.add(gym);
    })();

    /* ---- 농구골대 2개 · 벤치 · 모래밭 · 꽃坛 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      function hoop(x, z, ry) {
        const gy = field.h(x, z);
        const B = M(x, gy, z, 0, ry, 0);
        parts.push({ geo: new T.CylinderGeometry(0.14, 0.16, 4.2, 8), matrix: B.clone().multiply(M(0, 2.1, 0)), color: 0x9aa6b8 });
        parts.push({ geo: U.roundedBoxGeometry(1.9, 1.25, 0.12, 0.08, 0.05), matrix: B.clone().multiply(M(0.8, 4.2, 0)), color: 0xffffff });
        parts.push({ geo: new T.TorusGeometry(0.42, 0.055, 6, 14), matrix: B.clone().multiply(M(1.72, 3.6, 0, 0, 0, Math.PI / 2)), color: 0xff7a2a });
        parts.push({ geo: new T.CylinderGeometry(0.1, 0.13, 1.6, 6), matrix: B.clone().multiply(M(1.72, 3.65, 0, 0, 0, Math.PI / 2)), color: 0xff7a2a });
      }
      hoop(-46, 12, 0.5); hoop(14, 14, -0.4);
      // 벤치 4개
      [[-58, -8, 0.2], [-10, 18, 1.3], [30, -12, 0.9], [62, 12, -0.6]].forEach(function (bb) {
        const gy = field.h(bb[0], bb[1]);
        const B = M(bb[0], gy, bb[1], 0, bb[2], 0);
        parts.push({ geo: U.roundedBoxGeometry(3.4, 0.24, 0.9, 0.1, 0.08), matrix: B.clone().multiply(M(0, 0.75, 0)), color: 0xffc86a });
        parts.push({ geo: U.roundedBoxGeometry(3.4, 0.9, 0.2, 0.08, 0.06), matrix: B.clone().multiply(M(0, 1.15, -0.42, -0.2, 0, 0)), color: 0xffb347 });
        for (let k = -1; k <= 1; k += 2) parts.push({ geo: new T.CylinderGeometry(0.09, 0.1, 0.9, 6), matrix: B.clone().multiply(M(k * 1.3, 0.35, 0)), color: 0x71809a });
      });
      // 모래밭 (삽 + 양동이) — 건물 앞
      const sx = -4, sz = 10, sy = field.h(sx, sz);
      parts.push({ geo: U.roundedBoxGeometry(9, 0.22, 5, 0.15, 0.1), matrix: M(sx, sy + 0.08, sz, 0, 0.2, 0), color: 0xffe2a8 });
      const B2 = M(sx, sy + 0.2, sz, 0, 0.2, 0);
      parts.push({ geo: new T.CylinderGeometry(0.5, 0.36, 0.8, 10), matrix: B2.clone().multiply(M(2.2, 0.4, 0.6)), color: 0xff6f61 });
      parts.push({ geo: new T.CylinderGeometry(0.28, 0.28, 0.18, 8), matrix: B2.clone().multiply(M(2.2, 0.86, 0.6)), color: 0xffd23f });
      parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 1.3, 6), matrix: B2.clone().multiply(M(-2.0, 0.3, -0.3, 0, 0, 0.9)), color: 0x4fb8ff });
      // 꽃 울타리 (화단 상자 + 꽃)
      for (let i = 0; i < 10; i++) {
        const px = -58 + i * 4.2, pz = 18.5 + Math.sin(i) * 0.4, gy = field.h(px, pz);
        parts.push({ geo: U.roundedBoxGeometry(1.0, 0.55, 2.2, 0.2, 0.1), matrix: M(px, gy + 0.27, pz), color: i % 2 ? 0xffffff : 0xffb8d0 });
        parts.push({ geo: new T.SphereGeometry(0.42, 8, 6), matrix: M(px, gy + 0.82, pz, 0, 0, 0, 1, 0.7, 1), color: 0x4fbf5a });
        parts.push({ geo: new T.SphereGeometry(0.16, 6, 5), matrix: M(px - 0.2, gy + 1.12, pz + 0.3), color: 0xffe066 });
        parts.push({ geo: new T.SphereGeometry(0.16, 6, 5), matrix: M(px + 0.25, gy + 1.1, pz - 0.25), color: 0xff8fbf });
      }
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.6 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'schoolYard';
      scene.add(mesh);
    })();

    /* ---- 가로수 (병합 1드로우 + 인스턴스 1드로우) ---- */
    (function () {
      const parts = [];
      const trunk = new T.CylinderGeometry(0.17, 0.26, 2.8, 6); trunk.translate(0, 1.4, 0);
      parts.push({ geo: trunk, matrix: M(0, 0, 0), color: 0x8a5c36 });
      [[0, 3.8, 0, 1.35], [0.95, 3.3, 0.2, 0.98], [-0.9, 3.35, -0.15, 0.98], [0.15, 4.7, 0.05, 0.92]].forEach(function (bb, i) {
        parts.push({ geo: new T.SphereGeometry(bb[3], 9, 7), matrix: M(bb[0], bb[1], bb[2]), color: i % 2 ? 0x4fb85a : 0x66cc6a });
      });
      const treeGeo = coloredGeo(parts);
      const items = [], rng = U.mulberry32(5454), placed = [];
      function tryTree(x, z) {
        const n = KTRACK.nearest(x, z, 5);
        if (n.dist < HW + 4.2) return;
        for (let k = 0; k < placed.length; k++) if ((placed[k][0] - x) * (placed[k][0] - x) + (placed[k][1] - z) * (placed[k][1] - z) < 30) return;
        placed.push([x, z]);
        const sc = 0.85 + rng() * 0.5;
        items.push({ m: M(x, field.h(x, z) - 0.1, z, 0, rng() * 6.28, 0, sc, sc, sc) });
      }
      // 도로 바깥쪽 가로수
      let tries = 0;
      while (items.length < 44 && tries++ < 800) {
        const s = rng() * L, side = rng() < 0.5 ? -1 : 1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 5.4 + rng() * 5));
        tryTree(p.x, p.z);
      }
      const mesh = U.makeInstanced(treeGeo, stdMat({ roughness: 0.8 }), items, { castShadow: true, receiveShadow: true, frustumCulled: false });
      mesh.name = 'schoolTrees'; scene.add(mesh);
    })();

    /* ---- 출발 아치: 학교 정문 ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.8;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(0.9, Hh, 0.9, 0.14, 0.08), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xfff3df });
        parts.push({ geo: U.roundedBoxGeometry(1.6, 0.5, 1.6, 0.12, 0.08), matrix: Gm.clone().multiply(M(s * PX, 0.25, 0)), color: 0xb0bcc8 });
        [1.4, 4.4].forEach(function (y) { parts.push({ geo: U.roundedBoxGeometry(1.02, 0.22, 1.02, 0.06, 0.04), matrix: Gm.clone().multiply(M(s * PX, y, 0)), color: 0x4f9dff }); });
      }
      // 지붕 아치 (반원 지붕)
      const arch = new T.TorusGeometry(PX + 0.2, 0.42, 8, 22, Math.PI);
      parts.push({ geo: arch, matrix: Gm.clone().multiply(M(0, Hh - 0.2, 0)), color: 0x4f9dff });
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.5, metalness: 0.1 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'schoolGate';
      scene.add(mesh);
      const banTex = TX.banner('우리 학교 운동장 그랑프리', { w: 1280, h: 200, bg1: '#4f9dff', bg2: '#1f5fd0', size: 0.5, check: true, stroke: 'rgba(6,30,80,0.95)', border: 'rgba(240,250,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.16 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.0, 1.1), matrix: Gm.clone().multiply(M(0, Hh + 0.15, 0.46)) },
        { geo: new T.PlaneGeometry(12.0, 1.1), matrix: Gm.clone().multiply(M(0, Hh + 0.15, -0.46, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 운동장 화단·흩날리는 꽃잎 ---- */
    const petals = ENV.buildParticles({
      count: 150, texture: TX.leafShape('petal'), size: 0.24, opacity: 0.9, seed: 5353,
      colors: [0xffd6e8, 0xffffff, 0xfff0a8, 0xc9f2a0, 0xffc0d0],
      hx: 26, hz: 32, y0: 0.5, y1: 10, vy: -0.7, vx: 0.5, vz: -0.25, sway: 0.8, swayF: 1.2, swayY: 0.28, speed: 1, name: 'schoolPetals', renderOrder: 8,
    });
    scene.add(petals.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      petals.update(dt, t, camPos);
      if (api.flag) api.flag.rotation.y = Math.sin(t * 2.4) * 0.28;
    };
    return api;
  };

  /* ============================================================
     14. 동네 마트·주차장 램프 (mart)
     ============================================================ */
  function martSignTex() {
    return tex2(1024, 256, function (g, W, Hh) {
      const gr = g.createLinearGradient(0, 0, 0, Hh);
      gr.addColorStop(0, '#ff5a4e'); gr.addColorStop(1, '#c81f2e');
      g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
      // 노란 줄무늬 테두리
      g.fillStyle = '#ffd23f'; g.fillRect(0, 0, W, 16); g.fillRect(0, Hh - 16, W, 16);
      // 원형 로고 (쇼핑카트 느낌)
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(120, Hh / 2, 78, 0, 6.3); g.fill();
      g.fillStyle = '#ff8a1c'; g.beginPath(); g.arc(120, Hh / 2, 54, 0, 6.3); g.fill();
      g.fillStyle = '#ffffff'; g.font = '400 74px JuaKart, Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('🛒', 120, Hh / 2 + 4);
      g.font = '400 132px JuaKart, Jua, sans-serif';
      g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(80,10,10,0.9)';
      g.strokeText('동네 마트', 600, Hh / 2 + 4);
      g.fillStyle = '#ffffff'; g.fillText('동네 마트', 600, Hh / 2 + 4);
    }, { aniso: 8 });
  }

  THEMES.mart = function (scene, renderer) {
    const api = { id: 'mart', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#283a8e'], [0.18, '#5a5cc0'], [0.34, '#b06fc8'], [0.44, '#ff9e78'],
      [0.49, '#ffd8a0'], [0.52, '#8a6a8e'], [0.66, '#5c4c70'], [1.00, '#3a3454'],
    ], { sun: 'rgba(255,214,150,0.92)', sunY: 0.46 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xd8b8d8, 0.0018);
    scene.add(new T.HemisphereLight(0xffe8d8, 0x5a5278, 0.88));
    scene.add(new T.AmbientLight(0xffffff, 0.14));
    const sun = new T.DirectionalLight(0xffd6a8, 3.2);
    const sunDir = new V3(-70, 46, 50).normalize();
    setupShadow(sun, 1536, 56);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'mart');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 주차장 바닥 지형 (옥상 주차장은 트랙 높이를 따라 자연히 솟은 데크) ---- */
    const field = ENV.makeField(function (x, z) {
      let h = 0.7 + 0.15 * Math.sin(x * 0.035 + 0.6) * Math.cos(z * 0.03 - 0.4);
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dz, dx);
      h += U.smoothstep(120, 205, r) * (8 + 3 * Math.sin(a * 3.0 + 0.9) + 2 * Math.sin(a * 6.0 + 0.3));
      return h;
    }, { farW: 9.0 });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 120, x1: b.maxX + 120, z0: b.minZ - 120, z1: b.maxZ + 120 },
      step: 2.6, uvScale: 11, noiseSeed: 77, blades: 500, roughness: 0.9, envMapIntensity: 0.35,
      colorFn: function (c, x, z, info) {
        // 주차장 아스팔트 (회색) + 노란 주차선 격자
        const t = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 1.7) * Math.cos(z * 0.05 - 0.4);
        cA.setRGB(0.30, 0.32, 0.36); cB.setRGB(0.40, 0.42, 0.47); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 주차선: 6m 격자 무늬
        const gx = Math.abs(((x % 6.0) + 6.0) % 6.0 - 3.0), gz = Math.abs(((z % 6.0) + 6.0) % 6.0 - 3.0);
        const line = (gx < 0.22 || gz < 0.22) ? 1 : 0;
        cC.setRGB(0.95, 0.82, 0.30); c.lerp(cC, line * 0.55);
        // 옥상(높은 곳)은 밝은 회색 데크
        const roof = U.smoothstep(5.0, 8.0, info.h);
        cC.setRGB(0.54, 0.56, 0.62); c.lerp(cC, roof * 0.7);
        // 도로 가장자리 밝은 커브
        const edge = 1 - U.smoothstep(HW + 0.8, HW + 2.8, info.n.dist);
        cC.setRGB(0.62, 0.64, 0.70); c.lerp(cC, edge * 0.6);
      },
    }));
    scene.add(ENV.buildSkirt(0x6a6f7a, 0x4c505a, 2.2));
    scene.add(ENV.buildClouds([
      [cx - 150, 84, cz - 140, 1.3], [cx + 50, 96, cz - 170, 1.45], [cx + 170, 78, cz + 20, 1.2],
      [cx - 180, 88, cz + 90, 1.3], [cx - 30, 92, cz + 160, 1.3],
    ], { color: 0xffe8d8, emissive: 0xffb890, emissiveIntensity: 0.6 }));

    /* ---- 노면: 주차장 아스팔트 + 노란 라인 ---- */
    const road = TX.asphalt({ base: '#4f545e', line: '#ffe066', seed: 55 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: road, roughness: 0.8, metalness: 0.02, envMapIntensity: 0.5 }),
      curbA: new T.MeshStandardMaterial({ color: 0xffc531, roughness: 0.5 }),
      curbB: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
      railMat: new T.MeshStandardMaterial({ color: 0xffc531, roughness: 0.45, metalness: 0.45, envMapIntensity: 0.9 }),
      postMat: new T.MeshStandardMaterial({ color: 0x8a929e, roughness: 0.5, metalness: 0.5 }),
      railOpts: { postStep: 3.4 },
      boardDefs: [
        { text: '동네 마트 그랑프리', bg1: '#ff5a4e', bg2: '#c81f2e' },
        { text: '옥상 주차장', bg1: '#4fb8ff', bg2: '#1a63c8' },
        { text: '카트 슬라럼', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '쇼핑 코너', bg1: '#59d97c', bg2: '#1e9d55' },
        { text: '지하 1층', bg1: '#9b7bff', bg2: '#4a24c8' },
        { text: '오늘의 특가', bg1: '#ff8fc4', bg2: '#c83a8a' },
        { text: '주차장 램프', bg1: '#3fd0c8', bg2: '#0f8a9a' },
        { text: '장보러 가자', bg1: '#ff9a3c', bg2: '#d86a1c' },
      ],
    });

    /* ---- 마트 건물 (트랙 북서쪽 바깥: 간판 + 아치 입구 + 리본) ---- */
    (function () {
      const fr = KTRACK.getFrame(L * 0.90);
      const p = fr.p.clone().addScaledVector(fr.r, -(HW + 19));
      const gy = field.h(p.x, p.z);
      // 정면이 트랙을 향하도록: 트랙 중심 방향
      const ry = Math.atan2(p.x - fr.p.x, p.z - fr.p.z) + Math.PI;
      const B = M(p.x, gy, p.z, 0, ry, 0);
      const parts = [];
      parts.push({ geo: U.roundedBoxGeometry(46, 13, 20, 1.0, 0.6), matrix: B.clone().multiply(M(0, 6.5, 0)), color: 0xfff0dc });
      parts.push({ geo: U.roundedBoxGeometry(48, 1.6, 22, 0.6, 0.5), matrix: B.clone().multiply(M(0, 13.4, 0)), color: 0xd83a2e });
      // 앞면 유리 쇼윈도
      parts.push({ geo: U.roundedBoxGeometry(30, 7, 0.4, 0.2, 0.15), matrix: B.clone().multiply(M(-5, 4.2, 10.0)), color: 0x9fd8ff });
      parts.push({ geo: U.roundedBoxGeometry(6, 0.5, 0.6, 0.2, 0.15), matrix: B.clone().multiply(M(-5, 7.9, 10.2)), color: 0xffd23f });
      // 입구 캐노피 + 기둥
      parts.push({ geo: U.roundedBoxGeometry(13, 0.9, 5.5, 0.3, 0.25), matrix: B.clone().multiply(M(-5, 5.4, 12.4)), color: 0xff5a4e });
      for (let k = -1; k <= 1; k += 2) parts.push({ geo: new T.CylinderGeometry(0.26, 0.26, 4.8, 8), matrix: B.clone().multiply(M(-5 + k * 5.6, 2.5, 14.6)), color: 0xfff3df });
      // 쇼핑카트 3대 (건물 옆 주차 구역)
      function cart(x, z, rot) {
        const C = B.clone().multiply(M(x, 0, z, 0, rot, 0));
        parts.push({ geo: U.roundedBoxGeometry(1.6, 0.9, 2.4, 0.2, 0.12), matrix: C.clone().multiply(M(0, 1.1, 0)), color: 0xc8d4e4 });
        parts.push({ geo: new T.CylinderGeometry(0.06, 0.06, 2.0, 6), matrix: C.clone().multiply(M(0, 0.75, -0.55)), color: 0x5a8fd8 });
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 1.7, 6), matrix: C.clone().multiply(M(0, 1.85, -1.3, 1.2, 0, 0)), color: 0x5a8fd8 });
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 1.7, 6), matrix: C.clone().multiply(M(0, 1.85, -1.3, 1.2, 0, 0)), color: 0xff5a4e });
        for (let k = -1; k <= 1; k += 2) for (let j = -1; j <= 1; j += 2) {
          parts.push({ geo: new T.CylinderGeometry(0.22, 0.22, 0.12, 10), matrix: C.clone().multiply(M(k * 0.66, 0.22, j * 0.85, 0, 0, Math.PI / 2)), color: 0x2c3038 });
        }
      }
      cart(17, 8.5, 0.3); cart(20, 8.0, -0.2); cart(23, 8.6, 0.1);
      // 가격 표지판 (노란 별 모양 원형 사인) 기둥
      [[-12, 12.6], [6, 12.6]].forEach(function (sp) {
        parts.push({ geo: new T.CylinderGeometry(0.12, 0.14, 4.4, 6), matrix: B.clone().multiply(M(sp[0], 2.2, sp[1])), color: 0x8a929e });
        parts.push({ geo: new T.CylinderGeometry(0.9, 0.9, 0.14, 18), matrix: B.clone().multiply(M(sp[0], 4.7, sp[1], Math.PI / 2, 0, 0)), color: 0xffd23f });
        parts.push({ geo: new T.CylinderGeometry(0.66, 0.66, 0.16, 18), matrix: B.clone().multiply(M(sp[0], 4.7, sp[1], Math.PI / 2, 0, 0)), color: 0xff5a4e });
      });
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.55, metalness: 0.08 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'martBuilding';
      scene.add(mesh);
      // 간판 텍스처 평면
      const sTex = martSignTex();
      const sMat = new T.MeshStandardMaterial({ map: sTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.35 });
      const sign = new T.Mesh(new T.PlaneGeometry(24, 6), sMat);
      sign.position.copy(new V3(0, 9.4, 10.5).applyMatrix4(B));
      sign.quaternion.setFromRotationMatrix(new T.Matrix4().extractRotation(B));
      sign.rotateY(0);
      scene.add(sign);
    })();

    /* ---- 가로등 (병합 1드로우 + 발광 구) ---- */
    (function () {
      const parts = [];
      const glowParts = [];
      for (let i = 0; i < 12; i++) {
        const s = (i + 0.5) / 12 * L;
        const side = i % 2 ? 1 : -1;
        const fr = KTRACK.getFrame(s);
        const hwS = fr.hw || HW;
        const p = fr.p.clone().addScaledVector(fr.r, side * (hwS + 2.6));
        const gy = field.h(p.x, p.z);
        const base = new T.Matrix4().compose(new V3(p.x, gy, p.z), new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(fr.t, fr.u, fr.r)), new V3(1, 1, 1));
        parts.push({ geo: new T.CylinderGeometry(0.11, 0.15, 5.4, 6), matrix: base.clone().multiply(M(0, 2.7, 0)), color: 0x5a6470 });
        parts.push({ geo: new T.CylinderGeometry(0.07, 0.07, 1.6, 6), matrix: base.clone().multiply(M(0, 5.35, -side * 0.8, 0, 0, Math.PI / 2)), color: 0x5a6470 });
        parts.push({ geo: U.roundedBoxGeometry(0.9, 0.22, 0.46, 0.1, 0.06), matrix: base.clone().multiply(M(0, 5.3, -side * 1.55)), color: 0x2a2e36 });
        glowParts.push({ geo: new T.SphereGeometry(0.24, 10, 8), matrix: base.clone().multiply(M(0, 5.16, -side * 1.55, 0, 0, 0, 1.6, 0.5, 0.9)), color: 0xfff2b8 });
      }
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.5, metalness: 0.35 }));
      mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
      const glow = new T.Mesh(coloredGeo(glowParts), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
      glow.frustumCulled = false; glow.name = 'martLamps'; scene.add(glow);
    })();

    /* ---- 주차된 미니카들 + 카트 슬라럼 콘 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const cols = [0xff5a5f, 0x4f9dff, 0xffd23f, 0x59d97c, 0x9b7bff, 0xff8fc4];
      const rng = U.mulberry32(2828);
      let placed = 0, tries = 0;
      while (placed < 12 && tries++ < 200) {
        const s = rng() * L;
        const fr = KTRACK.getFrame(s);
        const side = rng() < 0.5 ? -1 : 1;
        const dist = rng() < 0.55 ? 0 : (HW + 6 + rng() * 10);
        const lat = side * (HW + 6.5 + rng() * 12);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 5.0) continue;
        const gy = field.h(p.x, p.z);
        const ry = Math.atan2(fr.t.x, fr.t.z) + (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.2;
        const B = M(p.x, gy, p.z, 0, ry, 0);
        const col = cols[placed % cols.length];
        parts.push({ geo: U.roundedBoxGeometry(1.9, 0.75, 4.0, 0.35, 0.25), matrix: B.clone().multiply(M(0, 0.72, 0)), color: col });
        parts.push({ geo: U.roundedBoxGeometry(1.65, 0.62, 2.0, 0.3, 0.22), matrix: B.clone().multiply(M(0, 1.32, -0.15)), color: 0xbfe6ff });
        parts.push({ geo: U.roundedBoxGeometry(1.7, 0.12, 2.1, 0.1, 0.1), matrix: B.clone().multiply(M(0, 1.64, -0.15)), color: col });
        for (let k = -1; k <= 1; k += 2) for (let j = -1; j <= 1; j += 2) {
          parts.push({ geo: new T.CylinderGeometry(0.34, 0.34, 0.24, 12), matrix: B.clone().multiply(M(k * 0.88, 0.34, j * 1.25, 0, 0, Math.PI / 2)), color: 0x24262c });
        }
        placed++;
      }
      // 슬라럼 콘 18개: 도로 양옆 지그재그
      for (let i = 0; i < 18; i++) {
        const s = L * (0.44 + i * 0.012);
        const side = i % 2 ? 1 : -1;
        const fr = KTRACK.getFrame(s);
        const p = fr.p.clone().addScaledVector(fr.r, side * (HW + 1.9));
        parts.push({ geo: new T.ConeGeometry(0.36, 0.95, 10), matrix: M(p.x, p.y + 0.5, p.z), color: 0xff6a1c });
        parts.push({ geo: new T.CylinderGeometry(0.24, 0.3, 0.22, 10), matrix: M(p.x, p.y + 0.52, p.z), color: 0xffffff });
      }
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.5, metalness: 0.1 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'martProps';
      scene.add(mesh);
    })();

    /* ---- 출발 아치: 마트 입구 아치 ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.8;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(0.9, Hh, 0.9, 0.14, 0.08), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xfff3df });
        [1.4, 4.2].forEach(function (y) { parts.push({ geo: U.roundedBoxGeometry(1.04, 0.26, 1.04, 0.06, 0.04), matrix: Gm.clone().multiply(M(s * PX, y, 0)), color: 0xff5a4e }); });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.62, 0.9, 0.2, 0.1), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0)), color: 0xffd23f });
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.5, metalness: 0.1 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
      const banTex = TX.banner('동네 마트 주차장 그랑프리', { w: 1280, h: 200, bg1: '#ff5a4e', bg2: '#c81f2e', size: 0.5, check: true, stroke: 'rgba(80,10,10,0.95)', border: 'rgba(255,246,220,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.18 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0.46)) },
        { geo: new T.PlaneGeometry(12.4, 1.18), matrix: Gm.clone().multiply(M(0, Hh + 0.1, -0.46, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 저녁 하늘 반짝이 (전단지·별가루) ---- */
    const dust = ENV.buildParticles({
      count: 140, texture: TX.leafShape('petal'), size: 0.22, opacity: 0.85, seed: 7474,
      colors: [0xfff0b8, 0xffd0e0, 0xbfe8ff, 0xffffff],
      hx: 26, hz: 32, y0: 1.0, y1: 12, vy: -0.5, vx: 0.4, vz: -0.2, sway: 0.7, swayF: 1.1, swayY: 0.24, speed: 1, name: 'martDust', renderOrder: 8,
    });
    scene.add(dust.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      dust.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     15. 대왕 놀이터·모래성 (playground)
     ============================================================ */
  THEMES.playground = function (scene, renderer) {
    const api = { id: 'playground', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#2f8cf0'], [0.18, '#55a6f8'], [0.36, '#94d0ff'], [0.45, '#ccecff'],
      [0.50, '#f4fbff'], [0.53, '#ffe9b8'], [0.68, '#ffd898'], [1.00, '#f0c890'],
    ], { sun: 'rgba(255,250,210,0.95)', sunY: 0.40 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xdff0ff, 0.0014);
    scene.add(new T.HemisphereLight(0xfff6e6, 0xc8a878, 1.0));
    scene.add(new T.AmbientLight(0xffffff, 0.12));
    const sun = new T.DirectionalLight(0xfff2d0, 4.0);
    const sunDir = new V3(-48, 90, 58).normalize();
    setupShadow(sun, 1536, 56);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'playground');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 모래 놀이터 지형 (모래 + 알록달록 고무매트 가장자리 + 잔디) ---- */
    const field = ENV.makeField(function (x, z) {
      const ripple = 0.35 * Math.sin(x * 0.11 + Math.sin(z * 0.08) * 1.6) + 0.22 * Math.sin((x + z) * 0.13 + 0.8);
      let h = 0.9 + ripple * 0.6;
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dz, dx);
      h += U.smoothstep(125, 210, r) * (10 + 4 * Math.sin(a * 3.0 + 0.7) + 2 * Math.sin(a * 7.0 + 0.2));
      // 모래성 언덕 (트랙 안쪽 가운데)
      h += 2.4 * U.smoothstep(34, 8, Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    const MAT_COLS = [[0xffd9a8, 0xffe9c8], [0xffc0c8, 0xffd8dc], [0xbfe8ff, 0xd8f2ff], [0xfff0a8, 0xfff8cc]];
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 125, x1: b.maxX + 125, z0: b.minZ - 125, z1: b.maxZ + 125 },
      step: 2.6, uvScale: 12, noiseSeed: 67, blades: 1300, roughness: 0.95, envMapIntensity: 0.22,
      colorFn: function (c, x, z, info) {
        const t = 0.5 + 0.5 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2.0) * Math.cos(z * 0.06 - 0.4);
        cA.setRGB(0.93, 0.82, 0.62); cB.setRGB(0.98, 0.90, 0.74); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 도로 주변: 알록달록 고무 매트 타일
        const mat = 1 - U.smoothstep(HW + 3.0, HW + 8.5, info.n.dist);
        if (mat > 0.01) {
          const ix = Math.floor((x + 300) / 3.2), iz = Math.floor((z + 300) / 3.2);
          const mc = MAT_COLS[(ix * 7 + iz * 3 + ((ix ^ iz) & 1)) % MAT_COLS.length];
          cC.setHex(mc[(ix + iz) % 2]); c.lerp(cC, mat * 0.92);
        }
        // 멀리 잔디
        const far = U.smoothstep(HW + 10, HW + 22, info.n.dist) * (0.35 + 0.5 * U.smoothstep(4, 14, info.n.dist));
        cC.setRGB(0.44, 0.72, 0.34); c.lerp(cC, far * 0.75);
        const hill = U.smoothstep(7, 20, info.h); cC.setRGB(0.40, 0.62, 0.40); c.lerp(cC, hill * 0.55);
      },
    }));
    scene.add(ENV.buildSkirt(0xf0d8a8, 0xd0b080, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 150, 82, cz - 120, 1.45], [cx + 60, 96, cz - 160, 1.6], [cx + 190, 78, cz + 10, 1.3],
      [cx - 190, 88, cz + 70, 1.35], [cx - 20, 94, cz + 150, 1.4], [cx + 160, 90, cz + 120, 1.3],
    ], { color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 0.7 }));

    /* ---- 노면: 노란 모래 놀이터 길 + 하늘색 라인 ---- */
    const road = TX.asphalt({ base: '#e0a850', line: '#fff8e8', seed: 71, sand: 0.4 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: road, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff6f8a, roughness: 0.5 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.5 }),
      railMat: new T.MeshStandardMaterial({ color: 0xff8fb0, roughness: 0.45, metalness: 0.15 }),
      postMat: new T.MeshStandardMaterial({ color: 0x4fc3e0, roughness: 0.5, metalness: 0.2 }),
      railOpts: { postStep: 3.2 },
      boardDefs: [
        { text: '대왕 놀이터 그랑프리', bg1: '#ff8fc4', bg2: '#c83a8a' },
        { text: '모래성 세 탑', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '미끄럼틀 부스트', bg1: '#4fb8ff', bg2: '#1a63c8' },
        { text: '시소 타임', bg1: '#59d97c', bg2: '#1e9d55' },
        { text: '터널 통과', bg1: '#9b7bff', bg2: '#4a24c8' },
        { text: '모래놀이', bg1: '#ffb347', bg2: '#e08600' },
        { text: '그네 높이', bg1: '#3fd0c8', bg2: '#0f8a9a' },
        { text: '놀이시간', bg1: '#ff6f61', bg2: '#c8322a' },
      ],
    });

    /* ---- 가운데 대왕 모래성 + 미끄럼틀 + 시소 + 터널 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const gy = field.h(cx, cz) - 0.1;
      const base = M(cx, gy, cz, 0, 0, 0);
      const sandC = 0xf2d090, sandD = 0xd8ae66;
      // 성벽 3층 + 탑 5개
      [[11.5, 5.5, 0.5], [8.2, 4.4, 4.6], [5.0, 3.6, 8.2]].forEach(function (lv, i) {
        parts.push({ geo: new T.CylinderGeometry(lv[0], lv[0] * 1.08, lv[1], 20), matrix: base.clone().multiply(M(0, lv[2], 0)), color: i % 2 ? sandC : sandD });
      });
      const towers = [[0, 9.2, 0, 2.1], [-7.5, 6.5, 2, 1.5], [7.5, 6.5, -1, 1.6], [-3.5, 7.6, -5, 1.4], [4.2, 7.4, 5, 1.4]];
      towers.forEach(function (tw, i) {
        const hgt = tw[1];
        parts.push({ geo: new T.CylinderGeometry(1.25, 1.6, hgt, 14), matrix: base.clone().multiply(M(tw[0], hgt / 2, tw[2] + (tw[3] - 1.5) * 2.5)), color: i % 2 ? sandC : sandD });
        parts.push({ geo: new T.ConeGeometry(1.7, 2.2, 14), matrix: base.clone().multiply(M(tw[0], hgt + 1.0, tw[2] + (tw[3] - 1.5) * 2.5)), color: 0xff8fc4 });
        parts.push({ geo: new T.CylinderGeometry(0.06, 0.06, 1.6, 6), matrix: base.clone().multiply(M(tw[0], hgt + 2.7, tw[2] + (tw[3] - 1.5) * 2.5)), color: 0xffffff });
        parts.push({ geo: new T.PlaneGeometry(1.1, 0.62), matrix: base.clone().multiply(M(tw[0] + 0.6, hgt + 3.1, tw[2] + (tw[3] - 1.5) * 2.5, 0, Math.PI / 2, 0)), color: [0xffd23f, 0x4fb8ff, 0x59d97c][i % 3] });
      });
      // 성문 (아치)
      parts.push({ geo: U.roundedBoxGeometry(2.6, 3.4, 0.7, 0.9, 0.3), matrix: base.clone().multiply(M(0, 1.7, 6.0, -0.06, 0, 0)), color: 0x8a5a2a });
      parts.push({ geo: new T.CylinderGeometry(1.3, 1.3, 0.8, 16), matrix: base.clone().multiply(M(0, 3.4, 5.95, Math.PI / 2, 0, 0)), color: 0x8a5a2a });
      // 작은 깃발 줄 (성 주위 삼각 깃발)
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, r = 11.9;
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.06, 1.9, 5), matrix: base.clone().multiply(M(Math.cos(a) * r, 2.6, Math.sin(a) * r)), color: 0xffffff });
        parts.push({ geo: new T.ConeGeometry(0.34, 0.72, 3), matrix: base.clone().multiply(M(Math.cos(a) * r, 3.3, Math.sin(a) * r, 0, -a, Math.PI / 2)), color: [0xff8fc4, 0xffd23f, 0x4fb8ff, 0x59d97c][i % 4] });
      }
      // 미끄럼틀 (성 오른쪽 옆: 계단 + 지붕 + 긴 미끄럼판)
      const S = base.clone().multiply(M(14.5, 0, 8, 0, -0.5, 0));
      parts.push({ geo: U.roundedBoxGeometry(2.6, 4.6, 2.6, 0.3, 0.2), matrix: S.clone().multiply(M(0, 2.3, 0)), color: 0x4fb8ff });
      parts.push({ geo: new T.ConeGeometry(2.4, 1.9, 4), matrix: S.clone().multiply(M(0, 5.5, 0, 0, Math.PI / 4, 0)), color: 0xff6f8a });
      // 미끄럼판 (내리막!)
      parts.push({ geo: U.roundedBoxGeometry(1.3, 0.22, 10.5, 0.1, 0.08), matrix: S.clone().multiply(M(4.6, 1.15, 0, 0.0, 0, -0.64)), color: 0xffd23f });
      parts.push({ geo: U.roundedBoxGeometry(0.18, 0.5, 10.5, 0.08, 0.06), matrix: S.clone().multiply(M(4.6, 0.78, 0.62, 0, 0, -0.64)), color: 0xff8fc4 });
      parts.push({ geo: U.roundedBoxGeometry(0.18, 0.5, 10.5, 0.08, 0.06), matrix: S.clone().multiply(M(4.6, 0.78, -0.62, 0, 0, -0.64)), color: 0xff8fc4 });
      // 계단
      for (let i = 0; i < 7; i++) parts.push({ geo: U.roundedBoxGeometry(1.5, 0.22, 0.42, 0.06, 0.05), matrix: S.clone().multiply(M(-1.2 - i * 0.12, 0.4 + i * 0.62, -1.75 - i * 0.14)), color: 0xffe2a8 });
      // 시소 (왼쪽 옆)
      const W = base.clone().multiply(M(-15.5, 0, -6.5, 0, 0.7, 0));
      parts.push({ geo: new T.ConeGeometry(1.1, 1.9, 8), matrix: W.clone().multiply(M(0, 0.95, 0)), color: 0xff8a4a });
      parts.push({ geo: U.roundedBoxGeometry(9.0, 0.28, 1.0, 0.1, 0.08), matrix: W.clone().multiply(M(0, 1.95, 0, 0, 0, 0.16)), color: 0x7ae08a });
      for (let k = -1; k <= 1; k += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.07, 0.07, 1.2, 6), matrix: W.clone().multiply(M(k * 3.8, 2.6 - k * 0.6, 0, 0, 0, 0.16)), color: 0xffd23f });
        parts.push({ geo: new T.CylinderGeometry(0.07, 0.07, 2.4, 6), matrix: W.clone().multiply(M(k * 3.5, 2.45 - k * 0.56, 0, Math.PI / 2, 0, 0)), color: 0xffd23f });
      }
      // 터널 (왼쪽 옆: 반원 통 두 개)
      for (let k = 0; k < 2; k++) {
        const Tn = base.clone().multiply(M(-17 + k * 5.6, 0, 13, 0, 0.25 + k * 0.3, 0));
        const tube = new T.CylinderGeometry(1.9, 1.9, 4.4, 16, 1, true, 0, Math.PI);
        tube.rotateZ(Math.PI / 2); tube.rotateY(Math.PI / 2);
        parts.push({ geo: tube, matrix: Tn.clone().multiply(M(0, 0.05, 0)), color: k ? 0x9b7bff : 0x4fb8ff });
        for (let e = -1; e <= 1; e += 2) parts.push({ geo: new T.TorusGeometry(1.9, 0.16, 6, 14, Math.PI), matrix: Tn.clone().multiply(M(e * 2.2, 0.05, 0, 0, Math.PI / 2, 0)), color: 0xffd23f });
      }
      // 그네 (오른쪽 바깥)
      const Sw = base.clone().multiply(M(21, 0, -10, 0, 0.9, 0));
      for (let k = -1; k <= 1; k += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.13, 0.15, 4.4, 6), matrix: Sw.clone().multiply(M(k * 1.6, 2.1, 0, 0, 0, k * 0.2)), color: 0x6a72e0 });
      }
      parts.push({ geo: new T.CylinderGeometry(0.13, 0.13, 4.0, 6), matrix: Sw.clone().multiply(M(0, 4.3, 0, 0, 0, Math.PI / 2)), color: 0x6a72e0 });
      for (let k = -1; k <= 1; k += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, 2.2, 5), matrix: Sw.clone().multiply(M(k * 0.7, 3.15, 0)), color: 0xe8ecf4 });
        parts.push({ geo: U.roundedBoxGeometry(0.85, 0.16, 0.5, 0.08, 0.05), matrix: Sw.clone().multiply(M(k * 0.7, 2.0, 0)), color: 0xffd23f });
      }
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.72 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'sandCastle';
      scene.add(mesh);
    })();

    /* ---- 풍선·공 (인스턴스 1드로우) ---- */
    (function () {
      const items = [];
      const cols = [0xff6f8a, 0xffd23f, 0x4fb8ff, 0x59d97c, 0x9b7bff, 0xff9a3c, 0xffffff];
      const rng = U.mulberry32(6767);
      for (let i = 0; i < 46; i++) {
        const s = rng() * L;
        const fr = KTRACK.getFrame(s);
        const side = rng() < 0.5 ? -1 : 1;
        const lat = side * (HW + 3.0 + rng() * 9);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 2.2) continue;
        const sc = 0.35 + rng() * 0.5;
        const gy = field.h(p.x, p.z);
        items.push({ m: M(p.x, gy + 0.5 + sc, p.z, 0, 0, 0, sc, sc * 1.12, sc), color: cols[items.length % cols.length] });
        items.push({ m: M(p.x, gy + 0.12, p.z, 0, 0, 0, 0.28, 0.28, 0.28), color: cols[(items.length + 2) % cols.length] });
      }
      const mesh = U.makeInstanced(new T.SphereGeometry(1, 10, 8), stdMat({ roughness: 0.35, metalness: 0.05 }), items, { castShadow: true, receiveShadow: false, frustumCulled: false });
      mesh.name = 'playBalls'; scene.add(mesh);
    })();

    /* ---- 출발 아치: 무지개 놀이터 아치 ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.8;
      const parts = [];
      const rb = [0xff5a5f, 0xff9a3c, 0xffd23f, 0x59d97c, 0x4fb8ff, 0x9b7bff];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(0.9, Hh, 0.9, 0.14, 0.08), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xfff6e8 });
        [1.4, 4.2].forEach(function (y) { parts.push({ geo: U.roundedBoxGeometry(1.04, 0.26, 1.04, 0.06, 0.04), matrix: Gm.clone().multiply(M(s * PX, y, 0)), color: 0xff8fc4 }); });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.6, 0.9, 0.2, 0.1), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0)), color: 0xffd23f });
      // 무지개 반원 3겹
      rb.slice(0, 4).forEach(function (col, i) {
        const arch = new T.TorusGeometry(PX - 0.3 - i * 0.36, 0.2, 6, 22, Math.PI);
        parts.push({ geo: arch, matrix: Gm.clone().multiply(M(0, Hh + 0.3, 0)), color: col });
      });
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.5, metalness: 0.08 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
      const banTex = TX.banner('대왕 놀이터 모래성 그랑프리', { w: 1280, h: 200, bg1: '#ff8fc4', bg2: '#c83a8a', size: 0.5, check: true, stroke: 'rgba(84,8,52,0.95)', border: 'rgba(255,246,220,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.16 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.2, 1.12), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0.46)) },
        { geo: new T.PlaneGeometry(12.2, 1.12), matrix: Gm.clone().multiply(M(0, Hh + 0.1, -0.46, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    const confetti = ENV.buildParticles({
      count: 170, texture: TX.leafShape('petal'), size: 0.26, opacity: 0.92, seed: 8181,
      colors: [0xff8fc4, 0xffd23f, 0x4fb8ff, 0x59d97c, 0x9b7bff, 0xff9a3c, 0xffffff],
      hx: 26, hz: 32, y0: 0.6, y1: 11, vy: -0.75, vx: 0.5, vz: -0.3, sway: 0.9, swayF: 1.25, swayY: 0.3, speed: 1, name: 'playConfetti', renderOrder: 8,
    });
    scene.add(confetti.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      confetti.update(dt, t, camPos);
    };
    return api;
  };

  /* ============================================================
     16. 워터파크 슬라이드 (waterpark)
     ============================================================ */
  THEMES.waterpark = function (scene, renderer) {
    const api = { id: 'waterpark', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#0f4ec4'], [0.16, '#2376e2'], [0.34, '#4fa6f2'], [0.44, '#93d2fa'],
      [0.50, '#d6f2ff'], [0.53, '#38b8e0'], [0.66, '#1594c4'], [1.00, '#0a7fae'],
    ], { sun: 'rgba(255,255,240,0.95)', sunY: 0.38 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0x9fdcf6, 0.0011);
    scene.add(new T.HemisphereLight(0xdcf6ff, 0x2f9fbc, 0.92));
    scene.add(new T.AmbientLight(0xffffff, 0.10));
    const sun = new T.DirectionalLight(0xfff8e0, 3.7);
    const sunDir = new V3(-46, 94, -40).normalize();
    setupShadow(sun, 1536, 56);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'waterpark');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 풀장 바닥(얕은 수심) + 풀 데크 ---- */
    const field = ENV.makeField(function (x, z) {
      let h = 0.35 + 0.12 * Math.sin(x * 0.03 + 0.5) * Math.cos(z * 0.03);
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dz, dx);
      h += U.smoothstep(130, 215, r) * (9 + 4 * Math.sin(a * 3.0 + 0.5) + 2 * Math.sin(a * 7.0 + 1.4));
      return h;
    }, { farW: 10.0 });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 130, x1: b.maxX + 130, z0: b.minZ - 130, z1: b.maxZ + 130 },
      step: 2.7, uvScale: 12, noiseSeed: 89, blades: 0, roughness: 0.9, envMapIntensity: 0.3,
      colorFn: function (c, x, z, info) {
        // 풀 바닥: 물빛 청록 + 물결 타일
        const t = 0.5 + 0.5 * Math.sin(x * 0.09 + Math.sin(z * 0.07) * 1.8) * Math.cos(z * 0.08 - 0.3);
        cA.setRGB(0.08, 0.46, 0.66); cB.setRGB(0.17, 0.60, 0.78); c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        // 도로 옆 = 흰 풀 데크 (타일 선)
        const deck = 1 - U.smoothstep(HW + 1.6, HW + 5.2, info.n.dist);
        if (deck > 0.01) {
          const gx = Math.abs(((x % 2.4) + 2.4) % 2.4 - 1.2), gz = Math.abs(((z % 2.4) + 2.4) % 2.4 - 1.2);
          const line = (gx < 0.14 || gz < 0.14) ? 1 : 0;
          cC.setRGB(0.95, 0.92, 0.84); c.lerp(cC, deck * 0.9);
          cC.setRGB(0.72, 0.84, 0.9); c.lerp(cC, deck * line * 0.5);
        }
        const far = U.smoothstep(7, 20, info.h); cC.setRGB(0.36, 0.62, 0.56); c.lerp(cC, far * 0.6);
      },
    }));
    scene.add(ENV.buildSkirt(0xe8f2f8, 0xb8d8e8, 2.4));

    /* ---- 풀 물 수면 (반투명 + 잔물결) ---- */
    const waterTex = TX.water();
    waterTex.repeat.set(54, 54);
    const waterMat = new T.MeshStandardMaterial({ map: waterTex, color: 0x3fc2ea, roughness: 0.18, metalness: 0.12, envMapIntensity: 0.7, transparent: true, opacity: 0.82 });
    const water = new T.Mesh(new T.PlaneGeometry(1800, 1800, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, 1.62, cz);
    water.name = 'poolWater';
    scene.add(water);
    // 수면 반짝임
    (function () {
      const N = 520, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      const r = U.mulberry32(4545);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = cx + (r() * 2 - 1) * 130; pos[i * 3 + 1] = 1.72; pos[i * 3 + 2] = cz + (r() * 2 - 1) * 130;
        const k = 0.4 + r() * 0.6; col[i * 3] = k * 0.8; col[i * 3 + 1] = k; col[i * 3 + 2] = k;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.PointsMaterial({ map: U.glowTexture([220, 250, 255], null, 2.2), size: 1.4, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; pts.name = 'poolSparkle';
      scene.add(pts);
    })();
    scene.add(ENV.buildClouds([
      [cx - 150, 90, cz - 140, 1.4], [cx + 60, 102, cz - 170, 1.55], [cx + 190, 84, cz + 20, 1.25],
      [cx - 190, 92, cz + 80, 1.35], [cx - 20, 98, cz + 160, 1.4],
    ], { color: 0xffffff, emissive: 0xe8fbff, emissiveIntensity: 0.72 }));

    /* ---- 노면: 파란 반투명 워터슬라이드 튜브 ---- */
    const slideTex = TX.asphalt({ base: '#2f96e0', line: '#e8fbff', seed: 93 });
    const slideMat = new T.MeshPhysicalMaterial({ map: slideTex, roughness: 0.16, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.1, transparent: true, opacity: 0.94 });
    addTrack(scene, {
      roadMat: slideMat,
      curbA: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }),
      curbB: new T.MeshStandardMaterial({ color: 0x35c8f0, roughness: 0.35 }),
      railMat: new T.MeshStandardMaterial({ color: 0x9fe8ff, roughness: 0.2, metalness: 0.55, envMapIntensity: 1.3 }),
      postMat: new T.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.35, metalness: 0.4 }),
      railOpts: { postStep: 3.2 },
      boardDefs: [
        { text: '워터파크 슬라이드', bg1: '#2fb7ff', bg2: '#1568d8' },
        { text: '물보라 질주', bg1: '#3fd0e8', bg2: '#0f7aa8' },
        { text: '파도풀 S커브', bg1: '#59d97c', bg2: '#1e9d55' },
        { text: '급강하 점프대', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '튜브 슬라이드', bg1: '#7a6bff', bg2: '#3a24b8' },
        { text: '선탠 데크', bg1: '#ff9a3c', bg2: '#d86a1c' },
        { text: '물총 대전', bg1: '#ff8fc4', bg2: '#c83a8a' },
        { text: '여름 워터파크', bg1: '#4fc3ff', bg2: '#1a63c8' },
      ],
    });

    /* ---- 하늘 높은 슬라이드 타워 + 파라솔 + 선베드 + 링 튜브 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      // 가장 높은 곳(트랙 s≈0.68L 부근: y≈13.9) 옆에 슬라이드 타워
      const frH = KTRACK.getFrame(L * 0.69);
      const tp = frH.p.clone().addScaledVector(frH.r, -(HW + 10));
      const tgy = field.h(tp.x, tp.z);
      const B = M(tp.x, tgy, tp.z, 0, 0.3, 0);
      // 기둥 4개 + 계단 타워
      for (let k = -1; k <= 1; k += 2) for (let j = -1; j <= 1; j += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.5, 0.6, 15.5, 10), matrix: B.clone().multiply(M(k * 3.2, 7.75, j * 3.2)), color: 0xffffff });
      }
      parts.push({ geo: U.roundedBoxGeometry(8.2, 1.0, 8.2, 0.4, 0.3), matrix: B.clone().multiply(M(0, 15.2, 0)), color: 0x35c8f0 });
      parts.push({ geo: new T.ConeGeometry(6.4, 3.2, 4), matrix: B.clone().multiply(M(0, 17.4, 0, 0, Math.PI / 4, 0)), color: 0xff5a8a });
      // 꼬불꼬불 슬라이드 튜브 (타워 옆으로 나선)
      for (let i = 0; i < 3; i++) {
        const tube = new T.TorusGeometry(4.6 - i * 0.5, 0.85, 8, 20, Math.PI * 1.25);
        parts.push({ geo: tube, matrix: B.clone().multiply(M(6.5 + i * 1.4, 12.4 - i * 3.4, 0, Math.PI / 2, 0, i * 1.3)), color: [0xffd23f, 0xff8fc4, 0x7fe6c8][i] });
      }
      // 거대 물 양동이 (위에서 쏟아짐)
      parts.push({ geo: new T.CylinderGeometry(2.3, 1.6, 2.6, 14), matrix: B.clone().multiply(M(-9, 9.0, 4, 0.5, 0, 0.4)), color: 0xff9a3c });
      parts.push({ geo: new T.CylinderGeometry(0.35, 0.35, 7.5, 8), matrix: B.clone().multiply(M(-10.4, 4.6, 5.2)), color: 0xffffff });
      // 파라솔 + 선베드 5세트 (도로 바깥 데크)
      const prng = U.mulberry32(9393);
      const pcols = [0xff5a8a, 0xffd23f, 0x35c8f0, 0x59d97c, 0x9b7bff];
      let nset = 0, tries = 0;
      while (nset < 7 && tries++ < 120) {
        const s = prng() * L;
        const fr = KTRACK.getFrame(s);
        const side = prng() < 0.5 ? -1 : 1;
        const lat = side * (HW + 6.5 + prng() * 8);
        const p = fr.p.clone().addScaledVector(fr.r, lat);
        if (KTRACK.nearest(p.x, p.z, 5).dist < HW + 5.0) continue;
        const gy = field.h(p.x, p.z);
        if (gy < 1.9) continue;   // 물속에는 안 놓음 (데크 위)
        const Bs = M(p.x, gy, p.z, 0, prng() * 6.28, 0);
        const col = pcols[nset % pcols.length];
        parts.push({ geo: new T.CylinderGeometry(0.1, 0.1, 3.4, 6), matrix: Bs.clone().multiply(M(0, 1.7, 0)), color: 0xffffff });
        parts.push({ geo: new T.ConeGeometry(2.6, 1.1, 12), matrix: Bs.clone().multiply(M(0, 3.6, 0)), color: col });
        parts.push({ geo: U.roundedBoxGeometry(1.1, 0.18, 2.3, 0.08, 0.06), matrix: Bs.clone().multiply(M(2.2, 0.42, 0)), color: 0xfff3d6 });
        parts.push({ geo: U.roundedBoxGeometry(1.1, 0.14, 0.9, 0.08, 0.06), matrix: Bs.clone().multiply(M(2.2, 0.72, -1.25, -0.6, 0, 0)), color: col });
        nset++;
      }
      // 링 튜브 14개 (물 위에 둥둥)
      const rng2 = U.mulberry32(4242);
      for (let i = 0; i < 16; i++) {
        const x = cx + (rng2() * 2 - 1) * 110, z = cz + (rng2() * 2 - 1) * 110;
        if (Math.hypot(x - cx, z - cz) < 22) continue;
        const y = field.h(x, z);
        if (y > 1.6) continue;
        parts.push({ geo: new T.TorusGeometry(1.05, 0.42, 8, 16), matrix: M(x, 1.72, z, Math.PI / 2, 0, 0), color: pcols[i % pcols.length] });
      }
      // 미끄럼틀 출발 깔때기 (트랙 시작 지점 위쪽)
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.5, metalness: 0.08 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'waterParkProps';
      scene.add(mesh);
    })();

    /* ---- 무지개 물보라 아치 (트랙 중반 위를 가로지름) ---- */
    (function () {
      const fr = KTRACK.getFrame(L * 0.46);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.6, Hh = 5.9;
      const rb = [0xff5a5f, 0xff9a3c, 0xffd23f, 0x59d97c, 0x4fb8ff, 0x9b7bff];
      const parts = [];
      rb.forEach(function (col, i) {
        const arch = new T.TorusGeometry(PX + 1.6 - i * 0.34, 0.2, 6, 24, Math.PI);
        parts.push({ geo: arch, matrix: Gm.clone().multiply(M(0, 0.0, 0)), color: col });
      });
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: new T.CylinderGeometry(0.22, 0.26, 1.0, 8), matrix: Gm.clone().multiply(M(s * (PX + 1.6), 2.0, 0)), color: 0xffffff });
      }
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.45, metalness: 0.1 }));
      mesh.frustumCulled = false; mesh.name = 'waterRainbowArch';
      scene.add(mesh);
    })();

    /* ---- 출발 아치: 워터파크 입구 ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = HW + 1.9, Hh = 5.8;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(0.9, Hh, 0.9, 0.14, 0.08), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xffffff });
        [1.4, 4.2].forEach(function (y) { parts.push({ geo: U.roundedBoxGeometry(1.04, 0.26, 1.04, 0.06, 0.04), matrix: Gm.clone().multiply(M(s * PX, y, 0)), color: 0x35c8f0 }); });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.6, 0.9, 0.2, 0.1), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0)), color: 0x35c8f0 });
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.42, metalness: 0.12 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
      const banTex = TX.banner('워터파크 슬라이드 그랑프리', { w: 1280, h: 200, bg1: '#35c8f0', bg2: '#1568d8', size: 0.5, check: true, stroke: 'rgba(6,40,90,0.95)', border: 'rgba(240,252,255,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.18 });
      const banParts = [
        { geo: new T.PlaneGeometry(12.2, 1.12), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0.46)) },
        { geo: new T.PlaneGeometry(12.2, 1.12), matrix: Gm.clone().multiply(M(0, Hh + 0.1, -0.46, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    /* ---- 물보라 (위로 튀는 물방울) ---- */
    const spray = ENV.buildParticles({
      count: 220, texture: U.glowTexture([200, 245, 255], null, 2.0), size: 0.36, opacity: 0.8, seed: 9494,
      colors: [0x9fe8ff, 0xffffff, 0x6fd0ff, 0xbff4ff], additive: true,
      hx: 26, hz: 30, y0: 1.8, y1: 12, vy: 1.1, vx: 0.4, vz: -0.2, sway: 0.8, swayF: 1.4, swayY: 0.5, speed: 1, name: 'waterSpray', renderOrder: 8,
    });
    scene.add(spray.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      spray.update(dt, t, camPos);
      waterTex.offset.x = (t * 0.006) % 1;
      waterTex.offset.y = (t * 0.004) % 1;
    };
    return api;
  };

  /* ============================================================
     17. 🎈 풍선 아레나 (balloon battle 전용 원형 광장)
     파스텔 하늘 · 둥근 광장 링 도로 · 가운데 거대 풍선 분수대 · 바깥 풍선·깃발
     ============================================================ */
  THEMES.arena = function (scene, renderer) {
    const api = { id: 'arena', night: false };
    const b = KTRACK.bounds, HW = KTRACK.HALF_W, L = KTRACK.L;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

    const sky = ENV.buildSky([
      [0.00, '#3f8cf2'], [0.16, '#62a8f8'], [0.34, '#9fd4ff'], [0.44, '#d4efff'],
      [0.50, '#fff8ec'], [0.53, '#ffe6c0'], [0.68, '#ffd2b0'], [1.00, '#f2c090'],
    ], { sun: 'rgba(255,250,215,0.95)', sunY: 0.42 });
    scene.add(sky); api.sky = sky;
    scene.fog = new T.FogExp2(0xe4f2ff, 0.0016);
    scene.add(new T.HemisphereLight(0xfff6ea, 0xd0a888, 1.0));
    scene.add(new T.AmbientLight(0xffffff, 0.14));
    const sun = new T.DirectionalLight(0xfff0d0, 4.0);
    const sunDir = new V3(-46, 88, 60).normalize();
    setupShadow(sun, 1536, 58);
    scene.add(sun); scene.add(sun.target);
    api.sun = sun; api.sunDir = sunDir; api.sunDist = 120;
    const rt = ENV.buildEnvMap(renderer, 'playground');
    scene.environment = rt.texture; api.envRT = rt;

    /* ---- 둥근 광장 지형: 도로 밴드(y≈0.80) / 가운데 섬 / 바깥 잔디 ---- */
    const field = ENV.makeField(function (x, z) {
      const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dz, dx);
      let h = 0.80 + 0.05 * Math.sin(x * 0.13 + Math.sin(z * 0.09) * 1.5);
      const island = U.smoothstep(11.5, 6.5, r);
      h = U.lerp(h, 0.70 + 0.10 * Math.sin(x * 0.22) * Math.cos(z * 0.19), island);
      const outside = U.smoothstep(43.5, 56, r);
      h = U.lerp(h, 0.42, outside);
      h += U.smoothstep(62, 120, r) * (5.5 + 2.4 * Math.sin(a * 3.0 + 0.5) + 1.1 * Math.sin(a * 7.0 + 1.3));
      return h;
    });
    api.field = field;
    const cA = new T.Color(), cB = new T.Color(), cC = new T.Color();
    const TILE_COLS = [[0xffd6e4, 0xffe9f0], [0xcfeaff, 0xe4f4ff], [0xfff2bf, 0xfff9dd], [0xd8f5dc, 0xebfbea]];
    scene.add(ENV.buildTerrain(field, {
      bounds: { x0: b.minX - 120, x1: b.maxX + 120, z0: b.minZ - 120, z1: b.maxZ + 120 },
      step: 2.5, uvScale: 12, noiseSeed: 33, blades: 900, roughness: 0.95, envMapIntensity: 0.2,
      colorFn: function (c, x, z, info) {
        // 광장 바닥: 파스텔 체크 타일 (도로 주변 = 링 밴드)
        const band = 1 - U.smoothstep(HW + 5, HW + 11, info.n.dist);
        cA.setRGB(0.52, 0.74, 0.42); cB.setRGB(0.62, 0.82, 0.48);
        const t = 0.5 + 0.5 * Math.sin(x * 0.055 + Math.sin(z * 0.046) * 1.8) * Math.cos(z * 0.052 - 0.5);
        c.copy(cA).lerp(cB, U.clamp(t, 0, 1));
        if (band > 0.01) {
          const ix = Math.floor((x + 300) / 3.4), iz = Math.floor((z + 300) / 3.4);
          const mc = TILE_COLS[(ix * 5 + iz * 3 + ((ix ^ iz) & 1)) % TILE_COLS.length];
          cC.setHex(mc[(ix + iz + 2) % 2]); c.lerp(cC, band * 0.93);
        }
        const hill = U.smoothstep(6, 18, info.h); cC.setRGB(0.42, 0.66, 0.40); c.lerp(cC, hill * 0.55);
      },
    }));
    scene.add(ENV.buildSkirt(0xf0d8b8, 0xd0b090, 1.7));
    scene.add(ENV.buildClouds([
      [cx - 150, 84, cz - 130, 1.45], [cx + 70, 98, cz - 170, 1.6], [cx + 190, 78, cz + 20, 1.3],
      [cx - 190, 88, cz + 80, 1.35], [cx - 20, 96, cz + 160, 1.4], [cx + 160, 90, cz + 130, 1.3],
    ], { color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 0.7 }));

    /* ---- 도로: 분홍빛 파스텔 광장 바닥 + 흰 라인 ---- */
    const road = TX.asphalt({ base: '#8f7fd0', line: '#fff6e8', seed: 55, sand: 0.25 });
    addTrack(scene, {
      roadMat: new T.MeshStandardMaterial({ map: road, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.3 }),
      curbA: new T.MeshStandardMaterial({ color: 0xff6f9a, roughness: 0.45 }),
      curbB: new T.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.45 }),
      railMat: new T.MeshStandardMaterial({ color: 0xfff0a8, roughness: 0.4, metalness: 0.3 }),
      postMat: new T.MeshStandardMaterial({ color: 0x6fb8ff, roughness: 0.5, metalness: 0.2 }),
      railOpts: { postStep: 4.2 },
      boardDefs: [
        { text: '🎈 풍선 배틀', bg1: '#ff8fc4', bg2: '#c83a8a' },
        { text: '팡팡 아레나', bg1: '#ffd23f', bg2: '#f08a1c', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '물풍선 슈팅', bg1: '#4fb8ff', bg2: '#1a63c8' },
        { text: '바나나 조심', bg1: '#ffe066', bg2: '#e0a020', fg: '#4a2400', stroke: 'rgba(86,40,0,.95)' },
        { text: '버섯 터보', bg1: '#ff6f61', bg2: '#c8322a' },
        { text: '풍선 3개', bg1: '#9b7bff', bg2: '#4a24c8' },
        { text: '90초 대결', bg1: '#3fd0c8', bg2: '#0f8a9a' },
        { text: '그랑 프라이즈', bg1: '#59d97c', bg2: '#1e9d55' },
      ],
    });

    /* ---- 가운데 섬: 거대 풍선 분수대 (병합 1드로우) ---- */
    (function () {
      const parts = [];
      const gy = field.h(cx, cz) - 0.08;
      const base = M(cx, gy, cz, 0, 0, 0);
      // 원형 단상 2층
      parts.push({ geo: new T.CylinderGeometry(7.6, 8.2, 1.1, 28), matrix: base.clone().multiply(M(0, 0.55, 0)), color: 0xfff2d8 });
      parts.push({ geo: new T.CylinderGeometry(5.2, 5.8, 1.0, 24), matrix: base.clone().multiply(M(0, 1.6, 0)), color: 0xffc6dc });
      parts.push({ geo: new T.CylinderGeometry(2.6, 3.1, 1.2, 20), matrix: base.clone().multiply(M(0, 2.7, 0)), color: 0x8fd4ff });
      // 별 조형
      const starShape = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? 1.5 : 0.68, a = -Math.PI / 2 + i * Math.PI / 5;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) starShape.moveTo(px, py); else starShape.lineTo(px, py);
      }
      starShape.closePath();
      const starGeo = new T.ExtrudeGeometry(starShape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 });
      starGeo.translate(0, 0, -0.25);
      parts.push({ geo: starGeo, matrix: base.clone().multiply(M(0, 5.3, 0)), color: 0xffd23f });
      // 거대 풍선 4개 (기둥 + 둥근 풍선 + 매듭)
      const bigBal = [[0, 8.9, 0, 2.05, 0xff5f8a], [-2.1, 7.8, 1.4, 1.45, 0x5fb8ff], [2.2, 7.8, -1.2, 1.5, 0xffd23f], [0.4, 7.6, -2.4, 1.25, 0x7ee08a]];
      bigBal.forEach(function (q, i) {
        parts.push({ geo: new T.CylinderGeometry(0.05, 0.05, q[1] - 3.2, 6), matrix: base.clone().multiply(M(q[0], 3.2 + (q[1] - 3.2) / 2, q[2])), color: 0xffffff });
        const bs = new T.SphereGeometry(q[3], 18, 14);
        parts.push({ geo: bs, matrix: base.clone().multiply(M(q[0], q[1], q[2], 0, 0, 0, 1, 1.16, 1)), color: q[4] });
        parts.push({ geo: new T.ConeGeometry(q[3] * 0.2, q[3] * 0.34, 10), matrix: base.clone().multiply(M(q[0], q[1] - q[3] * 1.22, q[2])), color: q[4] });
        parts.push({ geo: new T.SphereGeometry(q[3] * 0.26, 10, 8), matrix: base.clone().multiply(M(q[0] - q[3] * 0.36, q[1] + q[3] * 0.42, q[2] - q[3] * 0.30)), color: 0xffffff });
      });
      // 깃발 줄 (섬 둘레)
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, r = 9.4;
        parts.push({ geo: new T.CylinderGeometry(0.045, 0.05, 2.2, 5), matrix: base.clone().multiply(M(Math.cos(a) * r, 1.7, Math.sin(a) * r)), color: 0xffffff });
        parts.push({ geo: new T.ConeGeometry(0.30, 0.66, 3), matrix: base.clone().multiply(M(Math.cos(a) * r, 2.45, Math.sin(a) * r, 0, -a, Math.PI / 2)), color: [0xff8fc4, 0xffd23f, 0x4fb8ff, 0x59d97c, 0x9b7bff][i % 5] });
      }
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.42, metalness: 0.04 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'arenaFountain';
      scene.add(mesh);
    })();

    /* ---- 바깥 풍선·공 (인스턴스 1드로우) ---- */
    (function () {
      const items = [];
      const cols = [0xff6f8a, 0xffd23f, 0x4fb8ff, 0x59d97c, 0x9b7bff, 0xff9a3c, 0xff9fc0, 0x8fe6ff];
      const rng = U.mulberry32(5252);
      for (let i = 0; i < 64; i++) {
        const a = rng() * Math.PI * 2;
        const r = 45 + rng() * 16;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        const sc = 0.5 + rng() * 0.85;
        const gy = field.h(x, z);
        const col = cols[items.length % cols.length];
        items.push({ m: M(x, gy + 1.5 + sc * 1.5, z, 0, 0, 0, sc, sc * 1.12, sc), color: col });
        items.push({ m: M(x, gy + 0.2 + sc * 1.5, z - sc * 0.1, 0, 0, 0, sc * 0.22, sc * 0.3, sc * 0.22), color: col });
        items.push({ m: M(x, gy + 0.05, z, 0, 0, 0, 0.015, sc * 0.8, 0.015), color: 0xffffff });
      }
      const mesh = U.makeInstanced(new T.SphereGeometry(1, 10, 8), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.04 }), items, { castShadow: false, receiveShadow: false, frustumCulled: false });
      mesh.name = 'outerBalloons'; scene.add(mesh);
    })();

    /* ---- 출발 아치: 파스텔 풍선 아치 ---- */
    (function () {
      const fr = KTRACK.getFrame(0.001);
      const Gm = frameBasisMat(fr, 0, 0);
      const PX = 11.6, Hh = 7.4;
      const parts = [];
      for (let s = -1; s <= 1; s += 2) {
        parts.push({ geo: U.roundedBoxGeometry(1.0, Hh, 1.0, 0.16, 0.08), matrix: Gm.clone().multiply(M(s * PX, Hh / 2, 0)), color: 0xfff6e8 });
        [1.8, 5.0].forEach(function (y) { parts.push({ geo: new T.SphereGeometry(0.72, 12, 9), matrix: Gm.clone().multiply(M(s * PX, y, 0)), color: s > 0 ? 0xff8fc4 : 0x5fb8ff }); });
      }
      parts.push({ geo: U.roundedBoxGeometry(PX * 2 + 1.4, 0.62, 0.9, 0.2, 0.1), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0)), color: 0xffd23f });
      [0xff5a5f, 0xff9a3c, 0xffd23f, 0x59d97c, 0x4fb8ff, 0x9b7bff].forEach(function (col, i) {
        const arch = new T.TorusGeometry(PX - 0.3 - i * 0.34, 0.19, 6, 22, Math.PI);
        parts.push({ geo: arch, matrix: Gm.clone().multiply(M(0, Hh + 0.3, 0)), color: col });
      });
      const mesh = new T.Mesh(coloredGeo(parts), stdMat({ roughness: 0.45, metalness: 0.06 }));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
      const banTex = TX.banner('풍선 배틀 아레나', { w: 1280, h: 200, bg1: '#ff8fc4', bg2: '#8a3ad8', size: 0.5, check: true, stroke: 'rgba(40,10,80,0.95)', border: 'rgba(255,246,220,0.95)' });
      const banMat = new T.MeshStandardMaterial({ map: banTex, roughness: 0.42, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.18 });
      const banParts = [
        { geo: new T.PlaneGeometry(13.2, 1.25), matrix: Gm.clone().multiply(M(0, Hh + 0.1, 0.47)) },
        { geo: new T.PlaneGeometry(13.2, 1.25), matrix: Gm.clone().multiply(M(0, Hh + 0.1, -0.47, 0, Math.PI, 0)) },
      ];
      scene.add(new T.Mesh(U.mergeGeos(banParts, false), banMat));
    })();

    const confetti = ENV.buildParticles({
      count: 190, texture: TX.leafShape('petal'), size: 0.27, opacity: 0.92, seed: 6161,
      colors: [0xff8fc4, 0xffd23f, 0x4fb8ff, 0x59d97c, 0x9b7bff, 0xff9a3c, 0xffffff],
      hx: 27, hz: 34, y0: 0.6, y1: 12, vy: -0.8, vx: 0.5, vz: -0.3, sway: 0.9, swayF: 1.25, swayY: 0.3, speed: 1, name: 'arenaConfetti', renderOrder: 8,
    });
    scene.add(confetti.points);

    api.update = function (dt, t, camPos) {
      sky.position.set(camPos.x, 0, camPos.z);
      confetti.update(dt, t, camPos);
    };
    return api;
  };
})();
