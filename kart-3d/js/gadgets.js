/* ============================================================
   kart-3d-full — gadgets.js  (2027-01-01 신규 스릴 기믹)
   ① 3D 부스트 발판(>> 네온 화살표 패드)   ② 3D 점프대(무지개/골드 램프)
   ③ 배기 불꽃(flame) 지오메트리           ④ 착지 스파크 버스트 파티클
   - 모든 코스 공용 (course.gadgets = { pads:[{s,lat}], ramps:[{s,lat}] })
   - 패드/램프는 병합 메시(각 1~2 드로우콜)
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const V3 = T.Vector3;
  const GG = (window.KGADGETS = {});

  GG.PAD = { len: 5.8, halfW: 1.75, base: 0.06 };
  GG.RAMP = { len: 7.0, h: 1.55, halfW: 1.85, base: 0.05 };

  /* ============================================================
     부스트 발판 텍스처 — 어두운 네이비 판 + 네온 `>>` 화살표 3개
     (캔버스 위쪽 = 진행 방향)
  ============================================================ */
  GG.padTexture = function () {
    const W = 192, H = 320;
    const c = U.canvas(W, H), g = c.getContext('2d');
    // 바탕
    g.fillStyle = '#08152f'; g.fillRect(0, 0, W, H);
    const grad = g.createLinearGradient(0, H, 0, 0);
    grad.addColorStop(0, 'rgba(24,92,160,0.55)'); grad.addColorStop(0.5, 'rgba(12,42,92,0.55)'); grad.addColorStop(1, 'rgba(28,118,190,0.6)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // 네온 테두리
    const rr = function (x, y, w, h, r) {
      g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
      g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
    };
    g.lineJoin = 'round';
    g.shadowColor = '#39f3ff'; g.shadowBlur = 16;
    g.strokeStyle = '#45f2ff'; g.lineWidth = 8; rr(10, 10, W - 20, H - 20, 26); g.stroke();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(220,255,255,0.9)'; g.lineWidth = 2; rr(12, 12, W - 24, H - 24, 24); g.stroke();
    // `>>` 화살표 3개 (위쪽 방향)
    function chevron(cy, col, lw) {
      g.lineCap = 'round';
      g.shadowColor = col; g.shadowBlur = 18;
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath();
      g.moveTo(W * 0.20, cy + 34); g.lineTo(W * 0.5, cy - 22); g.lineTo(W * 0.80, cy + 34);
      g.stroke();
      g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = lw * 0.32;
      g.beginPath();
      g.moveTo(W * 0.20, cy + 34); g.lineTo(W * 0.5, cy - 22); g.lineTo(W * 0.80, cy + 34);
      g.stroke();
    }
    chevron(244, '#4df3ff', 26);
    chevron(166, '#ffe14a', 30);
    chevron(88, '#4df3ff', 26);
    // 옆 사이드 스트립
    g.fillStyle = 'rgba(120,240,255,0.85)';
    g.fillRect(26, 40, 6, H - 80); g.fillRect(W - 32, 40, 6, H - 80);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    tex.userData = {};
    return tex;
  };

  /* ============================================================
     점프대 텍스처 — 골드 바탕 + 무지개 셰브런 + 흰색 립 밴드
     (v 0.10 아래 = 단색 골드: 옆면·뒷면용, v 0.10~0.93 = 무지개, 0.93~1 = 립)
  ============================================================ */
  GG.rampTexture = function () {
    const W = 256, H = 512;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const gold = g.createLinearGradient(0, 0, 0, H);
    gold.addColorStop(0, '#ff9a1a'); gold.addColorStop(0.5, '#ffc63a'); gold.addColorStop(1, '#ffde6a');
    g.fillStyle = gold; g.fillRect(0, 0, W, H);
    // 무지개 셰브런 (아래 10% ~ 위 7% 사이)
    const top = H * 0.08, bot = H * 0.90;    // canvas y=0 이 v=1 (립) … y=H 가 v=0
    const cols = ['#ff3b30', '#ff8a1e', '#ffe12b', '#3ddc6a', '#2fb7ff', '#8a5bff'];
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      // 립 쪽(top)에서 시작해 아래로 6줄: 각 줄은 위로 꺾인 셰브런
      const y = top + (bot - top) * (0.10 + i * 0.16);
      const col = cols[i];
      g.shadowColor = col; g.shadowBlur = 12;
      g.strokeStyle = col; g.lineWidth = H * 0.085;
      g.beginPath();
      g.moveTo(W * 0.06, y + 40); g.lineTo(W * 0.5, y - 30); g.lineTo(W * 0.94, y + 40);
      g.stroke();
    }
    g.shadowBlur = 0;
    // 중앙 화이트 글로우 라인
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const y = top + (bot - top) * (0.10 + i * 0.16);
      g.beginPath(); g.moveTo(W * 0.10, y + 30); g.lineTo(W * 0.5, y - 26); g.lineTo(W * 0.90, y + 30); g.stroke();
    }
    // 양옆 골드 테두리
    g.fillStyle = '#ffb726'; g.fillRect(0, 0, 16, H); g.fillRect(W - 16, 0, 16, H);
    g.fillStyle = 'rgba(255,246,200,0.9)'; g.fillRect(16, 0, 5, H); g.fillRect(W - 21, 0, 5, H);
    // 립 밴드 (위쪽)
    const lip = g.createLinearGradient(0, 0, 0, H * 0.075);
    lip.addColorStop(0, '#ffffff'); lip.addColorStop(0.6, '#fff3a8'); lip.addColorStop(1, 'rgba(255,214,74,0)');
    g.fillStyle = lip; g.fillRect(0, 0, W, H * 0.075);
    // 입구 쪽 (아래) 골드 밴드
    g.fillStyle = '#d98a12'; g.fillRect(0, H * 0.93, W, H * 0.07);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  };

  /* 부스트 발판 지오메트리 (로컬: X=좌우, Y=위, Z=-진행방향 → +Z 가 입구) */
  function padQuad(R) {
    const hw = R.halfW, hl = R.len / 2;
    const g = new T.BufferGeometry();
    // v=1 이 진행방향(-Z) → 화살표가 앞을 향한다
    g.setAttribute('position', new T.Float32BufferAttribute([
      -hw, 0, hl, hw, 0, hl, hw, 0, -hl, -hw, 0, -hl,
    ], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return g;
  }

  /* 점프대 지오메트리: 곡면 y = h*u^2 (u: 0 입구 → 1 립), 립에서 솟구침 */
  function rampGeometry(R) {
    const NL = 12, L = R.len, hw = R.halfW, h = R.h;
    const pos = [], uv = [], idx = [];
    function vert(x, y, z, u, v) { pos.push(x, y, z); uv.push(u, v); return pos.length / 3 - 1; }
    // --- 윗면 (곡면)
    const rows = [];
    for (let i = 0; i <= NL; i++) {
      const u = i / NL;
      const z = L / 2 - u * L;
      const y = h * u * u;
      const a = vert(-hw, y, z, 0, 0.10 + 0.90 * u);
      const b = vert(hw, y, z, 1, 0.10 + 0.90 * u);
      rows.push([a, b]);
    }
    for (let i = 0; i < NL; i++) {
      const [a0, b0] = rows[i], [a1, b1] = rows[i + 1];
      idx.push(a0, b0, a1, b0, b1, a1);
    }
    // --- 옆면 (양쪽) : v 는 단색 골드 밴드(0~0.09)
    for (let sd = -1; sd <= 1; sd += 2) {
      const base = [];
      for (let i = 0; i <= NL; i++) {
        const u = i / NL;
        const z = L / 2 - u * L;
        const y = h * u * u;
        const t = vert(sd * hw, y, z, 0.5, 0.085);
        const b = vert(sd * hw, 0, z, 0.5, 0.005);
        base.push([t, b]);
      }
      for (let i = 0; i < NL; i++) {
        const [t0, b0] = base[i], [t1, b1] = base[i + 1];
        if (sd > 0) idx.push(t0, b0, t1, t1, b0, b1);
        else idx.push(t0, t1, b0, t1, b1, b0);
      }
    }
    // --- 뒷면 (립 아래 수직면)
    {
      const z = -L / 2;
      const a = vert(-hw, h, z, 0.1, 0.085), b = vert(hw, h, z, 0.9, 0.085);
      const c2 = vert(hw, 0, z, 0.9, 0.005), d = vert(-hw, 0, z, 0.1, 0.005);
      idx.push(a, b, c2, a, c2, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* ============================================================
     KGADGETS.build(scene, course)
     - 코스의 gadgets 설정으로 트랙 위 발판·점프대 메시를 만들고
       KTRACK.gadgets 에 판정용 정의를 채운다.
  ============================================================ */
  GG.build = function (scene, course) {
    const K = window.KTRACK;
    const cfgG = (course && course.gadgets) || { pads: [], ramps: [] };
    const L = K.L;
    const pads = [], ramps = [];
    (cfgG.pads || []).forEach(function (p) {
      pads.push({ s: K.wrap(p.s), lat: p.lat || 0, len: GG.PAD.len, halfW: GG.PAD.halfW });
    });
    (cfgG.ramps || []).forEach(function (r) {
      const s0 = K.wrap(r.s);
      ramps.push({ s: s0, lip: K.wrap(s0 + GG.RAMP.len), len: GG.RAMP.len, h: GG.RAMP.h, halfW: GG.RAMP.halfW, lat: r.lat || 0 });
    });
    K.gadgets = { pads: pads, ramps: ramps };
    const group = new T.Group(); group.name = 'gadgets';
    scene.add(group);

    const out = { group: group, padMat: null, rampMat: null, pads: pads, ramps: ramps, textures: [] };

    /* ---------- 발판 (병합 1 드로우) ---------- */
    if (pads.length) {
      const padTex = GG.padTexture();
      out.textures.push(padTex);
      const parts = [];
      const q = padQuad(GG.PAD);
      pads.forEach(function (pd) {
        const fr = K.getFrame(pd.s);
        const m = U.frameMatrix(fr, pd.lat, GG.PAD.base, 1, 1, 1);
        parts.push({ geo: q.clone(), matrix: m });
      });
      q.dispose();
      const geo = U.mergeGeos(parts, false);
      const mat = new T.MeshBasicMaterial({ map: padTex, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const mesh = new T.Mesh(geo, mat);
      mesh.name = 'boostPads'; mesh.frustumCulled = false; mesh.renderOrder = 2;
      group.add(mesh);
      out.padMat = mat;
    }

    /* ---------- 점프대 (윗면 1 + 몸체 1 = 2 드로우) ---------- */
    if (ramps.length) {
      const rampTex = GG.rampTexture();
      out.textures.push(rampTex);
      const unit = rampGeometry(GG.RAMP);
      const parts = [];
      ramps.forEach(function (rm) {
        const fr = K.getFrame(K.wrap(rm.s + rm.len * 0.5));
        const m = U.frameMatrix(fr, rm.lat, GG.RAMP.base, 1, 1, 1);
        parts.push({ geo: unit.clone(), matrix: m });
      });
      unit.dispose();
      const geo = U.mergeGeos(parts, false);
      const mat = new T.MeshBasicMaterial({ map: rampTex, toneMapped: false, side: T.DoubleSide });
      const mesh = new T.Mesh(geo, mat);
      mesh.name = 'jumpRamps'; mesh.frustumCulled = false; mesh.castShadow = false;
      group.add(mesh);
      out.rampMat = mat;
    }
    return out;
  };

  /* ============================================================
     배기 불꽃 (카트 뒤쪽 2줄기) — additive 병합 1 메시
  ============================================================ */
  GG.flame = function () {
    const parts = [];
    function cone(r, len, x, y, col) {
      const g = new T.ConeGeometry(r, len, 8, 1, true);
      g.rotateX(Math.PI / 2);            // apex +y → +z (뒤쪽)
      g.translate(0, 0, len / 2);
      parts.push({ geo: g, matrix: new T.Matrix4().makeTranslation(x, y, 0), color: new T.Color(col) });
    }
    [-0.30, 0.30].forEach(function (x) {
      cone(0.17, 1.05, x, 0.36, 0xff8a2a);
      cone(0.085, 0.68, x, 0.36, 0xfff2c4);
    });
    const geo = U.mergeGeos(parts, true);
    const mat = new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.92, blending: T.AdditiveBlending,
      depthWrite: false, toneMapped: false, side: T.DoubleSide, fog: false,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(0, 0, 1.12);
    mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = 'flame';
    return mesh;
  };

  /* ============================================================
     착지 스파크 / 부스트 버스트 파티클 (Points 1 드로우)
  ============================================================ */
  GG.buildBurst = function (scene) {
    const COUNT = 110;
    const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3);
    const vel = new Float32Array(COUNT * 3), life = new Float32Array(COUNT), maxLife = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) { pos[i * 3 + 1] = -999; life[i] = 0; maxLife[i] = 1; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.PointsMaterial({ map: U.glowTexture([255, 255, 255], null, 2.0), size: 0.55, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false; pts.renderOrder = 9; pts.name = 'burst';
    scene.add(pts);
    let cursor = 0;
    const api = {
      points: pts,
      emit: function (p, n, rgb) {
        for (let k = 0; k < n; k++) {
          const i = (cursor++) % COUNT;
          const a = Math.random() * Math.PI * 2, sp = 2.2 + Math.random() * 5.0;
          pos[i * 3] = p.x + (Math.random() - 0.5) * 1.1;
          pos[i * 3 + 1] = p.y + 0.12 + Math.random() * 0.25;
          pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 1.1;
          vel[i * 3] = Math.cos(a) * sp;
          vel[i * 3 + 1] = 2.6 + Math.random() * 4.6;
          vel[i * 3 + 2] = Math.sin(a) * sp;
          const c = 0.85 + Math.random() * 0.35;
          col[i * 3] = Math.min(1, rgb[0] * c); col[i * 3 + 1] = Math.min(1, rgb[1] * c); col[i * 3 + 2] = Math.min(1, rgb[2] * c);
          maxLife[i] = 0.38 + Math.random() * 0.34; life[i] = maxLife[i];
        }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      },
      update: function (dt) {
        let any = false;
        for (let i = 0; i < COUNT; i++) {
          if (life[i] <= 0) continue;
          any = true;
          life[i] -= dt;
          if (life[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
          vel[i * 3 + 1] -= 16.0 * dt;
          const damp = Math.max(0, 1 - 1.6 * dt);
          vel[i * 3] *= damp; vel[i * 3 + 2] *= damp;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        }
        if (any) g.attributes.position.needsUpdate = true;
      },
    };
    return api;
  };

  /* 발판·램프 반짝임 (부르르) */
  GG.update = function (t) {
    const G = window.__KG;
    if (!G || !G.gadgets) return;
    const gg = G.gadgets;
    if (gg.padMat) { const k = 0.86 + 0.14 * Math.sin(t * 7.5); gg.padMat.color.setRGB(k, k, k); }
    if (gg.rampMat) { const k = 0.9 + 0.1 * Math.sin(t * 5.0 + 1.0); gg.rampMat.color.setRGB(k, k, k); }
  };
})();
