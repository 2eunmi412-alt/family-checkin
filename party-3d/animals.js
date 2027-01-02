/* 「우리 집 3D 파티」 3D 동물 친구 8종 (토끼·곰돌이·여우·펭귄·공룡·강아지·고양이·판다)
   Three.js r160 로컬 전용 · 모든 파츠 프로시저럴 빌드 */
(function () {
  const T = THREE;
  const P3 = window.P3;
  const TAU = Math.PI * 2;

  const SPH = new T.SphereGeometry(1, 26, 20);
  const SPH_S = new T.SphereGeometry(1, 16, 12);
  SPH.userData.shared = true; SPH_S.userData.shared = true;

  P3.ANIMALS = [
    { id: 'rabbit', name: '토끼', emoji: '🐰', scarf: '#ff8fb3' },
    { id: 'bear', name: '곰돌이', emoji: '🐻', scarf: '#3d9bff' },
    { id: 'fox', name: '여우', emoji: '🦊', scarf: '#27cfa0' },
    { id: 'penguin', name: '펭귄', emoji: '🐧', scarf: '#ffc42f' },
    { id: 'dino', name: '공룡', emoji: '🦖', scarf: '#ff7766' },
    { id: 'dog', name: '강아지', emoji: '🐶', scarf: '#8f7bff' },
    { id: 'cat', name: '고양이', emoji: '🐱', scarf: '#ff7f50' },
    { id: 'panda', name: '판다', emoji: '🐼', scarf: '#37b6a8' }
  ];

  function glossy(hex, o) {
    return new T.MeshPhysicalMaterial(Object.assign({
      color: new T.Color(hex), roughness: 0.34, metalness: 0.0, clearcoat: 0.78, clearcoatRoughness: 0.2, envMapIntensity: 0.8
    }, o || {}));
  }
  function matte(hex, o) {
    return new T.MeshStandardMaterial(Object.assign({ color: new T.Color(hex), roughness: 0.62, envMapIntensity: 0.45 }, o || {}));
  }

  function put(parent, geo, mat, pos, scale, rot, cast) {
    const m = new T.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (scale) { if (typeof scale === 'number') m.scale.setScalar(scale); else m.scale.set(scale[0], scale[1], scale[2]); }
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = cast !== false; m.receiveShadow = false;
    parent.add(m);
    return m;
  }
  function ball(parent, mat, pos, scale, rot) { return put(parent, SPH, mat, pos, scale, rot); }
  function ballS(parent, mat, pos, scale, rot) { return put(parent, SPH_S, mat, pos, scale, rot); }
  function cone(parent, mat, r, h, pos, rot, seg) { return put(parent, new T.ConeGeometry(r, h, seg || 14), mat, pos, null, rot); }
  function cyl(parent, mat, rt, rb, h, pos, rot, seg) { return put(parent, new T.CylinderGeometry(rt, rb, h, seg || 12), mat, pos, null, rot); }

  const DARK = [0x2c2636, 0xffffff];

  /* 공통 몸통·얼굴 (각 동물이 색과 귀·주둥이·꼬리를 얹음) */
  function baseBody(g, cols, o) {
    o = o || {};
    const bodyM = glossy(cols.body), bellyM = glossy(cols.belly || '#fff4e4');
    const footM = glossy(cols.foot || cols.body);
    const bw = o.bw || 0.36, bh = o.bh || 0.42, bd = o.bd || 0.34;
    ball(g, bodyM, [0, o.by || 0.5, 0], [bw, bh, bd]);
    // 배 패치
    ball(g, bellyM, [0, (o.by || 0.5) - 0.03, bd * 0.56], [bw * 0.72, bh * 0.74, bd * 0.5], null);
    // 발
    const fz = o.footZ == null ? 0.08 : o.footZ;
    ball(g, footM, [-0.19, 0.085, fz], [0.155, 0.105, 0.215]);
    ball(g, footM, [0.19, 0.085, fz], [0.155, 0.105, 0.215]);
    return g;
  }

  function arms(g, cols, o) {
    o = o || {};
    const armM = glossy(o.armColor || cols.body);
    const aw = o.aw || 0.115, ah = o.ah || 0.17, ad = o.ad || 0.12;
    const ax = o.ax || 0.395, ay = o.ay || 0.60, az = o.az == null ? 0.05 : o.az;
    const armL = ball(g, armM, [-ax, ay, az], [aw, ah, ad], [0, 0, 0.22]);
    const armR = ball(g, armM, [ax, ay, az], [aw, ah, ad], [0, 0, -0.22]);
    return { armL, armR, shoulder: [ax, ay + 0.04, az] };
  }

  function face(parent, o) {
    // 눈·반짝이·볼터치 기본
    const dark = glossy('#2a2434', { roughness: 0.22, clearcoat: 0.9 });
    const white = new T.MeshBasicMaterial({ color: 0xffffff });
    const ex = o.ex == null ? 0.158 : o.ex, ey = o.ey == null ? 0.05 : o.ey, ez = o.ez == null ? 0.352 : o.ez;
    const es = o.eyeScale || [0.062, 0.08, 0.042];
    [-1, 1].forEach((s) => {
      ball(parent, dark, [s * ex, ey, ez], es);
      ballS(parent, white, [s * ex + 0.02, ey + 0.026, ez + 0.036], [0.019, 0.022, 0.012], null);
    });
    if (o.cheeks !== false) {
      const pink = matte('#ff9db5', { roughness: 0.7 });
      [-1, 1].forEach((s) => ball(parent, pink, [s * 0.275, -0.06, 0.292], [0.075, 0.05, 0.026], [0, s * 0.35, 0]));
    }
  }

  function collar(g, hex) {
    const m = glossy(hex || '#ff9d4d', { roughness: 0.4, clearcoat: 0.5 });
    const c = put(g, new T.TorusGeometry(0.285, 0.052, 12, 32), m, [0, 0.795, 0.0], null, [Math.PI / 2, 0, 0], false);
    put(g, M3.starGeo(0.075, 0.036, 0.05), P3.gold(), [0, 0.775, 0.30], null, null, false);
    return c;
  }

  function headGroup(g, y) {
    const head = new T.Group();
    head.position.set(0, y == null ? 1.02 : y, 0);
    g.add(head);
    return head;
  }

  /* ============ 동물별 빌더 ============ */
  const BUILD = {
    rabbit: function (g, info) {
      const body = glossy('#fff8f1', { roughness: 0.42, clearcoat: 0.55, envMapIntensity: 0.6 });
      const pink = glossy('#ffb3c6', { roughness: 0.45, clearcoat: 0.5 });
      baseBody(g, { body: '#fff8f1', belly: '#fff1e4', foot: '#fff1e4' }, { bw: 0.355, bh: 0.43, bd: 0.34 });
      const a = arms(g, { body: '#fff8f1' });
      // 폭신 꼬리
      ball(g, body, [0, 0.42, -0.36], [0.14, 0.14, 0.13]);
      // 머리
      const head = headGroup(g, 1.02);
      ball(head, body, [0, 0, 0], [0.40, 0.385, 0.39]);
      // 긴 귀 2개
      [-1, 1].forEach((s) => {
        ball(head, body, [s * 0.155, 0.55, -0.03], [0.10, 0.325, 0.075], [0.06, 0, -s * 0.16]);
        ball(head, pink, [s * 0.158, 0.56, 0.022], [0.052, 0.24, 0.035], [0.06, 0, -s * 0.16]);
      });
      face(head, { cheeks: true });
      // 코 + 앞니
      ball(head, pink, [0, -0.03, 0.395], [0.042, 0.032, 0.03]);
      put(head, new T.BoxGeometry(0.075, 0.07, 0.03), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), [0, -0.115, 0.375], null, [0.1, 0, 0], false);
      // 입 웃음
      const smile = put(head, new T.TorusGeometry(0.05, 0.013, 8, 14, Math.PI), glossy('#6a4a58'), [0, -0.055, 0.388], null, [0, 0, Math.PI], false);
      smile.scale.set(1, 0.8, 1);
      g.userData = Object.assign({ head: head, topY: 1.95 }, a);
    },

    bear: function (g, info) {
      const bodyM = glossy('#b98257', { roughness: 0.52, clearcoat: 0.35, envMapIntensity: 0.55 });
      const cream = glossy('#f6dcb9', { roughness: 0.55, clearcoat: 0.3 });
      const inner = glossy('#e3ae7f', { roughness: 0.55, clearcoat: 0.3 });
      baseBody(g, { body: '#b98257', belly: '#f1d2a9', foot: '#a5704a' }, { bw: 0.375, bh: 0.44, bd: 0.355 });
      const a = arms(g, { body: '#b98257' });
      ball(g, bodyM, [0, 0.42, -0.35], [0.12, 0.12, 0.1]);
      const head = headGroup(g, 1.02);
      ball(head, bodyM, [0, 0, 0], [0.405, 0.385, 0.39]);
      [-1, 1].forEach((s) => {
        ball(head, bodyM, [s * 0.275, 0.325, -0.02], [0.135, 0.135, 0.09]);
        ball(head, inner, [s * 0.275, 0.325, 0.045], [0.075, 0.075, 0.045]);
      });
      face(head, { cheeks: true, ey: 0.07 });
      // 동그란 주둥이
      ball(head, cream, [0, -0.075, 0.305], [0.20, 0.155, 0.14]);
      ball(head, glossy('#4b3226', { roughness: 0.25, clearcoat: 0.8 }), [0, -0.005, 0.432], [0.062, 0.046, 0.036]);
      const smile = put(head, new T.TorusGeometry(0.065, 0.014, 8, 16, Math.PI), glossy('#6a4a3a'), [0, -0.085, 0.428], null, [0, 0, Math.PI], false);
      smile.scale.set(1, 0.75, 1);
      g.userData = Object.assign({ head: head, topY: 1.86 }, a);
    },

    fox: function (g, info) {
      const bodyM = glossy('#ff9040', { roughness: 0.4, clearcoat: 0.6 });
      const white = glossy('#fff5e8', { roughness: 0.45, clearcoat: 0.5 });
      const dark = glossy('#4a2d29', { roughness: 0.42, clearcoat: 0.5 });
      baseBody(g, { body: '#ff9040', belly: '#fff5e8', foot: '#4a2d29', footZ: 0.1 }, { bw: 0.345, bh: 0.42, bd: 0.33 });
      const a = arms(g, { body: '#ff9040', armColor: '#ff9040' });
      // 풍성한 꼬리 (흰 끝)
      const tail = new T.Group(); tail.position.set(0, 0.44, -0.3); tail.rotation.x = 0.65; g.add(tail);
      ball(tail, bodyM, [0, 0.02, -0.14], [0.19, 0.19, 0.3]);
      ball(tail, bodyM, [0, 0.03, -0.40], [0.165, 0.165, 0.24]);
      ball(tail, white, [0, 0.03, -0.62], [0.13, 0.13, 0.17]);
      g.userData.tail = tail;
      const head = headGroup(g, 1.02);
      ball(head, bodyM, [0, 0, 0], [0.40, 0.375, 0.385]);
      // 뾰족 귀 + 흰 안쪽 + 어두운 끝
      [-1, 1].forEach((s) => {
        cone(head, bodyM, 0.145, 0.34, [s * 0.235, 0.44, -0.01], [0, 0, -s * 0.26], 16);
        cone(head, dark, 0.075, 0.15, [s * 0.29, 0.575, -0.01], [0, 0, -s * 0.26], 12);
        ball(head, white, [s * 0.235, 0.41, 0.062], [0.068, 0.11, 0.05], [0, 0, -s * 0.26]);
      });
      // 볼 털
      [-1, 1].forEach((s) => ball(head, white, [s * 0.255, -0.115, 0.235], [0.14, 0.105, 0.11]));
      face(head, { cheeks: false, ey: 0.06 });
      ball(head, white, [0, -0.075, 0.33], [0.155, 0.115, 0.145]);
      ball(head, glossy('#3a2420', { roughness: 0.25, clearcoat: 0.8 }), [0, -0.04, 0.485], [0.048, 0.036, 0.032]);
      const smile = put(head, new T.TorusGeometry(0.05, 0.012, 8, 14, Math.PI), dark, [0, -0.1, 0.44], null, [0.2, 0, Math.PI], false);
      smile.scale.set(1, 0.7, 1);
      g.userData = Object.assign({ head: head, topY: 2.05 }, a);
    },

    penguin: function (g, info) {
      const navy = glossy('#33446b', { roughness: 0.32, clearcoat: 0.85 });
      const white = glossy('#fffdf5', { roughness: 0.4, clearcoat: 0.6 });
      const orange = glossy('#ff9a2c', { roughness: 0.36, clearcoat: 0.7 });
      baseBody(g, { body: '#33446b', belly: '#fffdf5', foot: '#ff9a2c', footZ: 0.1 }, { bw: 0.36, bh: 0.46, bd: 0.335, by: 0.5 });
      // 흰 배 크게
      ball(g, white, [0, 0.46, 0.175], [0.285, 0.355, 0.205]);
      // 물갈퀴 발
      [-1, 1].forEach((s) => ball(g, orange, [s * 0.175, 0.07, 0.14], [0.155, 0.055, 0.215]));
      // 날개
      const a = arms(g, { body: '#33446b', armColor: '#33446b', aw: 0.075, ah: 0.225, ad: 0.15, ax: 0.40, ay: 0.58, az: 0.03 });
      a.armL.rotation.z = 0.42; a.armR.rotation.z = -0.42;
      const head = headGroup(g, 1.03);
      ball(head, navy, [0, 0, 0], [0.39, 0.37, 0.38]);
      // 흰 얼굴 하트
      [-1, 1].forEach((s) => ball(head, white, [s * 0.10, -0.045, 0.275], [0.175, 0.185, 0.135]));
      ball(head, white, [0, 0.04, 0.29], [0.10, 0.10, 0.11]);
      face(head, { cheeks: true, ex: 0.142, ey: 0.065, ez: 0.378, eyeScale: [0.058, 0.075, 0.04] });
      // 주황 부리
      cone(head, orange, 0.075, 0.19, [0, -0.06, 0.47], [Math.PI / 2, 0, 0], 16);
      // 머리 위 깃털
      ball(head, navy, [0.02, 0.375, -0.02], [0.07, 0.06, 0.06]);
      // 작은 꼬리
      ball(g, navy, [0, 0.3, -0.35], [0.09, 0.08, 0.08]);
      g.userData = Object.assign({ head: head, topY: 1.88 }, a);
    },

    dino: function (g, info) {
      const green = glossy('#58c97b', { roughness: 0.38, clearcoat: 0.65 });
      const light = glossy('#dff3a6', { roughness: 0.5, clearcoat: 0.35 });
      const spike = glossy('#ffd044', { roughness: 0.35, clearcoat: 0.7 });
      baseBody(g, { body: '#58c97b', belly: '#dff3a6', foot: '#58c97b' }, { bw: 0.36, bh: 0.43, bd: 0.34 });
      ball(g, light, [0, 0.42, 0.20], [0.245, 0.30, 0.17]);
      const a = arms(g, { body: '#58c97b', aw: 0.10, ah: 0.15, ad: 0.11, ax: 0.385, ay: 0.60 });
      // 꼬리 (3단)
      ball(g, green, [0, 0.34, -0.36], [0.17, 0.15, 0.26], [0.25, 0, 0]);
      ball(g, green, [0, 0.27, -0.60], [0.115, 0.105, 0.22], [0.2, 0, 0]);
      ball(g, green, [0, 0.225, -0.80], [0.07, 0.065, 0.17], [0.15, 0, 0]);
      // 등·꼬리 스파이크
      const sp = [[0, 0.95, -0.16, -0.45, 0.10], [0, 0.82, -0.32, -0.85, 0.10], [0, 0.62, -0.40, -1.15, 0.095], [0, 0.46, -0.52, -1.25, 0.085], [0, 0.37, -0.72, -1.35, 0.07]];
      sp.forEach((s) => cone(g, spike, s[4], s[4] * 2.2, [s[0], s[1], s[2]], [s[3], 0, 0], 12));
      const head = headGroup(g, 1.03);
      ball(head, green, [0, 0, 0], [0.40, 0.365, 0.39]);
      // 주둥이
      ball(head, green, [0, -0.065, 0.29], [0.245, 0.185, 0.21]);
      [-1, 1].forEach((s) => ballS(head, glossy('#3b8f58'), [s * 0.062, -0.02, 0.492], [0.018, 0.014, 0.012]));
      face(head, { cheeks: true, ex: 0.172, ey: 0.085, ez: 0.342, eyeScale: [0.062, 0.082, 0.045] });
      const smile = put(head, new T.TorusGeometry(0.085, 0.014, 8, 16, Math.PI), glossy('#2f7a4a'), [0, -0.075, 0.468], null, [0.25, 0, Math.PI], false);
      smile.scale.set(1, 0.62, 1);
      // 머리 위 스파이크 2개
      cone(head, spike, 0.075, 0.17, [0, 0.395, -0.08], [-0.35, 0, 0], 12);
      cone(head, spike, 0.06, 0.13, [0, 0.36, -0.26], [-0.8, 0, 0], 12);
      // 볼 주름 살짝
      g.userData = Object.assign({ head: head, topY: 1.92 }, a);
    },

    dog: function (g, info) {
      const tan = glossy('#f2c68d', { roughness: 0.5, clearcoat: 0.4 });
      const cream = glossy('#fff3dd', { roughness: 0.5, clearcoat: 0.35 });
      const brown = glossy('#8a5a34', { roughness: 0.5, clearcoat: 0.4 });
      baseBody(g, { body: '#f2c68d', belly: '#fff3dd', foot: '#fff3dd' }, { bw: 0.36, bh: 0.42, bd: 0.34 });
      const a = arms(g, { body: '#f2c68d' });
      // 씰룩거리는 꼬리
      const tail = new T.Group(); tail.position.set(0, 0.55, -0.30); tail.rotation.x = 0.75; g.add(tail);
      ball(tail, tan, [0, 0.1, -0.10], [0.075, 0.075, 0.20]);
      ball(tail, cream, [0, 0.2, -0.24], [0.065, 0.065, 0.10]);
      g.userData.tail = tail;
      const head = headGroup(g, 1.02);
      ball(head, tan, [0, 0, 0], [0.40, 0.38, 0.385]);
      // 눈 주위 갈색 패치 (한쪽)
      ball(head, brown, [0.165, 0.045, 0.322], [0.118, 0.135, 0.085], [0, 0.25, -0.15]);
      // 축 처진 귀
      [-1, 1].forEach((s) => ball(head, brown, [s * 0.35, 0.125, 0.02], [0.105, 0.235, 0.075], [0.05, 0, s * 0.34]));
      face(head, { cheeks: true, ey: 0.06 });
      ball(head, cream, [0, -0.085, 0.325], [0.175, 0.13, 0.135]);
      ball(head, glossy('#4a3126', { roughness: 0.24, clearcoat: 0.8 }), [0, -0.03, 0.442], [0.058, 0.048, 0.036]);
      // 혀
      ball(head, glossy('#ff8fa5', { roughness: 0.4 }), [0, -0.155, 0.405], [0.042, 0.058, 0.03], [0.35, 0, 0]);
      g.userData = Object.assign({ head: head, topY: 1.9 }, a);
    },

    cat: function (g, info) {
      const cream = glossy('#f6ead9', { roughness: 0.46, clearcoat: 0.5 });
      const caramel = glossy('#d99757', { roughness: 0.44, clearcoat: 0.55 });
      const pink = glossy('#ffb1c4', { roughness: 0.45 });
      baseBody(g, { body: '#f6ead9', belly: '#fffaf0', foot: '#fffaf0' }, { bw: 0.35, bh: 0.425, bd: 0.335 });
      const a = arms(g, { body: '#f6ead9' });
      // 길게 말린 꼬리
      const tail = new T.Group(); tail.position.set(0, 0.38, -0.32); g.add(tail);
      ball(tail, caramel, [0, 0.02, -0.12], [0.08, 0.08, 0.17], [0.5, 0, 0]);
      ball(tail, caramel, [0.03, 0.22, -0.26], [0.072, 0.072, 0.16], [1.05, 0, 0]);
      ball(tail, caramel, [0.05, 0.44, -0.30], [0.065, 0.10, 0.07], [1.3, 0, 0]);
      ball(tail, caramel, [0.06, 0.60, -0.24], [0.058, 0.09, 0.062], [0.85, 0, 0]);
      g.userData.tail = tail;
      const head = headGroup(g, 1.02);
      ball(head, cream, [0, 0, 0], [0.40, 0.37, 0.385]);
      // 뾰족 귀 + 핑크 안쪽
      [-1, 1].forEach((s) => {
        cone(head, caramel, 0.15, 0.32, [s * 0.235, 0.425, -0.005], [0, 0, -s * 0.24], 16);
        cone(head, pink, 0.085, 0.2, [s * 0.228, 0.435, 0.05], [0, 0, -s * 0.24], 12);
      });
      // 이마 줄무늬
      [[-0.10, 0.305, 0.13], [0, 0.335, 0.155], [0.10, 0.305, 0.13]].forEach((s) => ball(head, caramel, [s[0], s[1], s[2]], [0.035, 0.05, 0.02], null));
      face(head, { cheeks: true, ey: 0.065, eyeScale: [0.068, 0.088, 0.045] });
      ball(head, cream, [0, -0.085, 0.32], [0.16, 0.115, 0.125]);
      ball(head, pink, [0, -0.035, 0.432], [0.038, 0.028, 0.028]);
      const smile = put(head, new T.TorusGeometry(0.045, 0.011, 8, 14, Math.PI), glossy('#7a5a48'), [0, -0.068, 0.432], null, [0.15, 0, Math.PI], false);
      smile.scale.set(1, 0.65, 1);
      // 수염
      const whisk = new T.MeshBasicMaterial({ color: 0xffffff });
      [-1, 1].forEach((s) => {
        [[-0.015, 0.03], [0.0, 0.0], [0.015, -0.03]].forEach((o) => {
          P3.between(head, [s * 0.13, -0.07 + o[0], 0.40], [s * 0.40, -0.06 + o[1] * 2.2, 0.31], 0.008, 0.008, whisk, 6).castShadow = false;
        });
      });
      g.userData = Object.assign({ head: head, topY: 2.0 }, a);
    },

    panda: function (g, info) {
      const white = glossy('#fffdf8', { roughness: 0.44, clearcoat: 0.55 });
      const black = glossy('#302c38', { roughness: 0.36, clearcoat: 0.72 });
      baseBody(g, { body: '#fffdf8', belly: '#ffffff', foot: '#302c38', footZ: 0.1 }, { bw: 0.375, bh: 0.44, bd: 0.355 });
      // 어깨 검은 띠
      ball(g, black, [0, 0.79, 0.0], [0.345, 0.13, 0.31]);
      const a = arms(g, { body: '#fffdf8', armColor: '#302c38' });
      ball(g, white, [0, 0.42, -0.35], [0.115, 0.115, 0.09]);
      const head = headGroup(g, 1.02);
      ball(head, white, [0, 0, 0], [0.405, 0.385, 0.39]);
      [-1, 1].forEach((s) => ball(head, black, [s * 0.275, 0.33, -0.02], [0.135, 0.135, 0.095]));
      // 눈 패치 (기울어진 타원)
      [-1, 1].forEach((s) => ball(head, black, [s * 0.155, 0.045, 0.322], [0.12, 0.148, 0.085], [0, s * 0.22, -s * 0.42]));
      face(head, { cheeks: true, ex: 0.150, ey: 0.052, ez: 0.382, eyeScale: [0.05, 0.064, 0.035] });
      ball(head, white, [0, -0.075, 0.315], [0.175, 0.13, 0.13]);
      ball(head, glossy('#24202c', { roughness: 0.24, clearcoat: 0.85 }), [0, -0.02, 0.432], [0.058, 0.045, 0.034]);
      const smile = put(head, new T.TorusGeometry(0.06, 0.013, 8, 16, Math.PI), glossy('#2f2b38'), [0, -0.09, 0.425], null, [0.1, 0, Math.PI], false);
      smile.scale.set(1, 0.7, 1);
      g.userData = Object.assign({ head: head, topY: 1.86 }, a);
    }
  };

  P3.animalInfo = function (kind) {
    return P3.ANIMALS.find((a) => a.id === kind) || P3.ANIMALS[0];
  };

  P3.makeAnimal = function (kind, opts) {
    opts = opts || {};
    const info = P3.animalInfo(kind);
    const g = new T.Group();
    g.name = 'animal:' + info.id;
    BUILD[info.id](g, info);
    if (opts.collar !== false) g.userData.collarMesh = collar(g, opts.collar || info.scarf);
    if (opts.scale) g.scale.setScalar(opts.scale);
    g.userData.kind = info.id;
    return g;
  };

  /* 동물 팔 흔들기: a = 0 아래, PI/2 옆으로, PI 위로 */
  P3.posePaw = function (animal, side, a, fwd) {
    const u = animal.userData;
    const arm = side === 'L' ? u.armL : u.armR;
    if (!arm) return;
    const sgn = side === 'L' ? -1 : 1;
    a = a || 0;
    const sh = u.shoulder || [0.395, 0.64, 0.05];
    const R = 0.17;
    arm.position.set(sgn * sh[0] + sgn * Math.sin(a) * R, sh[1] - Math.cos(a) * R, sh[2] + (fwd || 0));
    arm.rotation.z = -sgn * a * 0.6;
  };

  /* 만세! */
  P3.cheer = function (animal, amt) {
    const a = amt == null ? 2.55 : amt;
    P3.posePaw(animal, 'L', a); P3.posePaw(animal, 'R', a);
  };

  window.P3 = P3;
})();
