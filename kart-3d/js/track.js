/* ============================================================
   kart-3d-full — track.js
   코스 설정(cfg)으로 CatmullRomCurve3 닫힌 루프 트랙을 만든다.
   프레임(뱅크 포함) + 노면/연석/가드레일/스폰서보드(아틀라스 병합)
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const V3 = T.Vector3;
  const UP = new V3(0, 1, 0);

  window.KTRACK = null;

  window.buildTrack = function (cfg, mirror) {
    // 🪞 2027-01-02a 거울 모드: ctrl 의 x 좌표를 좌우 반전해 같은 코스를 반대 방향 거울상으로 빌드
    const CTRL = (mirror && cfg.ctrl) ? cfg.ctrl.map(function (c) { return [-c[0], c[1], c[2]]; }) : cfg.ctrl;
    const N = cfg.N || 900;
    const HALF_W = cfg.halfW;
    const TILE = cfg.tile || 23.0;
    const BANK_MAX = cfg.bankMax == null ? 0.185 : cfg.bankMax;
    const CURB_LEN = cfg.curbLen || 1.32;

    const pts = CTRL.map(function (c) { return new V3(c[0], c[1], c[2]); });
    const curve = new T.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    curve.arcLengthDivisions = 3000;
    curve.updateArcLengths();
    const L = curve.getLength();
    const ds = L / N;

    const P = new Array(N), Tg = new Array(N), R0 = new Array(N), U0 = new Array(N), K = new Array(N);
    for (let i = 0; i < N; i++) {
      const u = i / N;
      P[i] = curve.getPointAt(u);
      Tg[i] = curve.getTangentAt(u).normalize();
      R0[i] = new V3().crossVectors(Tg[i], UP).normalize();
      U0[i] = new V3().crossVectors(R0[i], Tg[i]).normalize();
    }
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N;
      const dT = new V3().subVectors(Tg[b], Tg[a]).multiplyScalar(1 / (2 * ds));
      K[i] = dT.dot(R0[i]);
    }
    function blur(arr, rad, passes) {
      const out = new Array(N);
      for (let p = 0; p < passes; p++) {
        const src = p === 0 ? arr : out.slice();
        const tmp = new Array(N);
        const w = new Array(rad * 2 + 1);
        let wsum = 0;
        for (let k = -rad; k <= rad; k++) { const ww = Math.exp(-(k * k) / (2 * (rad * 0.45) * (rad * 0.45))); w[k + rad] = ww; wsum += ww; }
        for (let i = 0; i < N; i++) {
          let sum = 0;
          for (let k = -rad; k <= rad; k++) sum += src[(i + k + N * 4) % N] * w[k + rad];
          tmp[i] = sum / wsum;
        }
        for (let i = 0; i < N; i++) out[i] = tmp[i];
      }
      return out;
    }
    const bRad = Math.max(6, Math.round(22 * N / 900));
    const Ks = blur(blur(K, bRad, 2), Math.round(bRad / 2), 1);

    const samples = new Array(N);
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, minY = 1e9, maxY = -1e9;
    /* 좁은 구간(cfg.narrow: [{s0,s1,halfW}]) — s 미터 기준, 경계는 5m 페더링 */
    const narrows = (cfg.narrow || []).map(function (n) {
      return { s0: ((n.s0 % L) + L) % L, s1: ((n.s1 % L) + L) % L, halfW: n.halfW };
    });
    function hwForS(s) {
      let hw = HALF_W;
      const FE = 5.0;
      for (let k = 0; k < narrows.length; k++) {
        const nr = narrows[k];
        let d; // 0 = inside narrow, grows outside
        if (nr.s0 <= nr.s1) {
          if (s >= nr.s0 && s <= nr.s1) d = 0;
          else d = Math.min(Math.abs(s - nr.s0), Math.abs(s - nr.s1));
        } else {
          if (s >= nr.s0 || s <= nr.s1) d = 0;
          else d = Math.min(Math.abs(s - nr.s0), Math.abs(s - nr.s1), L - Math.abs(s - nr.s0), L - Math.abs(s - nr.s1));
        }
        const w = U.smoothstep(0, FE, d);
        hw = Math.min(hw, U.lerp(nr.halfW, HALF_W, w));
      }
      return hw;
    }
    let minHW = HALF_W;
    for (let i = 0; i < N; i++) {
      const kappa = Ks[i];
      const bank = BANK_MAX * Math.tanh(kappa / 0.0285);
      const c = Math.cos(bank), s = Math.sin(bank);
      const r = new V3().copy(R0[i]).multiplyScalar(c).addScaledVector(U0[i], -s).normalize();
      const up = new V3().copy(U0[i]).multiplyScalar(c).addScaledVector(R0[i], s).normalize();
      const hw = hwForS(i * ds);
      if (hw < minHW) minHW = hw;
      samples[i] = { i: i, s: i * ds, p: P[i], t: Tg[i], r: r, u: up, bank: bank, kappa: kappa, hw: hw };
      minX = Math.min(minX, P[i].x); maxX = Math.max(maxX, P[i].x);
      minZ = Math.min(minZ, P[i].z); maxZ = Math.max(maxZ, P[i].z);
      minY = Math.min(minY, P[i].y); maxY = Math.max(maxY, P[i].y);
    }

    const KTRACK = {
      HALF_W: HALF_W, W: HALF_W * 2, TILE: TILE, N: N, L: L, CURB_LEN: CURB_LEN, samples: samples, curve: curve, minHW: minHW,
      bounds: { minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ, minY: minY, maxY: maxY },
      cfg: cfg, mirror: !!mirror,
    };
    window.KTRACK = KTRACK;

    KTRACK.wrap = function (s) { return ((s % L) + L) % L; };
    /* a→b 짧은 부호 거리 (a-b) */
    KTRACK.delta = function (a, b) {
      let d = (a - b) % L;
      if (d > L / 2) d -= L;
      if (d < -L / 2) d += L;
      return d;
    };

    KTRACK.getFrame = function (s) {
      s = ((s % L) + L) % L;
      const f = s / L * N;
      const i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, a = f - Math.floor(f);
      const A = samples[i0], B = samples[i1];
      const p = new V3().copy(A.p).lerp(B.p, a);
      const t = new V3().copy(A.t).lerp(B.t, a).normalize();
      const r = new V3().copy(A.r).lerp(B.r, a).normalize();
      const u = new V3().copy(A.u).lerp(B.u, a).normalize();
      const hw = U.lerp(A.hw == null ? HALF_W : A.hw, B.hw == null ? HALF_W : B.hw, a);
      return { p: p, t: t, r: r, u: u, bank: U.lerp(A.bank, B.bank, a), kappa: U.lerp(A.kappa, B.kappa, a), hw: hw, s: ((s % L) + L) % L };
    };
    /* ⚡ 20270101m — 할당 0 버전: out({p,t,r,u,bank,kappa,hw,s})을 재사용해 채운다 (getFrame 과 완전히 같은 보간) */
    KTRACK.getFrameTo = function (s, out) {
      s = ((s % L) + L) % L;
      const f = s / L * N;
      const i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, a = f - Math.floor(f);
      const A = samples[i0], B = samples[i1];
      out.p.copy(A.p).lerp(B.p, a);
      out.t.copy(A.t).lerp(B.t, a).normalize();
      out.r.copy(A.r).lerp(B.r, a).normalize();
      out.u.copy(A.u).lerp(B.u, a).normalize();
      out.hw = U.lerp(A.hw == null ? HALF_W : A.hw, B.hw == null ? HALF_W : B.hw, a);
      out.bank = U.lerp(A.bank, B.bank, a);
      out.kappa = U.lerp(A.kappa, B.kappa, a);
      out.s = s;
      return out;
    };
    /* ⚡ 20270101m — 곡률만 숫자로 반환 (new Vector3 0건) */
    KTRACK.kappaAt = function (s) {
      s = ((s % L) + L) % L;
      const f = s / L * N;
      const i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, a = f - Math.floor(f);
      return U.lerp(samples[i0].kappa, samples[i1].kappa, a);
    };
    KTRACK.hwAt = function (s) {
      s = ((s % L) + L) % L;
      const f = s / L * N;
      const i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, a = f - Math.floor(f);
      return U.lerp(samples[i0].hw == null ? HALF_W : samples[i0].hw, samples[i1].hw == null ? HALF_W : samples[i1].hw, a);
    };
    KTRACK.point = function (s, lateral, height) {
      const f = KTRACK.getFrame(s);
      return f.p.clone().addScaledVector(f.r, lateral).addScaledVector(f.u, height || 0);
    };

    KTRACK.nearest = function (x, z, step) {
      step = step || 5;
      let best = -1, bd = 1e18;
      for (let i = 0; i < N; i += step) {
        const p = samples[i].p;
        const dx = x - p.x, dz = z - p.z;
        const d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      const st = Math.max(1, Math.round(step / 4));
      const center = best;
      for (let k = -step; k <= step; k += st) {
        const i = (center + k + N) % N;
        const p = samples[i].p;
        const dx = x - p.x, dz = z - p.z;
        const d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      const fr = samples[best];
      const vx = x - fr.p.x, vz = z - fr.p.z;
      const rx = fr.r.x, rz = fr.r.z;
      const rl = Math.hypot(rx, rz) || 1;
      const lat = (vx * rx + vz * rz) / rl;
      const ySurf = fr.p.y + fr.r.y * lat;
      return { i: best, dist: Math.sqrt(bd), lat: lat, ySurf: ySurf, y: fr.p.y, s: fr.s, kappa: fr.kappa };
    };

    /* ---------- 노면 리본 ---------- */
    KTRACK.buildRoad = function (material) {
      const cols = [-1, -0.62, -0.28, 0, 0.28, 0.62, 1];
      const crown = [0, 0.02, 0.038, 0.046, 0.038, 0.02, 0];
      const M = cols.length;
      const rows = N + 1;
      const pos = new Float32Array(rows * M * 3);
      const uv = new Float32Array(rows * M * 2);
      const idx = [];
      for (let i = 0; i < rows; i++) {
        const fr = samples[i % N];
        const s = (i / N) * L;
        for (let j = 0; j < M; j++) {
          const d = cols[j] * (fr.hw == null ? HALF_W : fr.hw);
          const h = crown[j];
          const o = (i * M + j) * 3;
          pos[o] = fr.p.x + fr.r.x * d + fr.u.x * h;
          pos[o + 1] = fr.p.y + fr.r.y * d + fr.u.y * h;
          pos[o + 2] = fr.p.z + fr.r.z * d + fr.u.z * h;
          const q = (i * M + j) * 2;
          uv[q] = (cols[j] + 1) / 2;
          uv[q + 1] = s / TILE;
        }
      }
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < M - 1; j++) {
          const a = i * M + j, b = a + 1, c = a + M, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const nrm = g.getAttribute('normal');
      for (let j = 0; j < M; j++) {
        const a = j, b = N * M + j;
        nrm.setXYZ(b, nrm.getX(a), nrm.getY(a), nrm.getZ(a));
      }
      nrm.needsUpdate = true;
      const mesh = new T.Mesh(g, material);
      mesh.receiveShadow = true;
      mesh.name = 'road';
      return mesh;
    };

    /* ---------- 결승선 체커 ---------- */
    KTRACK.buildFinishLine = function () {
      const cols = [-1, -0.62, -0.28, 0, 0.28, 0.62, 1];
      const crown = [0, 0.02, 0.038, 0.046, 0.038, 0.02, 0];
      const M = cols.length;
      const rowsS = [-1.05, -0.35, 0.35, 1.05];
      const rows = rowsS.length;
      const pos = [], uv = [], idx = [];
      for (let i = 0; i < rows; i++) {
        const fr = KTRACK.getFrame(rowsS[i] + 0.0001);
        for (let j = 0; j < M; j++) {
          const d = cols[j] * (fr.hw == null ? HALF_W : fr.hw), h = crown[j] + 0.014;
          pos.push(fr.p.x + fr.r.x * d + fr.u.x * h, fr.p.y + fr.r.y * d + fr.u.y * h, fr.p.z + fr.r.z * d + fr.u.z * h);
          uv.push((cols[j] + 1) / 2, 1 - i / (rows - 1));
        }
      }
      for (let i = 0; i < rows - 1; i++) for (let j = 0; j < M - 1; j++) {
        const a = i * M + j, b = a + 1, c = a + M, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const mat = new T.MeshStandardMaterial({
        map: TX.checker(16, 2), roughness: 0.55, metalness: 0.0,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      const m = new T.Mesh(g, mat);
      m.receiveShadow = true;
      m.name = 'finishLine';
      return m;
    };

    /* ---------- 입체 연석 ---------- */
    KTRACK.buildCurbs = function (matA, matB) {
      const nPerSide = Math.floor(L / CURB_LEN);
      const geo = U.roundedBoxGeometry(0.46, 0.19, CURB_LEN - 0.03, 0.05, 0.035, 3);
      const total = nPerSide * 2;
      const half = Math.ceil(total / 2);
      const meshA = new T.InstancedMesh(geo, matA, half);
      const meshB = new T.InstancedMesh(geo, matB, total - half);
      let ia = 0, ib = 0;
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < nPerSide; k++) {
          const s = (k + 0.5) * (L / nPerSide);
          const fr = KTRACK.getFrame(s);
          const m = U.frameMatrix(fr, side * ((fr.hw == null ? HALF_W : fr.hw) + 0.235), 0.055, 1, 1, 1);
          if (k % 2 === 0) meshA.setMatrixAt(ia++, m); else meshB.setMatrixAt(ib++, m);
        }
      }
      meshA.count = ia; meshB.count = ib;
      meshA.instanceMatrix.needsUpdate = true; meshB.instanceMatrix.needsUpdate = true;
      meshA.castShadow = true; meshA.receiveShadow = true;
      meshB.castShadow = true; meshB.receiveShadow = true;
      const g = new T.Group();
      g.add(meshA, meshB);
      g.name = 'curbs';
      return g;
    };

    /* ---------- 가드레일 ---------- */
    KTRACK.buildGuardrails = function (railMat, postMat, opts) {
      opts = opts || {};
      const group = new T.Group();
      group.name = 'guardrails';
      const RAIL_LAT = HALF_W + 1.28;
      const prof = [
        [0.0, 0.44], [0.075, 0.51], [0.02, 0.585], [0.075, 0.66], [0.0, 0.73],
      ];
      const M = prof.length;
      const railParts = [];
      for (let side = -1; side <= 1; side += 2) {
        const rows = N + 1;
        const pos = new Float32Array(rows * M * 3);
        const uv = new Float32Array(rows * M * 2);
        const idx = [];
        for (let i = 0; i < rows; i++) {
          const fr = samples[i % N];
          const hwS = fr.hw == null ? HALF_W : fr.hw;
          for (let j = 0; j < M; j++) {
            const inward = -side * prof[j][0];
            const lat = side * (hwS + 1.28) + inward;
            const h = prof[j][1];
            const o = (i * M + j) * 3;
            pos[o] = fr.p.x + fr.r.x * lat + fr.u.x * h;
            pos[o + 1] = fr.p.y + fr.r.y * lat + fr.u.y * h;
            pos[o + 2] = fr.p.z + fr.r.z * lat + fr.u.z * h;
            uv[(i * M + j) * 2] = (i / N) * L / 4.0;
            uv[(i * M + j) * 2 + 1] = j / (M - 1);
          }
        }
        for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) {
          const a = i * M + j, b = a + 1, c = a + M, d = c + 1;
          if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3));
        g.setAttribute('uv', new T.BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const nr = g.getAttribute('normal');
        for (let j = 0; j < M; j++) {
          const a = j, b = N * M + j;
          nr.setXYZ(b, nr.getX(a), nr.getY(a), nr.getZ(a));
        }
        nr.needsUpdate = true;
        const mesh = new T.Mesh(g, railMat);
        mesh.castShadow = false; mesh.receiveShadow = true;
        group.add(mesh);
      }
      // 기둥
      const stepM = opts.postStep || 4.0;
      const nPer = Math.floor(L / stepM);
      const postGeo = U.roundedBoxGeometry(0.11, 0.92, 0.11, 0.02, 0.02, 3);
      const items = [];
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < nPer; k++) {
          const s = k * stepM + 1.0;
          const fr = KTRACK.getFrame(s);
          const hwP = fr.hw == null ? HALF_W : fr.hw;
          items.push({ m: U.frameMatrix(fr, side * (hwP + 1.28 + 0.10), 0.36, 1, 1, 1) });
        }
      }
      const posts = U.makeInstanced(postGeo, postMat, items, { castShadow: true, receiveShadow: true });
      group.add(posts);
      return group;
    };

    /* ---------- 스폰서 보드 (아틀라스 1드로우 + 뒤판 병합 1드로우) ---------- */
    KTRACK.buildBoards = function (atlasTex, placements, opts) {
      opts = opts || {};
      const group = new T.Group();
      group.name = 'boards';
      const planeParts = [];
      const backBag = new U.PartBag();
      const backGeo = U.roundedBoxGeometry(3.72, 0.94, 0.10, 0.06, 0.03, 3);
      const legGeo = new T.CylinderGeometry(0.05, 0.05, 1.15, 6);
      placements.forEach(function (it, idx) {
        const fr = KTRACK.getFrame(it.s);
        const lat = it.side * ((KTRACK.hwAt ? KTRACK.hwAt(it.s) : HALF_W) + 1.62);
        const h = 1.22;
        const z = new V3().copy(fr.r).multiplyScalar(-it.side).normalize();
        const y = new V3().copy(fr.u).addScaledVector(z, -fr.u.dot(z)).normalize();
        const x = new V3().crossVectors(y, z).normalize();
        const pos = fr.p.clone().addScaledVector(fr.r, lat).addScaledVector(fr.u, h);
        const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
        // 평면 지오메트리 (UV를 아틀라스 셀로)
        const geo = new T.PlaneGeometry(3.6, 0.82);
        const cell = (it.cell != null ? it.cell : idx) % atlasTex.userData.count;
        const uvR = TX.atlasCellUV(atlasTex, cell);
        const uvA = geo.getAttribute('uv');
        for (let k = 0; k < uvA.count; k++) {
          const u = uvA.getX(k), v = uvA.getY(k);
          uvA.setXY(k, uvR[0] + (uvR[2] - uvR[0]) * u, uvR[1] + (uvR[3] - uvR[1]) * v);
        }
        const m = new T.Matrix4().compose(pos, q, new V3(1, 1, 1));
        planeParts.push({ geo: geo, matrix: m });
        // 뒤판 + 다리
        const backPos = pos.clone().addScaledVector(z, -0.06);
        backBag.add('back', backGeo, new T.Matrix4().compose(backPos, q, new V3(1, 1, 1)));
        for (let k = -1; k <= 1; k += 2) {
          const lp = pos.clone().addScaledVector(x, k * 1.45).addScaledVector(y, -0.70);
          const lq = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
          backBag.add('back', legGeo, new T.Matrix4().compose(lp, lq, new V3(1, 1, 1)));
        }
      });
      const planeGeo = U.mergeGeos(planeParts, false);
      const planeMat = new T.MeshStandardMaterial({
        map: atlasTex, roughness: 0.45, metalness: 0.0,
        emissive: opts.emissive ? 0xffffff : 0x000000, emissiveMap: opts.emissive ? atlasTex : null,
        emissiveIntensity: opts.emissive || 0,
      });
      const planes = new T.Mesh(planeGeo, planeMat);
      planes.receiveShadow = true;
      group.add(planes);
      const backMat = new T.MeshStandardMaterial({ color: 0x222a3a, roughness: 0.6, metalness: 0.3 });
      backBag.build({ back: backMat }).forEach(function (m) { group.add(m); });
      return group;
    };

    return KTRACK;
  };
})();
