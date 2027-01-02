/* 「우리 집 3D 파티」 시안 공용 3D 빌더 (Three.js r160, 로컬 전용) */
(function () {
  const T = THREE;
  const M3 = window.M3;
  const P3 = {};
  const TAU = Math.PI * 2;

  P3.TAU = TAU;

  P3.PLAYERS = [
    { id: 'P1', main: '#3d9bff', light: '#93ceff', deep: '#1f6fd6', badgeA: '#6cbaff', badgeB: '#2f86f0', bg: 'rgba(226,241,255,.94)' },
    { id: 'P2', main: '#ff7766', light: '#ffb4a8', deep: '#d64a3c', badgeA: '#ff9f90', badgeB: '#f2604f', bg: 'rgba(255,233,228,.94)' },
    { id: 'P3', main: '#27cfa0', light: '#8ef2d5', deep: '#159c77', badgeA: '#6feac4', badgeB: '#1fbb8e', bg: 'rgba(224,250,240,.94)' },
    { id: 'P4', main: '#ffc42f', light: '#ffe688', deep: '#d1920a', badgeA: '#ffdd6e', badgeB: '#f5b20f', bg: 'rgba(255,247,214,.94)' }
  ];

  /* ---------- materials ---------- */
  P3.gold = function () {
    return new T.MeshStandardMaterial({
      color: 0xffb61f, metalness: 0.74, roughness: 0.24, envMapIntensity: 1.05,
      emissive: 0x6a3d00, emissiveIntensity: 0.26
    });
  };
  P3.std = function (hex, o) { return M3.std(hex, Object.assign({ roughness: 0.82 }, o || {})); };
  P3.gloss = function (hex, o) { return M3.gloss(hex, Object.assign({ roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.12 }, o || {})); };

  /* ---------- generic mesh between two points ---------- */
  P3.between = function (parent, a, b, rTop, rBot, mat, seg) {
    const A = new T.Vector3(a[0], a[1], a[2]);
    const B = new T.Vector3(b[0], b[1], b[2]);
    const d = new T.Vector3().subVectors(B, A);
    const len = Math.max(0.0001, d.length());
    const m = new T.Mesh(new T.CylinderGeometry(rTop, rBot, len, seg || 12), mat);
    m.position.copy(A).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /* ---------- pill name sprite (P1/P2/P3/P4) ---------- */
  P3.pillSprite = function (text, colA, colB, opts) {
    opts = opts || {};
    const tex = M3.canvasTex(256, 128, (g, w, h) => {
      const pad = 10, r = 48;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, colA); gr.addColorStop(1, colB);
      g.fillStyle = 'rgba(60,40,60,0.18)';
      round(g, pad, pad + 8, w - pad * 2, h - pad * 2 - 4, r); g.fill();
      g.fillStyle = gr;
      round(g, pad, pad, w - pad * 2, h - pad * 2 - 6, r); g.fill();
      g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,0.96)';
      round(g, pad, pad, w - pad * 2, h - pad * 2 - 6, r); g.stroke();
      g.fillStyle = opts.dark ? '#5b4138' : '#ffffff';
      g.font = '400 ' + (opts.size || 68) + 'px JuaK, PretendardK, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = opts.dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.22)'; g.shadowBlur = 0; g.shadowOffsetY = 4;
      g.fillText(text, w / 2, h / 2 - 3);
      g.shadowColor = 'transparent'; g.shadowOffsetY = 0;
    });
    const m = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const s = new T.Sprite(m);
    const w = opts.w || 0.98;
    s.scale.set(w, w * 0.5, 1);
    s.renderOrder = 5;
    return s;
  };
  function round(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* (동물 캐릭터 빌더는 animals.js 참고) */

  // pose arms: a (radians) rotates the arm around the shoulder; 0 = down, PI/2 = out, PI = up
  P3.poseArm = function (pawn, side, a, fwd) {
    const u = pawn.userData;
    const arm = side === 'L' ? u.armL : u.armR;
    const hand = side === 'L' ? u.handL : u.handR;
    const sgn = side === 'L' ? -1 : 1;
    a = a || 0;
    const R = 0.32;
    const px = sgn * 0.45, py = 0.89, pz = 0.07 + (fwd || 0);
    arm.position.set(px + sgn * Math.sin(a) * R, py - Math.cos(a) * R, pz);
    arm.rotation.z = -sgn * a * 0.55;
    const R2 = R + 0.2;
    hand.position.set(px + sgn * Math.sin(a) * R2, py - Math.cos(a) * R2, pz + 0.03);
  };

  /* ---------- golden coin ---------- */
  P3.makeCoin = function (r) {
    r = r || 0.3;
    const g = new T.Group();
    const gold = P3.gold();
    M3.add(g, new T.CylinderGeometry(r, r, r * 0.24, 40), gold, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    M3.add(g, new T.TorusGeometry(r * 0.985, r * 0.095, 10, 40), gold, [0, 0, 0]);
    M3.add(g, M3.starGeo(r * 0.5, r * 0.23, r * 0.075), gold, [0, 0, r * 0.115], { cast: false });
    M3.add(g, M3.starGeo(r * 0.5, r * 0.23, r * 0.075), gold, [0, 0, -r * 0.115], { cast: false, rot: [0, Math.PI, 0] });
    return g;
  };

  /* ---------- gem star ---------- */
  P3.makeStar = function (size, hex, opts) {
    opts = opts || {};
    const col = new T.Color(hex);
    const mat = new T.MeshPhysicalMaterial({
      color: col, metalness: opts.metal == null ? 0.3 : opts.metal, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04,
      envMapIntensity: 1.35, emissive: col.clone().multiplyScalar(0.42), emissiveIntensity: 0.5
    });
    const g = new T.Group();
    M3.add(g, M3.starGeo(size, size * 0.48, size * 0.42), mat, [0, 0, 0], { cast: true, recv: false });
    return g;
  };

  /* soft blob shadow disc (extra grounding) */
  P3.blobShadow = function (parent, x, z, rx, rz, y, op) {
    const mat = new T.MeshBasicMaterial({ color: 0x2a3a4a, transparent: true, opacity: op == null ? 0.16 : op, depthWrite: false });
    const m = new T.Mesh(new T.CircleGeometry(1, 32), mat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx, rz, 1);
    m.position.set(x, y == null ? 0.012 : y, z);
    m.renderOrder = 1;
    parent.add(m);
    return m;
  };

  /* ---------- palm tree ---------- */
  P3.makePalm = function (opts) {
    opts = opts || {};
    const g = new T.Group();
    const h = opts.h || 2.9;
    const lean = opts.lean == null ? 0.55 : opts.lean;
    const trunkA = P3.std('#c9915b', { roughness: 0.86 });
    const trunkB = P3.std('#b07a48', { roughness: 0.88 });
    const pts = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      pts.push([lean * Math.pow(t, 1.7), h * t, 0]);
    }
    for (let i = 0; i < 7; i++) {
      const r0 = 0.21 - i * 0.016, r1 = 0.21 - (i + 1) * 0.016;
      P3.between(g, pts[i], pts[i + 1], r1 * 1.1, r0, i % 2 ? trunkB : trunkA, 12);
      const p = pts[i];
      M3.add(g, new T.TorusGeometry(r0 * 1.13, 0.03, 8, 16), trunkB, [p[0], p[1], p[2]], { rot: [Math.PI / 2, 0, 0], cast: false });
    }
    const top = pts[7];
    const crown = new T.Group();
    crown.position.set(top[0], top[1], top[2]);
    crown.rotation.z = -0.22;
    g.add(crown);
    const leafCols = ['#3dbc66', '#5cd77f', '#34a85a'];
    const leafGeo = new T.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + 0.2;
      const fr = new T.Group();
      fr.rotation.y = a;
      crown.add(fr);
      const mat = P3.std(leafCols[i % 3], { roughness: 0.72 });
      M3.add(fr, leafGeo, mat, [0.62, 0.1, 0], { scale: [0.74, 0.085, 0.36], rot: [0, 0, -0.32] });
      M3.add(fr, leafGeo, mat, [1.42, -0.26, 0], { scale: [0.9, 0.075, 0.27], rot: [0, 0, -0.66] });
    }
    const nutMat = P3.std('#8a5a33', { roughness: 0.7 });
    [[0.14, -0.12, 0.1], [-0.13, -0.14, 0.05], [0.0, -0.13, -0.15]].forEach((p) => {
      M3.add(crown, new T.SphereGeometry(0.14, 14, 10), nutMat, p);
    });
    return g;
  };

  /* ---------- pine tree ---------- */
  P3.makePine = function (opts) {
    opts = opts || {};
    const g = new T.Group();
    const s = opts.s || 1;
    const trunk = P3.std('#a8744b', { roughness: 0.85 });
    M3.add(g, new T.CylinderGeometry(0.16, 0.22, 0.8, 14), trunk, [0, 0.4, 0]);
    const cols = ['#3aa96b', '#48bf7b', '#5cd48d'];
    const lv = [[0.95, 1.05, 1.05], [0.75, 0.95, 1.68], [0.54, 0.85, 2.26]];
    lv.forEach((l, i) => {
      M3.add(g, new T.ConeGeometry(l[0], l[1], 20), P3.std(cols[i], { roughness: 0.78 }), [0, l[2], 0]);
    });
    M3.add(g, new T.SphereGeometry(0.1, 12, 10), P3.std('#f7d64a', { roughness: 0.4, metalness: 0.3 }), [0, 2.74, 0]);
    g.scale.setScalar(s);
    return g;
  };

  /* ---------- puffy cloud ---------- */
  P3.cloudMat = function () {
    return new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0, emissive: 0xf4fbff, emissiveIntensity: 0.12, envMapIntensity: 0.3 });
  };
  P3.makeCloud = function (opts) {
    opts = opts || {};
    const g = new T.Group();
    const mat = P3.cloudMat();
    const seed = opts.seed || 3;
    const rnd = M3.rng(seed * 7919 + 13);
    const geo = new T.SphereGeometry(1, 20, 14);
    const n = opts.n || 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const r = 0.62 + (0.5 - Math.abs(t)) * 0.75 + rnd() * 0.22;
      M3.add(g, geo, mat, [t * 3.6 + (rnd() - 0.5) * 0.3, (rnd() - 0.3) * 0.28 + (0.5 - Math.abs(t)) * 0.3, (rnd() - 0.5) * 0.7], { scale: [r * 1.05, r * 0.82, r * 0.9], cast: false, recv: false });
    }
    g.scale.setScalar(opts.s || 1);
    return g;
  };

  /* ---------- balloon ---------- */
  P3.makeBalloon = function (hex, opts) {
    opts = opts || {};
    const g = new T.Group();
    const mat = P3.gloss(hex, { roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.15 });
    M3.add(g, new T.SphereGeometry(0.36, 26, 20), mat, [0, 0.42, 0], { scale: [1, 1.16, 1] });
    M3.add(g, new T.ConeGeometry(0.085, 0.12, 12), mat, [0, 0.015, 0], { rot: [Math.PI, 0, 0] });
    // tiny highlight
    M3.add(g, new T.SphereGeometry(0.085, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), [-0.13, 0.62, 0.24], { scale: [1, 1.5, 0.4], rot: [0.2, -0.5, 0.35], cast: false, recv: false });
    return g;
  };
  // thin string between two world points
  P3.string = function (parent, a, b, hex) {
    const mat = new T.MeshBasicMaterial({ color: hex || 0xffffff, transparent: true, opacity: 0.85 });
    const A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]);
    const d = new T.Vector3().subVectors(B, A); const len = d.length();
    const m = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, len, 6), mat);
    m.position.copy(A).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
    parent.add(m);
    return m;
  };

  /* ---------- big sparkly 3D die ---------- */
  P3.makeDie = function (size) {
    size = size || 1.42;
    const g = new T.Group();
    const bevel = size * 0.115;
    const bodyMat = P3.gloss('#fffaf0', { roughness: 0.18, clearcoat: 0.95, clearcoatRoughness: 0.1, envMapIntensity: 0.8 });
    M3.add(g, M3.rboxGeo(size, size, size, size * 0.27, bevel), bodyMat, [0, 0, 0]);
    const pipMat = new T.MeshPhysicalMaterial({ color: 0x39406e, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 0.6 });
    const pipGeo = new T.SphereGeometry(size * 0.078, 18, 14);
    const half = size / 2;
    const flat = half - size * 0.012;   // pips sit right on the flat cap and bulge slightly
    const u = size * 0.215, v = size * 0.245;
    const flatS = 0.36;
    function pips(normal, list) {
      list.forEach((p) => {
        const m = new T.Mesh(pipGeo, pipMat);
        if (normal === '+Y') { m.position.set(p[0], flat, p[1]); m.scale.set(1, flatS, 1); }
        if (normal === '-Y') { m.position.set(p[0], -flat, p[1]); m.scale.set(1, flatS, 1); }
        if (normal === '+Z') { m.position.set(p[0], p[1], flat); m.scale.set(1, 1, flatS); }
        if (normal === '-Z') { m.position.set(p[0], p[1], -flat); m.scale.set(1, 1, flatS); }
        if (normal === '+X') { m.position.set(flat, p[1], p[0]); m.scale.set(flatS, 1, 1); }
        if (normal === '-X') { m.position.set(-flat, p[1], p[0]); m.scale.set(flatS, 1, 1); }
        g.add(m);
      });
    }
    const one = [[0, 0]];
    const two = [[-u * 0.9, -v * 0.9], [u * 0.9, v * 0.9]];
    const three = [[-u, -v], [0, 0], [u, v]];
    const four = [[-u, -v], [u, -v], [-u, v], [u, v]];
    const five = [[-u, -v], [u, -v], [0, 0], [-u, v], [u, v]];
    const six = [[-u, -v], [u, -v], [-u, 0], [u, 0], [-u, v], [u, v]];
    pips('+Y', five);
    pips('-Y', two);
    pips('+Z', three);
    pips('-Z', one);
    pips('-X', six);
    pips('+X', four);
    return g;
  };

  /* soft radial floor/ground fade texture for stages */
  P3.checkerTex = function (cells, cols, base) {
    return M3.canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = base || '#fff7ea'; g.fillRect(0, 0, w, h);
      const cs = w / cells;
      for (let i = 0; i < cells; i++) {
        for (let j = 0; j < cells; j++) {
          if ((i + j) % 2 === 0) {
            g.fillStyle = cols[(i * 7 + j * 3 + ((i * j) % 5)) % cols.length];
            g.fillRect(i * cs, j * cs, cs, cs);
          }
        }
      }
      // soft grout lines
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3;
      for (let i = 0; i <= cells; i++) {
        g.beginPath(); g.moveTo(i * cs, 0); g.lineTo(i * cs, h); g.stroke();
        g.beginPath(); g.moveTo(0, i * cs); g.lineTo(w, i * cs); g.stroke();
      }
    });
  };

  window.P3 = P3;
})();
