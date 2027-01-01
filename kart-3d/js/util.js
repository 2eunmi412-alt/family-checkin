/* ============================================================
   kart-3d-full — util.js
   공용 수학 · 지오메트리 · 병합/인스턴싱 헬퍼
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = (window.KU = {});

  U.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.smoothstep = function (e0, e1, x) {
    const t = U.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  U.mulberry32 = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.fmtTime = function (ms) {
    if (ms == null || !isFinite(ms)) return '--:--.--';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const c = Math.floor((ms % 1000) / 10);
    return m + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
  };

  /* 터치 기기(모바일·태블릿) 여부 — 해상도(dpr)·그림자 품질 상한 조절용 (한 번만 판정) ⚡ 20270101m */
  let _touch = null;
  U.isTouch = function () {
    if (_touch !== null) return _touch;
    try {
      _touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (('ontouchstart' in window) && (navigator.maxTouchPoints || 0) > 0);
    } catch (e) { _touch = false; }
    return _touch;
  };
  /* 할당 0 재사용 프레임 스크래치 (KTRACK.getFrameTo 용) ⚡ 20270101m */
  U.makeScratchFrame = function () {
    return { p: new T.Vector3(), t: new T.Vector3(), r: new T.Vector3(), u: new T.Vector3(), bank: 0, kappa: 0, hw: 0, s: 0 };
  };

  U.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };

  /* ---------- 둥근 사각형 Shape ---------- */
  U.roundedRectShape = function (w, h, r) {
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
    const s = new T.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };

  U.roundedBoxGeometry = function (w, h, d, r, bevel, curveSeg) {
    bevel = Math.max(0, Math.min(bevel == null ? Math.min(w, h, d) * 0.16 : bevel, d / 2 - 0.002, w / 2 - 0.002, h / 2 - 0.002));
    const sw = w - 2 * bevel, sh = h - 2 * bevel;
    const shape = U.roundedRectShape(sw, sh, Math.max(0.001, r - bevel));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: Math.max(0.001, d - 2 * bevel),
      bevelEnabled: bevel > 0.0005,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: curveSeg || 6,
      steps: 1,
    });
    geo.translate(0, 0, -(d - 2 * bevel) / 2);
    geo.computeVertexNormals();
    return geo;
  };

  U.blobGeometry = function (radius, sx, sy, sz, wSeg, hSeg) {
    const g = new T.SphereGeometry(radius, wSeg || 12, hSeg || 9);
    g.scale(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    return g;
  };

  /* ---------- 텍스처/머티리얼 캐시 ---------- */
  U._glowCache = {};
  U.glowTexture = function (inner, outer, power) {
    const key = (inner ? inner.join(',') : 'white') + '|' + (power || 2);
    if (U._glowCache[key]) return U._glowCache[key];
    const s = 128;
    const c = U.canvas(s, s), g = c.getContext('2d');
    const img = g.createImageData(s, s);
    const p = power || 2.0;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const dx = (x + 0.5) / s * 2 - 1, dy = (y + 0.5) / s * 2 - 1;
        const r = Math.sqrt(dx * dx + dy * dy);
        let a = Math.pow(Math.max(0, 1 - r), p);
        a = U.clamp(a, 0, 1);
        const i = (y * s + x) * 4;
        img.data[i] = (inner ? inner[0] : 255);
        img.data[i + 1] = (inner ? inner[1] : 255);
        img.data[i + 2] = (inner ? inner[2] : 255);
        img.data[i + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    U._glowCache[key] = tex;
    return tex;
  };
  U.clearCaches = function () {
    Object.keys(U._glowCache).forEach(function (k) { U._glowCache[k].dispose(); });
    U._glowCache = {};
  };

  /* ---------- 프레임 기저 ---------- */
  U.frameQuat = function (frame, yawOffset) {
    const x = frame.r.clone(), y = frame.u.clone(), z = frame.t.clone().negate();
    if (yawOffset) {
      const q = new T.Quaternion().setFromAxisAngle(frame.u, yawOffset);
      x.applyQuaternion(q); y.applyQuaternion(q); z.applyQuaternion(q);
    }
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  };
  U.frameMatrix = function (frame, lateral, height, sx, sy, sz, rotX, rotY, rotZ) {
    const q = U.frameQuat(frame);
    const p = frame.p.clone().addScaledVector(frame.r, lateral).addScaledVector(frame.u, height);
    const s = new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    if (rotX || rotY || rotZ) {
      q.multiply(new T.Quaternion().setFromEuler(new T.Euler(rotX || 0, rotY || 0, rotZ || 0, 'YXZ')));
    }
    return new T.Matrix4().compose(p, q, s);
  };
  U.composeMatrix = U.frameMatrix;

  /* ---------- 지오메트리 병합 (드로우콜 절감 핵심) ----------
     parts: [{ geo, matrix?, color? }] → 하나의 non-indexed BufferGeometry.
     color가 있으면 'color' 속성(버텍스 컬러)도 병합. */
  U.mergeGeos = function (parts, withColor) {
    const pos = [], nor = [], uv = [], col = [];
    const nm = new T.Matrix3();
    const v = new T.Vector3();
    parts.forEach(function (pt) {
      let g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone();
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      if (pt.matrix) {
        g.applyMatrix4(pt.matrix);
      }
      const pA = g.getAttribute('position'), nA = g.getAttribute('normal'), uA = g.getAttribute('uv');
      const cnt = pA.count;
      for (let i = 0; i < cnt; i++) {
        pos.push(pA.getX(i), pA.getY(i), pA.getZ(i));
        if (nA) nor.push(nA.getX(i), nA.getY(i), nA.getZ(i)); else nor.push(0, 1, 0);
        if (uA) uv.push(uA.getX(i), uA.getY(i)); else uv.push(0, 0);
        if (withColor) {
          const c = pt.color || U._white;
          col.push(c.r, c.g, c.b);
        }
      }
      g.dispose();
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (withColor) out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return out;
  };
  U._white = new T.Color(1, 1, 1);

  /* 병합 파트 수집기: add(geo, matrix|null, colorHexOrColor|null) */
  U.PartBag = function () { this.map = {}; };
  U.PartBag.prototype.add = function (key, geo, matrix, color) {
    if (!this.map[key]) this.map[key] = [];
    let c = null;
    if (color != null) c = (color.isColor) ? color : new T.Color(color);
    this.map[key].push({ geo: geo, matrix: matrix || null, color: c });
  };
  U.PartBag.prototype.build = function (materials, opts) {
    // materials: {key: Material}. 반환: Mesh[] (그룹은 호출측에서 구성)
    const out = [];
    const self = this;
    Object.keys(this.map).forEach(function (key) {
      const mat = materials[key];
      if (!mat) return;
      const parts = self.map[key];
      const wantColor = !!mat.vertexColors;
      let geo = U.mergeGeos(parts, wantColor);
      const mesh = new T.Mesh(geo, mat);
      if (opts && opts.shadow !== false) { mesh.castShadow = (opts && opts.castShadow !== false); mesh.receiveShadow = (opts && opts.receiveShadow !== false); }
      mesh.userData.bagKey = key;
      out.push(mesh);
    });
    return out;
  };

  /* 인스턴스 목록 → InstancedMesh. items: [{m: Matrix4, color?: Color/hex}] */
  U.makeInstanced = function (geo, mat, items, opts) {
    opts = opts || {};
    const mesh = new T.InstancedMesh(geo, mat, Math.max(1, items.length));
    const c = new T.Color();
    for (let i = 0; i < items.length; i++) {
      mesh.setMatrixAt(i, items[i].m);
      if (items[i].color != null) { c.set(items[i].color); mesh.setColorAt(i, c); }
    }
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = opts.castShadow !== false && !opts.noShadow;
    mesh.receiveShadow = opts.receiveShadow !== false && !opts.noShadow;
    if (opts.frustumCulled === false) mesh.frustumCulled = false;
    return mesh;
  };

  U.png = function (dataUrl) { return dataUrl; };
})();
