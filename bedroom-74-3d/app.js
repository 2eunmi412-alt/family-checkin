/* 74타입 안방 · 지금 + B형 4안 3D 모션 뷰어 — Three.js r160 (로컬 three.global.js), 외부 요청 0건
   좌표: 도면 mm 그대로(plan x=동쪽+, plan y=남쪽+) → world X=(x-2370)/1000, Z=(y-1632.5)/1000, Y 위 */
(function () {
  'use strict';
  const T = THREE;
  const D = window.BEDROOM_DATA;
  const C = D.constants;
  const MM = 0.001;
  const CX = 2370, CY = 1632.5;
  const wx = (mm) => (mm - CX) * MM;
  const wz = (mm) => (mm - CY) * MM;
  const rad = (d) => d * Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const normAngle = (a) => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
  const fmt = (n) => Number(n).toLocaleString('ko-KR');

  // ------------------------------------------------------------------ renderer
  const canvas = document.getElementById('cv');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    const err = document.getElementById('err');
    err.style.display = 'block';
    err.textContent = '이 브라우저에서는 3D(WebGL2)를 켤 수 없어요. 크롬·삼성 인터넷 최신 버전에서 다시 열어 주세요.';
    document.getElementById('loading').classList.add('hide');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.05, 90);

  // ------------------------------------------------------------------ lights
  scene.add(new T.HemisphereLight(0xfff6e6, 0xcbb392, 1.05));
  const sun = new T.DirectionalLight(0xfff0d8, 1.75);
  sun.position.set(-3.4, 8.2, -3.0);
  sun.target.position.set(0.25, 0, 0.15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -6.5; sun.shadow.camera.right = 6.5;
  sun.shadow.camera.top = 6.5; sun.shadow.camera.bottom = -6.5;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 24;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  const fill = new T.DirectionalLight(0xffe9d6, 0.5);
  fill.position.set(5.5, 5.0, 5.5);
  scene.add(fill);

  // ------------------------------------------------------------------ materials
  const wallMat = new T.MeshStandardMaterial({ color: '#F4E4CD', roughness: 0.95, side: T.FrontSide });
  const wallMatB = new T.MeshStandardMaterial({ color: '#F8EBD9', roughness: 0.95, side: T.FrontSide });
  const wallMatBath = new T.MeshStandardMaterial({ color: '#E6EEF1', roughness: 0.9, side: T.FrontSide });
  const capMat = new T.MeshStandardMaterial({ color: '#C9A06F', roughness: 0.85 });
  const sillMat = new T.MeshStandardMaterial({ color: '#EAD3AC', roughness: 0.8 });
  const glassMat = new T.MeshStandardMaterial({ color: '#CDE9F5', transparent: true, opacity: 0.34, roughness: 0.12, side: T.FrontSide, depthWrite: false });
  const frameMat = new T.MeshStandardMaterial({ color: '#FBF6EC', roughness: 0.7 });
  const doorMat = new T.MeshStandardMaterial({ color: '#D9A86C', roughness: 0.78 });
  const sheerMat = new T.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.24, roughness: 0.9, side: T.FrontSide, depthWrite: false });

  const M = (color, opt) => new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.84, metalness: 0.02 }, opt || {}));

  function addBox(parent, w, h, d, material, x, y, z) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function addCyl(parent, rt, rb, h, seg, material, x, y, z) {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function addSphere(parent, r, ws, hs, material, x, y, z) {
    const m = new T.Mesh(new T.SphereGeometry(r, ws || 16, hs || 12), material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }

  // ------------------------------------------------------------------ textures
  function plankTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const rows = 8, rh = 512 / rows;
    const tones = ['#F8EDD8', '#F4E7CE', '#F6EAD2', '#F3E5CB'];
    for (let r = 0; r < rows; r++) {
      g.fillStyle = tones[r % 4]; g.fillRect(0, r * rh, 512, rh);
      g.fillStyle = 'rgba(190,150,100,.28)'; g.fillRect(0, r * rh, 512, 3);
      const off = (r % 2 ? 150 : 400);
      for (let k = 0; k < 2; k++) {
        const x = (off + k * 256 + r * 41) % 512;
        g.fillStyle = 'rgba(190,150,100,.15)'; g.fillRect(x, r * rh, 2, rh);
      }
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function hatchTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#F6E8CE'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#E6D1AC'; g.lineWidth = 14;
    for (let i = -256; i < 512; i += 56) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function tileTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#DDEBF3'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#C7DCE9';
    for (let i = 0; i <= 256; i += 64) { g.fillRect(i - 3, 0, 6, 256); g.fillRect(0, i - 3, 256, 6); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function matTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#FBF0DA'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#ECD9B6'; g.lineWidth = 6;
    for (let i = 1; i < 3; i++) {
      g.beginPath(); g.moveTo(512 * i / 3, 0); g.lineTo(512 * i / 3, 512); g.stroke();
      g.beginPath(); g.moveTo(0, 512 * i / 3); g.lineTo(512, 512 * i / 3); g.stroke();
    }
    g.strokeStyle = '#E4CFA8'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 502);
    g.strokeStyle = 'rgba(210,185,140,.35)'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(30, 60 + i * 80); g.lineTo(482, 60 + i * 80); g.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  // ------------------------------------------------------------------ room shell
  const room = new T.Group(); scene.add(room);
  const WALL_H = 2.45;

  (function floors() {
    const pt = plankTexture(); pt.repeat.set(4.74 / 1.5, 3.265 / 1.5);
    const fl = new T.Mesh(new T.BoxGeometry(4.74, 0.08, 3.265), new T.MeshStandardMaterial({ map: pt, roughness: 0.88 }));
    fl.position.set(0, -0.04, 0); fl.receiveShadow = true; fl.castShadow = true; room.add(fl);

    const ht = hatchTexture(); ht.repeat.set(2.97 / 0.9, 2.597 / 0.9);
    const betaFloor = new T.Mesh(new T.PlaneGeometry(2.97, 2.597), new T.MeshStandardMaterial({ map: ht, roughness: 0.95 }));
    betaFloor.rotation.x = -Math.PI / 2; betaFloor.position.set(wx(1485), 0.002, wz(-1455.5)); betaFloor.receiveShadow = true; room.add(betaFloor);

    const tt = tileTexture(); tt.repeat.set(1.63 / 0.7, 2.203 / 0.7);
    const bathFloor = new T.Mesh(new T.PlaneGeometry(1.63, 2.203), new T.MeshStandardMaterial({ map: tt, roughness: 0.85 }));
    bathFloor.rotation.x = -Math.PI / 2; bathFloor.position.set(wx(3925), 0.002, wz(-1258.5)); bathFloor.receiveShadow = true; room.add(bathFloor);

    // 발코니 바닥 + 유리 난간
    addBox(room, 1.652, 0.06, 1.30, M('#DCE9EF', { roughness: 0.8 }), wx(3914), -0.03, wz(3915));
    const rail = new T.Mesh(new T.BoxGeometry(1.652, 0.92, 0.025), glassMat);
    rail.position.set(wx(3914), 0.46, wz(4560)); room.add(rail);
    addBox(room, 1.66, 0.04, 0.05, frameMat, wx(3914), 0.94, wz(4560));

    const ground = new T.Mesh(new T.CircleGeometry(9.5, 64), new T.MeshStandardMaterial({ color: '#F1DFC4', roughness: 1.0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0.2, -0.086, -0.3); ground.receiveShadow = true; room.add(ground);
  })();

  // walls
  const gWest = new T.Group(), gEast = new T.Group(), gSouth = new T.Group();
  room.add(gWest, gEast, gSouth);

  function wallFace(x0, y0, x1, y1, face, h0, h1, material) {
    h0 = h0 || 0; h1 = (h1 === undefined) ? WALL_H : h1;
    const len = Math.hypot(x1 - x0, y1 - y0) * MM;
    const m = new T.Mesh(new T.PlaneGeometry(len, h1 - h0), material || wallMat);
    m.position.set(wx((x0 + x1) / 2), (h0 + h1) / 2, wz((y0 + y1) / 2));
    const dirs = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };
    const d = dirs[face];
    m.rotation.y = Math.atan2(d[0], d[1]);
    m.receiveShadow = true; room.add(m); return m;
  }
  function wallCap(x0, y0, x1, y1, yTop, out, thick, material, parent) {
    thick = thick || 0.12; out = out || [0, 0];
    const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    const len = (horiz ? Math.abs(x1 - x0) : Math.abs(y1 - y0)) * MM + thick;
    const m = new T.Mesh(new T.BoxGeometry(horiz ? len : thick, 0.04, horiz ? thick : len), material || capMat);
    m.position.set(wx((x0 + x1) / 2 + out[0] * thick * 500), yTop + 0.02, wz((y0 + y1) / 2 + out[1] * thick * 500));
    m.castShadow = false; m.receiveShadow = true;
    (parent || room).add(m); return m;
  }

  (function walls() {
    // 서쪽 벽 (창문 1035~2184)
    wallFace(0, 0, 0, 1035, 'E', 0, WALL_H);
    wallFace(0, 1035, 0, 2184, 'E', 0, 0.85);
    wallFace(0, 1035, 0, 2184, 'E', 2.10, WALL_H);
    wallFace(0, 2184, 0, 3265, 'E', 0, WALL_H);
    wallCap(0, 0, 0, 1035, WALL_H, [-1, 0], 0.12, null, gWest);
    wallCap(0, 1035, 0, 2184, WALL_H, [-1, 0], 0.12, null, gWest);
    wallCap(0, 2184, 0, 3265, WALL_H, [-1, 0], 0.12, null, gWest);
    wallCap(0, 1035, 0, 2184, 0.85, [-1, 0], 0.17, sillMat, gWest);
    // 베타 서쪽 벽
    wallFace(0, -2754, 0, -2006, 'E', 0, WALL_H, wallMatB);
    wallFace(0, -2006, 0, -866, 'E', 0, 0.85, wallMatB);
    wallFace(0, -2006, 0, -866, 'E', 2.10, WALL_H, wallMatB);
    wallFace(0, -866, 0, -157, 'E', 0, WALL_H, wallMatB);
    wallCap(0, -2754, 0, -157, WALL_H, [-1, 0], 0.12, null, gWest);
    wallCap(0, -2006, 0, -866, 0.85, [-1, 0], 0.17, sillMat, gWest);

    // 북쪽: 분할벽(0~1950) + 욕실 남쪽 벽(2950~4740)
    wallFace(0, 0, 1950, 0, 'S', 0, WALL_H);
    wallCap(0, 0, 1950, 0, WALL_H, [0, -1]);
    wallFace(2950, 0, 4740, 0, 'S', 0, WALL_H);
    wallCap(2950, 0, 4740, 0, WALL_H, [0, -1]);
    wallFace(0, -157, 1950, -157, 'N', 0, WALL_H, wallMatB);
    wallFace(3110, -157, 4740, -157, 'N', 0, WALL_H, wallMatBath);
    wallFace(0, -2754, 2596, -2754, 'S', 0, WALL_H, wallMatB);
    wallCap(0, -2754, 2596, -2754, WALL_H, [0, -1]);
    wallFace(3110, -2360, 4740, -2360, 'S', 0, WALL_H, wallMatBath);
    wallCap(3110, -2360, 4740, -2360, WALL_H, [0, -1]);
    wallFace(3110, -2360, 3110, -905, 'E', 0, WALL_H, wallMatBath);
    wallFace(3110, -905, 3110, -157, 'E', 2.05, WALL_H, wallMatBath);
    wallFace(2970, -2360, 2970, -157, 'W', 0, WALL_H, wallMatB);
    wallCap(3040, -2360, 3040, -157, WALL_H, [0, 0], 0.15);
    wallFace(4740, -2360, 4740, -157, 'W', 0, WALL_H, wallMatBath);
    wallCap(4740, -2360, 4740, -157, WALL_H, [1, 0]);

    // 동쪽 벽: 문 20~984(높이 2.06), 아래 984~3265
    wallFace(4740, 0, 4740, 20, 'W', 0, WALL_H);
    wallFace(4740, 20, 4740, 984, 'W', 2.06, WALL_H);
    wallFace(4740, 984, 4740, 3265, 'W', 0, WALL_H);
    wallCap(4740, 20, 4740, 984, WALL_H, [1, 0], 0.12, null, gEast);
    wallCap(4740, 984, 4740, 3265, WALL_H, [1, 0], 0.12, null, gEast);

    // 남쪽 벽: 실외기실 벽 0~3088, 발코니 개구부 3088~4524(높이 2.20), 기둥 4524~4740
    wallFace(0, 3265, 3088, 3265, 'N', 0, WALL_H);
    wallFace(3088, 3265, 4524, 3265, 'N', 2.20, WALL_H);
    wallFace(4524, 3265, 4740, 3265, 'N', 0, WALL_H);
    wallCap(0, 3265, 3088, 3265, WALL_H, [0, 1], 0.12, null, gSouth);
    wallCap(3088, 3265, 4524, 3265, WALL_H, [0, 1], 0.12, null, gSouth);
    wallCap(4524, 3265, 4740, 3265, WALL_H, [0, 1], 0.12, null, gSouth);
  })();

  // --- 창문 (서쪽)
  function windowUnit(parent, z0mm, z1mm, sill, head) {
    const zc = (z0mm + z1mm) / 2, len = Math.abs(z1mm - z0mm) * MM;
    const h = head - sill, yc = (sill + head) / 2;
    const g = new T.Mesh(new T.PlaneGeometry(len, h), glassMat);
    g.position.set(wx(0) + 0.03, yc, wz(zc)); g.rotation.y = Math.PI / 2; parent.add(g);
    const fx = wx(0) + 0.02;
    addBox(parent, 0.12, 0.05, len + 0.1, frameMat, fx, head - 0.025, wz(zc));
    addBox(parent, 0.12, 0.05, len + 0.1, frameMat, fx, sill + 0.025, wz(zc));
    addBox(parent, 0.12, h + 0.05, 0.055, frameMat, fx, yc, wz(z0mm));
    addBox(parent, 0.12, h + 0.05, 0.055, frameMat, fx, yc, wz(z1mm));
    addBox(parent, 0.07, h, 0.04, frameMat, fx, yc, wz(zc));
  }
  windowUnit(gWest, 1035, 2184, 0.85, 2.10);
  windowUnit(gWest, -2006, -866, 0.85, 2.10);

  // --- 동쪽 문 + 열린 문짝
  (function doorUnit() {
    const fx = wx(4740) + 0.055;
    addBox(gEast, 0.17, 2.10, 0.055, frameMat, fx, 1.05, wz(20 + 27));
    addBox(gEast, 0.17, 2.10, 0.055, frameMat, fx, 1.05, wz(984 - 27));
    addBox(gEast, 0.17, 0.06, 1.02, frameMat, fx, 2.085, wz(502));
    addBox(gEast, 0.90, 2.04, 0.045, doorMat, wx(4290), 1.02, wz(20) + 0.035);
    addBox(gEast, 0.05, 0.16, 0.03, M('#8A6B4C', { roughness: 0.4, metalness: 0.5 }), wx(3885), 1.02, wz(20) + 0.075);
  })();

  // --- 발코니 슬라이딩 유리문 + 커튼(회색 + 시어)
  (function balconyUnit() {
    const zc = wz(3265) - 0.03;
    addBox(gSouth, 0.055, 2.20, 0.14, frameMat, wx(3088 + 28), 1.10, zc);
    addBox(gSouth, 0.055, 2.20, 0.14, frameMat, wx(4524 - 28), 1.10, zc);
    addBox(gSouth, 1.44, 0.06, 0.14, frameMat, wx(3806), 2.17, zc);
    addBox(gSouth, 1.44, 0.04, 0.14, frameMat, wx(3806), 0.02, zc);
    addBox(gSouth, 0.06, 2.20, 0.12, frameMat, wx(3806), 1.10, zc);
    const g1 = new T.Mesh(new T.PlaneGeometry(0.68, 2.10), glassMat); g1.position.set(wx(3447), 1.11, zc + 0.01); g1.rotation.y = Math.PI; gSouth.add(g1);
    const g2 = new T.Mesh(new T.PlaneGeometry(0.68, 2.10), glassMat); g2.position.set(wx(4165), 1.11, zc + 0.01); g2.rotation.y = Math.PI; gSouth.add(g2);
    // 커튼: 회색 양쪽 패널 + 흰 시어
    const drape = M('#BDB5AA', { roughness: 0.95 });
    addBox(gSouth, 0.30, 2.32, 0.07, drape, wx(3088 + 150), 1.17, wz(3265) - 0.075);
    addBox(gSouth, 0.30, 2.32, 0.07, drape, wx(4524 - 150), 1.17, wz(3265) - 0.075);
    addBox(gSouth, 1.46, 0.04, 0.05, M('#E9E4DB', { roughness: 0.8 }), wx(3806), 2.36, wz(3265) - 0.075);
    const sheer = new T.Mesh(new T.PlaneGeometry(1.34, 2.30), sheerMat);
    sheer.position.set(wx(3806), 1.18, wz(3265) - 0.06); sheer.rotation.y = Math.PI; gSouth.add(sheer);
  })();

  // --- 베타 통로 커튼(흰색)
  (function betaCurtain() {
    const cm = M('#F1ECE4', { roughness: 0.95 });
    const p1 = addBox(room, 0.74, 2.28, 0.05, cm, wx(1950 + 370), 1.16, wz(-95));
    const p2 = addBox(room, 0.18, 2.28, 0.05, cm, wx(2950 - 90), 1.16, wz(-95));
    addBox(room, 1.02, 0.035, 0.035, M('#CFC5B4', { roughness: 0.6 }), wx(2450), 2.32, wz(-95));
  })();

  // ------------------------------------------------------------------ furniture builders
  function rng(seed) { let s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function finish(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }

  function buildShelf(seed) {
    const g = new T.Group();
    const white = M('#FCF9F2', { roughness: 0.72 });
    const cream = M('#F0E4CE', { roughness: 0.85 });
    addBox(g, 0.445, 0.05, 0.445, white, 0, 0.025, 0);
    addBox(g, 0.07, 1.20, 0.07, cream, 0, 0.65, 0);
    addBox(g, 0.45, 0.028, 0.45, white, 0, 1.286, 0);
    const tiers = [0.14, 0.44, 0.74, 1.04];
    const cols = ['#F6A9A0', '#F7C77E', '#A8D5B5', '#9EC4E6', '#C9B2E4', '#F4E2A1', '#F29E77', '#8FD0CE', '#E8B7C8', '#B9D6A0'];
    const r = rng(seed);
    tiers.forEach(function (ty) {
      addBox(g, 0.45, 0.026, 0.45, white, 0, ty, 0);
      addBox(g, 0.45, 0.20, 0.016, white, 0, ty + 0.115, 0);
      addBox(g, 0.016, 0.20, 0.45, white, 0, ty + 0.115, 0);
      [[-0.112, -0.112], [0.112, -0.112], [-0.112, 0.112], [0.112, 0.112]].forEach(function (q) {
        if (r() < 0.26) return;
        const n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          const bw = 0.022 + r() * 0.013, bh = 0.145 + r() * 0.035, bd = 0.115 + r() * 0.02;
          addBox(g, bw, bh, bd, M(cols[Math.floor(r() * cols.length)], { roughness: 0.8 }), q[0] - 0.098 + i * 0.036, ty + 0.013 + bh / 2, q[1] + (r() - 0.5) * 0.012);
        }
      });
    });
    return finish(g);
  }

  function buildKitchen() {
    const g = new T.Group();
    const wood = M('#E7C390', { roughness: 0.82 });
    const woodL = M('#F4E1C0', { roughness: 0.84 });
    const woodD = M('#DDB37B', { roughness: 0.84 });
    const white = M('#FFF9EF', { roughness: 0.68 });
    const steel = M('#B9C3C9', { roughness: 0.4, metalness: 0.55 });
    const dark = M('#5C4738', { roughness: 0.55 });
    const knobM = M('#EF9A63', { roughness: 0.6 });
    addBox(g, 0.70, 0.05, 0.36, woodL, 0, 0.035, 0);
    addBox(g, 0.70, 0.50, 0.36, wood, 0, 0.33, -0.01);
    addBox(g, 0.72, 0.04, 0.40, woodL, 0, 0.60, 0);
    addBox(g, 0.34, 0.30, 0.024, white, -0.15, 0.285, 0.172);
    addBox(g, 0.24, 0.16, 0.02, dark, -0.15, 0.315, 0.186);
    addBox(g, 0.30, 0.024, 0.03, steel, -0.15, 0.468, 0.196);
    addBox(g, 0.28, 0.20, 0.024, woodD, 0.18, 0.415, 0.172);
    addBox(g, 0.28, 0.21, 0.024, woodD, 0.18, 0.185, 0.172);
    addBox(g, 0.16, 0.03, 0.03, knobM, 0.18, 0.44, 0.196);
    addBox(g, 0.16, 0.03, 0.03, knobM, 0.18, 0.21, 0.196);
    addBox(g, 0.26, 0.02, 0.20, white, -0.17, 0.628, 0.04);
    addBox(g, 0.20, 0.014, 0.14, M('#D7E3EA', { roughness: 0.6 }), -0.17, 0.640, 0.04);
    addCyl(g, 0.013, 0.013, 0.16, 10, steel, -0.17, 0.70, -0.065);
    addBox(g, 0.026, 0.026, 0.13, steel, -0.17, 0.775, -0.015);
    addBox(g, 0.03, 0.05, 0.02, steel, -0.17, 0.752, 0.042);
    addCyl(g, 0.07, 0.07, 0.014, 20, dark, 0.10, 0.632, 0.03);
    addCyl(g, 0.07, 0.07, 0.014, 20, dark, 0.25, 0.632, 0.03);
    addCyl(g, 0.032, 0.032, 0.018, 16, steel, 0.10, 0.636, 0.03);
    addCyl(g, 0.032, 0.032, 0.018, 16, steel, 0.25, 0.636, 0.03);
    addBox(g, 0.72, 0.47, 0.03, wood, 0, 0.855, -0.185);
    addBox(g, 0.72, 0.03, 0.15, woodL, 0, 1.075, -0.125);
    addBox(g, 0.72, 0.026, 0.13, woodL, 0, 0.845, -0.135);
    addBox(g, 0.03, 0.47, 0.15, wood, -0.345, 0.855, -0.125);
    addBox(g, 0.03, 0.47, 0.15, wood, 0.345, 0.855, -0.125);
    ['#F28B82', '#9ED0B0', '#9CC3E4'].forEach(function (col, i) { addCyl(g, 0.032, 0.026, 0.07, 12, M(col, { roughness: 0.6 }), -0.2 + i * 0.2, 1.015, -0.10); });
    return finish(g);
  }

  function buildDesk() {
    const g = new T.Group();
    const blue = M('#A9C9DE', { roughness: 0.72 });
    const blueD = M('#8FB6D0', { roughness: 0.74 });
    const blueL = M('#C3DCEB', { roughness: 0.72 });
    const white = M('#F7F3EC', { roughness: 0.7 });
    addBox(g, 0.80, 0.03, 0.44, blue, 0, 0.715, 0.09);
    addBox(g, 0.80, 0.15, 0.20, blueD, 0, 0.63, -0.215);
    addBox(g, 0.026, 0.125, 0.19, white, -0.135, 0.632, -0.215);
    addBox(g, 0.026, 0.125, 0.19, white, 0.135, 0.632, -0.215);
    addBox(g, 0.024, 0.125, 0.19, white, 0, 0.632, -0.215);
    addBox(g, 0.78, 0.08, 0.035, white, 0, 0.765, -0.292);
    addBox(g, 0.72, 0.06, 0.34, white, 0, 0.668, -0.02);
    [[-0.345, 0.25], [0.345, 0.25], [-0.345, -0.25], [0.345, -0.25]].forEach(function (p) { addBox(g, 0.046, 0.70, 0.046, white, p[0], 0.35, p[1]); });
    addBox(g, 0.038, 0.03, 0.50, white, -0.345, 0.15, 0);
    addBox(g, 0.038, 0.03, 0.50, white, 0.345, 0.15, 0);
    addBox(g, 0.69, 0.03, 0.038, white, 0, 0.15, -0.25);
    addCyl(g, 0.045, 0.04, 0.10, 14, M('#F6C2A8', { roughness: 0.6 }), -0.30, 0.78, -0.05);
    addBox(g, 0.22, 0.012, 0.30, M('#FFFDF7', { roughness: 0.8 }), 0.16, 0.736, 0.10);
    addBox(g, 0.22, 0.008, 0.30, M('#F8D98A', { roughness: 0.8 }), 0.16, 0.728, 0.10);
    // 스툴
    const ch = new T.Group(); ch.position.set(0, 0, 0.475); g.add(ch);
    addCyl(ch, 0.155, 0.155, 0.04, 24, blueL, 0, 0.325, 0);
    addCyl(ch, 0.16, 0.14, 0.025, 24, white, 0, 0.30, 0);
    [[-0.10, -0.10], [0.10, -0.10], [-0.10, 0.10], [0.10, 0.10]].forEach(function (p) {
      const l = addCyl(ch, 0.017, 0.014, 0.30, 10, white, p[0] * 1.25, 0.15, p[1] * 1.25);
      l.rotation.z = -p[0] * 1.4; l.rotation.x = p[1] * 1.4;
    });
    return finish(g);
  }

  function buildFridge() {   // 작은 화이트 냉장고 30×30×68
    const g = new T.Group();
    const white = M('#FFFDF8', { roughness: 0.6 });
    const trim = M('#EFE8DB', { roughness: 0.7 });
    const handle = M('#CFC5B4', { roughness: 0.5 });
    addBox(g, 0.29, 0.62, 0.29, white, 0, 0.35, 0);
    addBox(g, 0.292, 0.022, 0.292, trim, 0, 0.671, 0);
    addBox(g, 0.29, 0.012, 0.014, handle, 0, 0.50, 0.148);
    addBox(g, 0.022, 0.10, 0.022, handle, 0.105, 0.565, 0.156);
    addBox(g, 0.022, 0.17, 0.022, handle, 0.105, 0.30, 0.156);
    addBox(g, 0.05, 0.05, 0.008, M('#F6B2BE', { roughness: 0.6 }), -0.06, 0.60, 0.148);
    addBox(g, 0.045, 0.045, 0.008, M('#9CC3E4', { roughness: 0.6 }), -0.06, 0.52, 0.148);
    [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]].forEach(function (p) { addCyl(g, 0.016, 0.016, 0.04, 10, trim, p[0], 0.02, p[1]); });
    return finish(g);
  }

  function buildDrawer() {   // 화이트 3단 슬림 서랍장 30(폭)×40(깊이)×90
    const g = new T.Group();
    const white = M('#FFFDF8', { roughness: 0.7 });
    const front = M('#FBF7EF', { roughness: 0.62 });
    const trim = M('#ECE4D4', { roughness: 0.75 });
    const handle = M('#D9CDB6', { roughness: 0.6 });
    addBox(g, 0.29, 0.84, 0.385, trim, 0, 0.45, 0);
    [0.72, 0.47, 0.22].forEach(function (y) {
      addBox(g, 0.265, 0.225, 0.022, front, 0, y, 0.196);
      addBox(g, 0.14, 0.018, 0.02, handle, 0, y + 0.085, 0.21);
    });
    addBox(g, 0.30, 0.035, 0.40, white, 0, 0.885, 0);
    addBox(g, 0.16, 0.06, 0.14, M('#F6C2A8', { roughness: 0.7 }), -0.04, 0.93, 0.02);   // 위에 올린 작은 바구니
    return finish(g);
  }

  function buildTrolley() {  // 화이트 좁은 트롤리 21(폭)×36(깊이)×80
    const g = new T.Group();
    const white = M('#FBF7EF', { roughness: 0.7 });
    const frame = M('#EFE8DB', { roughness: 0.6 });
    [0.07, 0.33, 0.59].forEach(function (y) { addBox(g, 0.21, 0.03, 0.36, white, 0, y, 0); });
    [[-0.092, -0.165], [0.092, -0.165], [-0.092, 0.165], [0.092, 0.165]].forEach(function (p) { addBox(g, 0.022, 0.78, 0.022, frame, p[0], 0.39, p[1]); });
    addBox(g, 0.21, 0.03, 0.36, frame, 0, 0.775, 0);
    const papers = ['#FFF6DC', '#F4C6B8', '#CFE3F2', '#E3D6F2'];
    for (let i = 0; i < 4; i++) {
      const b = addBox(g, 0.03, 0.28 + (i % 2) * 0.04, 0.24, M(papers[i], { roughness: 0.85 }), -0.07 + i * 0.045, 0.47, 0.02);
      b.rotation.x = -0.12 + i * 0.07;
    }
    addBox(g, 0.16, 0.10, 0.24, M('#FFF1E4', { roughness: 0.85 }), 0, 0.125, 0.0);
    return finish(g);
  }

  function buildConsole() {  // 화이트 벽난로 콘솔 84×23×85 (+ 꽃병·레고)
    const g = new T.Group();
    const white = M('#FFFDF8', { roughness: 0.72 });
    const topM = M('#FBF7EF', { roughness: 0.65 });
    addBox(g, 0.84, 0.80, 0.23, white, 0, 0.40, 0);
    addBox(g, 0.86, 0.04, 0.25, topM, 0, 0.82, 0);
    addBox(g, 0.36, 0.30, 0.02, M('#EFE9DD', { roughness: 0.7 }), 0, 0.28, 0.118);
    addBox(g, 0.26, 0.22, 0.016, M('#7A6B5A', { roughness: 0.8 }), 0, 0.24, 0.128);
    // 꽃병 + 노란 꽃
    addCyl(g, 0.05, 0.07, 0.16, 16, M('#E9E2D5', { roughness: 0.4 }), -0.24, 0.92, 0.0);
    [-0.32, -0.24, -0.16].forEach(function (fx, i) {
      addCyl(g, 0.007, 0.007, 0.16, 6, M('#6E9A5C', { roughness: 0.7 }), fx, 1.05, 0.0);
      addSphere(g, 0.045, 12, 10, M('#F6D558', { roughness: 0.7 }), fx + (i - 1) * 0.02, 1.13 + (i % 2) * 0.03, 0.01);
    });
    // 레고 블록들
    const lego = ['#E85D5D', '#5D8BE8', '#F2C14E', '#5DBB7A', '#9B6BD6', '#E85D5D'];
    lego.forEach(function (col, i) {
      addBox(g, 0.06 + (i % 2) * 0.03, 0.045 + (i % 3) * 0.02, 0.06, M(col, { roughness: 0.55 }), 0.04 + i * 0.075, 0.86 + ((i % 2) * 0.02), -0.02 + (i % 2) * 0.05);
    });
    return finish(g);
  }

  function buildTent() {     // 핑크 돔형 난방텐트 (매트리스 위)
    const g = new T.Group();
    const pink = M('#F7C3CE', { roughness: 0.88, side: T.DoubleSide });
    const pinkD = M('#EFA6B6', { roughness: 0.88 });
    const white = M('#FFF8F4', { roughness: 0.9 });
    const dome = new T.Mesh(new T.SphereGeometry(0.70, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), pink);
    dome.scale.set(1, 1.86, 1); dome.castShadow = true; dome.receiveShadow = true; g.add(dome);
    // 흰 캔버스 패널(앞쪽)
    const panel = new T.Mesh(new T.CircleGeometry(0.30, 24, Math.PI * 0.08, Math.PI * 0.84), white);
    panel.scale.set(1.05, 1.5, 1); panel.position.set(0.555, 0.44, 0.0); panel.rotation.y = Math.PI / 2; g.add(panel);
    // 문(살짝 열린 틈)
    const door = new T.Mesh(new T.PlaneGeometry(0.16, 0.78), M('#D98B9C', { roughness: 0.9 }));
    door.position.set(0.585, 0.44, 0.02); door.rotation.y = Math.PI / 2; g.add(door);
    // 꼭지 캡
    const cap = addCyl(g, 0.05, 0.09, 0.07, 12, pinkD, 0, 1.33, 0);
    return finish(g);
  }

  function buildMat() {      // 크림색 폴더 놀이매트 (바닥)
    const w = (C.MAT[2] - C.MAT[0]) * MM, d = (C.MAT[3] - C.MAT[1]) * MM;
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: matTexture(), roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(wx((C.MAT[0] + C.MAT[2]) / 2), 0.007, wz((C.MAT[1] + C.MAT[3]) / 2));
    m.receiveShadow = true; return m;
  }

  function buildBeanbag() {  // 핑크 토끼 빈백 의자 (지금 배치 전용)
    const g = new T.Group();
    const body = addSphere(g, 0.23, 20, 14, M('#F3A9B8', { roughness: 0.9 }), 0, 0.17, 0);
    body.scale.set(1.05, 0.74, 1.0);
    const earM = M('#E4657C', { roughness: 0.85 });
    [[-0.07, 0.33, 0.06, 0.5], [0.07, 0.34, 0.05, -0.45]].forEach(function (e) {
      const ear = new T.Mesh(new T.CapsuleGeometry(0.035, 0.12, 6, 10), earM);
      ear.position.set(e[0], e[1], 0.0); ear.rotation.z = e[3]; ear.castShadow = true; g.add(ear);
    });
    addSphere(g, 0.09, 12, 10, M('#F9C6D0', { roughness: 0.9 }), 0, 0.24, 0.14);
    return finish(g);
  }

  function buildBed(wmm, lmm, colMattress, colDuvet, nPillow) {
    const g = new T.Group();
    const len = lmm * MM, w = wmm * MM;
    const wood = M('#DDBD90', { roughness: 0.82 });
    const woodD = M('#CFA97A', { roughness: 0.82 });
    addBox(g, len - 0.05, 0.16, w - 0.04, woodD, 0, 0.08, 0);
    addBox(g, len, 0.22, w, M(colMattress, { roughness: 0.9 }), 0, 0.28, 0);
    addBox(g, len * 0.66, 0.055, w + 0.02, M(colDuvet, { roughness: 0.92 }), len * 0.145, 0.415, 0);
    addBox(g, 0.12, 0.062, w + 0.024, M('#FFFFFF', { roughness: 0.9 }), len * 0.145 - len * 0.33, 0.415, 0);
    const pw = (w - 0.18) / nPillow - 0.03;
    for (let i = 0; i < nPillow; i++) {
      const z = -w / 2 + 0.09 + (i + 0.5) * ((w - 0.18) / nPillow);
      addBox(g, 0.40, 0.115, pw, M('#FFFFFF', { roughness: 0.92 }), -len / 2 + 0.30, 0.4475, z);
    }
    addBox(g, 0.05, 0.92, w + 0.03, wood, -len / 2 - 0.025, 0.46, 0);
    return finish(g);
  }

  // ------------------------------------------------------------------ labels (canvas sprites)
  const labelCache = new Map();
  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function makeLabel(text, style) {
    style = style || {};
    const key = JSON.stringify([text, style.family, style.weight, style.color, style.bg, style.border, style.w, style.fs]);
    if (labelCache.has(key)) return labelCache.get(key).clone();
    const fs = style.fs || 56;
    const family = style.family || 'JuaK';
    const weight = style.weight || '';
    const font = (weight ? weight + ' ' : '') + fs + 'px ' + family;
    const padX = fs * 0.42, padY = fs * 0.30;
    const c = document.createElement('canvas');
    const g0 = c.getContext('2d');
    g0.font = font;
    const tw = Math.ceil(g0.measureText(text).width);
    const w = Math.ceil(tw + padX * 2), h = Math.ceil(fs + padY * 2);
    c.width = w * 2; c.height = h * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    roundRect(g, 2.5, 2.5, w - 5, h - 5, (h - 5) / 2);
    g.fillStyle = style.bg || 'rgba(255,252,246,0.94)'; g.fill();
    g.lineWidth = 3.2; g.strokeStyle = style.border || '#E3CBA6'; g.stroke();
    g.fillStyle = style.color || '#4B3727';
    g.fillText(text, w / 2, h / 2 + fs * 0.04);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
    sp.center.set(0.5, 0.5);
    const worldW = style.w || 0.82;
    sp.scale.set(worldW, worldW * h / w, 1);
    sp.renderOrder = 20;
    labelCache.set(key, sp);
    return sp.clone();
  }
  const LBL = {
    furn: { fs: 58, w: 0.66, bg: 'rgba(255,251,243,0.95)', border: '#E3C8A0', color: '#4B3727' },
    small: { fs: 54, w: 0.46, bg: 'rgba(255,251,243,0.95)', border: '#E3C8A0', color: '#5C4633' },
    bed: { fs: 58, w: 0.86, bg: 'rgba(243,249,236,0.95)', border: '#A9C596', color: '#33582A' },
    zone: { fs: 60, w: 1.22, bg: 'rgba(250,238,214,0.95)', border: '#CFA86B', color: '#7A5B3C' },
    ctx: { fs: 52, w: 0.58, bg: 'rgba(255,250,240,0.88)', border: '#DCC8A8', color: '#8B7159' },
    pink: { fs: 56, w: 0.64, bg: 'rgba(255,240,244,0.96)', border: '#E39AAB', color: '#B34E64' },
    flow: { fs: 50, w: 0.60, family: 'PretendardK', weight: '700', bg: 'rgba(240,249,234,0.96)', border: '#8DBB7C', color: '#3F7237' },
    flowBad: { fs: 50, w: 0.66, family: 'PretendardK', weight: '700', bg: 'rgba(253,235,231,0.96)', border: '#D9867A', color: '#A83E31' },
    dim: { fs: 50, w: 0.58, family: 'PretendardK', weight: '800', bg: 'rgba(255,250,240,0.96)', border: '#D2B288', color: '#7C5A3C' }
  };

  // ------------------------------------------------------------------ furniture instances
  const pieces = {
    shelfA: { group: buildShelf(11) },
    shelfB: { group: buildShelf(37) },
    kitchen: { group: buildKitchen() },
    desk: { group: buildDesk() },
    fridge: { group: buildFridge() },
    drawer: { group: buildDrawer() },
    trolley: { group: buildTrolley() }
  };
  Object.keys(pieces).forEach(function (k) { scene.add(pieces[k].group); });
  pieces.shelfA.group.add(makeLabel('회전책장 ①', LBL.furn).translateY(1.44));
  pieces.shelfB.group.add(makeLabel('회전책장 ②', LBL.furn).translateY(1.44));
  pieces.kitchen.group.add(makeLabel('주방놀이 72×40', LBL.furn).translateY(1.22));
  pieces.desk.group.add(makeLabel('아이 책상 80×63', LBL.furn).translateY(0.96));
  pieces.fridge.group.add(makeLabel('작은 냉장고', LBL.small).translateY(0.80));
  pieces.drawer.group.add(makeLabel('3단 서랍장', LBL.small).translateY(1.22));
  pieces.trolley.group.add(makeLabel('트롤리', LBL.small).translateY(0.84));

  // beds (고정)
  (function beds() {
    const queen = buildBed(1500, 2000, '#C6DEB6', '#AFCB9E', 2);
    queen.position.set(wx(1000), 0, wz(1060)); scene.add(queen);
    const single = buildBed(1100, 2000, '#DCEBCF', '#C3DBB0', 1);
    single.position.set(wx(1000), 0, wz(2360)); scene.add(single);
    const l1 = makeLabel('퀸 매트리스 150×200', LBL.bed); l1.position.set(wx(1420), 1.0, wz(830)); scene.add(l1);
    const l2 = makeLabel('슈퍼싱글 110×200', LBL.bed); l2.position.set(wx(1620), 0.95, wz(2330)); scene.add(l2);
  })();

  // 핑크 난방텐트 (매트리스 위 · 토글)
  const tentGroup = new T.Group(); scene.add(tentGroup);
  (function tent() {
    const t = buildTent();
    t.position.set(wx((C.TENT[0] + C.TENT[2]) / 2), 0.40, wz((C.TENT[1] + C.TENT[3]) / 2));
    tentGroup.add(t);
    const lb = makeLabel('핑크 난방텐트', LBL.pink); lb.position.set(wx((C.TENT[0] + C.TENT[2]) / 2), 2.02, wz((C.TENT[1] + C.TENT[3]) / 2)); tentGroup.add(lb);
  })();

  // 크림 놀이매트 + 벽난로 콘솔 + 핑크 빈백
  const matMesh = buildMat(); scene.add(matMesh);
  (function matLabel() {
    const lb = makeLabel('크림 놀이매트', LBL.ctx); lb.position.set(wx(3150), 0.22, wz(1320)); scene.add(lb);
  })();
  (function consoleUnit() {
    const g = buildConsole();
    g.position.set(wx((C.CONSOLE[0] + C.CONSOLE[2]) / 2), 0, wz((C.CONSOLE[1] + C.CONSOLE[3]) / 2));
    scene.add(g);
    const lb = makeLabel('벽난로 콘솔', LBL.ctx); lb.position.set(wx((C.CONSOLE[0] + C.CONSOLE[2]) / 2), 1.12, wz(C.CONSOLE[3]) - 0.03); scene.add(lb);
  })();
  const beanbag = buildBeanbag(); beanbag.position.set(wx(3480), 0.008, wz(2480)); beanbag.rotation.y = -0.4; scene.add(beanbag);

  // ------------------------------------------------------------------ beta (옷 수납) · bath · balcony context
  (function betaContext() {
    const g = new T.Group(); room.add(g);
    const railM = M('#CFC3B2', { roughness: 0.4, metalness: 0.4 });
    const rail = addCyl(g, 0.014, 0.014, 1.90, 10, railM, wx(1370), 1.80, wz(-2420)); rail.rotation.z = Math.PI / 2;
    addBox(g, 0.035, 1.80, 0.035, railM, wx(420), 0.90, wz(-2420));
    addBox(g, 0.035, 1.80, 0.035, railM, wx(2320), 0.90, wz(-2420));
    addBox(g, 0.46, 0.03, 0.46, M('#EFE2CC', { roughness: 0.85 }), wx(420), 0.015, wz(-2420));
    addBox(g, 0.46, 0.03, 0.46, M('#EFE2CC', { roughness: 0.85 }), wx(2320), 0.015, wz(-2420));
    const clothCols = ['#F6D6C8', '#F3E4C4', '#CFE0EE', '#D9E6CC', '#EBD7EA', '#F7EFE2', '#C9D7E8', '#F4D9A8', '#E8C7B0', '#BFCBD9', '#E2D3C3', '#F0C9C0'];
    for (let i = 0; i < 16; i++) {
      const x = 480 + i * 117;
      const hgt = 0.62 + ((i * 37) % 5) * 0.035;
      addBox(g, 0.045 + (i % 3) * 0.012, hgt, 0.40, M(clothCols[i % clothCols.length], { roughness: 0.9 }), wx(x), 1.76 - hgt / 2, wz(-2420));
      addBox(g, 0.012, 0.06, 0.012, railM, wx(x), 1.77, wz(-2420));
    }
    addBox(g, 0.48, 0.95, 0.46, M('#F0E2CB', { roughness: 0.85 }), wx(2700), 0.475, wz(-2560));
    addBox(g, 0.46, 0.03, 0.44, M('#E4D2B4', { roughness: 0.85 }), wx(2700), 0.965, wz(-2560));
    addBox(g, 0.39, 0.78, 1.26, M('#FFF6E8', { roughness: 0.8 }), wx(2755), 0.39, wz(-1750));
    addBox(g, 0.03, 0.62, 0.90, M('#CFE6F2', { roughness: 0.2, metalness: 0.1 }), wx(2955), 1.2, wz(-1750));
    const lb = makeLabel('베타공간 · 옷 수납', LBL.zone); lb.position.set(wx(1120), 1.55, wz(-1250)); scene.add(lb);
    const lb2 = makeLabel('옷장 · 계절용품', LBL.ctx); lb2.position.set(wx(1370), 2.12, wz(-2420)); scene.add(lb2);
  })();

  (function bathContext() {
    const g = new T.Group(); room.add(g);
    const white = M('#FFFFFF', { roughness: 0.6 });
    addBox(g, 0.60, 0.82, 0.56, white, wx(4430), 0.41, wz(-1120));
    addBox(g, 0.50, 0.04, 0.42, M('#DDEDF5', { roughness: 0.5 }), wx(4430), 0.845, wz(-1120));
    addCyl(g, 0.19, 0.16, 0.40, 20, white, wx(4390), 0.20, wz(-420));
    addBox(g, 0.17, 0.42, 0.46, white, wx(4620), 0.42, wz(-420));
    addBox(g, 0.45, WALL_H, 0.84, M('#D9CFC0', { roughness: 0.9 }), wx(4495), WALL_H / 2, wz(-1900));
    const lb = makeLabel('부부욕실', LBL.ctx); lb.position.set(wx(3880), 1.55, wz(-1150)); scene.add(lb);
    const lb2 = makeLabel('발코니', LBL.ctx); lb2.position.set(wx(3914), 1.25, wz(3915)); scene.add(lb2);
  })();

  // ------------------------------------------------------------------ overlay: 치수 · 동선
  const overlay = new T.Group(); scene.add(overlay);
  const overlayPlan = new T.Group(); scene.add(overlayPlan);

  function flat(w, h, material, x, z, y) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), material);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y || 0.012, z); m.renderOrder = 2;
    return m;
  }
  function flatOutline(w, h, color, x, z, y) {
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]];
    const geo = new T.BufferGeometry().setFromPoints(pts.map(p => new T.Vector3(p[0], 0, p[1])));
    const line = new T.Line(geo, new T.LineBasicMaterial({ color: color, transparent: true, opacity: 0.95 }));
    line.position.set(x, y || 0.02, z); line.renderOrder = 3;
    return line;
  }
  function flatArrow(len, color, x, z, dir) {
    const g = new T.Group();
    const mat = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9 });
    const shaft = new T.Mesh(new T.PlaneGeometry(0.045, len), mat);
    shaft.rotation.x = -Math.PI / 2; shaft.position.set(0, 0, dir === 'z+' ? -len / 2 - 0.05 : len / 2 + 0.05);
    g.add(shaft);
    const head = new T.Mesh(new T.CircleGeometry(0.095, 3), mat);
    head.rotation.x = -Math.PI / 2; head.rotation.z = dir === 'z+' ? 0 : Math.PI;
    head.position.set(0, 0.001, dir === 'z+' ? len / 2 : -len / 2);
    g.add(head);
    g.position.set(x, 0.022, z); g.renderOrder = 4;
    return g;
  }

  // 문 스윙 90° 호
  (function doorArc() {
    const g = new T.Group(); overlay.add(g);
    const hx = wx(4740), hz = wz(20);
    const ring = new T.Mesh(new T.RingGeometry(0.875, 0.905, 48, 1, Math.PI, Math.PI / 2), new T.MeshBasicMaterial({ color: '#C98A4E', transparent: true, opacity: 0.95 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(hx, 0.018, hz); g.add(ring);
    const sector = new T.Mesh(new T.CircleGeometry(0.90, 40, Math.PI, Math.PI / 2), new T.MeshBasicMaterial({ color: '#E9A45E', transparent: true, opacity: 0.22, side: T.DoubleSide }));
    sector.rotation.x = -Math.PI / 2; sector.position.set(hx, 0.014, hz); g.add(sector);
    const lb = makeLabel('출입문 90° 열림 · 반지름 900', LBL.dim); lb.position.set(wx(4180), 0.55, wz(560)); g.add(lb);
    const dot = new T.Mesh(new T.CircleGeometry(0.05, 20), new T.MeshBasicMaterial({ color: '#B5855A' }));
    dot.rotation.x = -Math.PI / 2; dot.position.set(hx, 0.02, hz); g.add(dot);
  })();

  // 베타 열린 통로
  (function passage() {
    const g = new T.Group(); overlay.add(g);
    const cx = wx(2450), cz = wz(400);
    g.add(flat(1.0, 0.8, new T.MeshBasicMaterial({ color: '#8FBF7F', transparent: true, opacity: 0.26, depthWrite: false }), cx, cz, 0.011));
    g.add(flatOutline(1.0, 0.8, '#5E9450', cx, cz, 0.02));
    g.add(flatArrow(0.44, '#5E9450', cx, cz, 'z-'));
    const lb = makeLabel('열린 통로 1.0 m', LBL.flow); lb.position.set(cx, 0.42, cz + 0.06); g.add(lb);
  })();

  // 전체 치수선
  (function dims() {
    const g = new T.Group(); overlay.add(g);
    const lineM = new T.MeshBasicMaterial({ color: '#B08C63', transparent: true, opacity: 0.9 });
    const zS = wz(3265) + 0.30;
    addBox(g, 4.74, 0.012, 0.018, lineM, 0, 0.02, zS);
    addBox(g, 0.018, 0.012, 0.16, lineM, -2.37, 0.02, zS);
    addBox(g, 0.018, 0.012, 0.16, lineM, 2.37, 0.02, zS);
    const lS = makeLabel('4,740', LBL.dim); lS.position.set(0, 0.16, zS + 0.16); g.add(lS);
    const xW = wx(0) - 0.30;
    addBox(g, 0.018, 0.012, 3.265, lineM, xW, 0.02, 0);
    addBox(g, 0.16, 0.012, 0.018, lineM, xW, 0.02, wz(0));
    addBox(g, 0.16, 0.012, 0.018, lineM, xW, 0.02, wz(3265));
    const lW = makeLabel('≈ 3,260', LBL.dim); lW.position.set(xW - 0.22, 0.16, 0.0); g.add(lW);
    const xE = wx(4740) + 0.26;
    addBox(g, 0.018, 0.012, 2.281, lineM, xE, 0.02, wz(2124.5));
    addBox(g, 0.16, 0.012, 0.018, lineM, xE, 0.02, wz(984));
    addBox(g, 0.16, 0.012, 0.018, lineM, xE, 0.02, wz(3265));
    const lE = makeLabel('동벽 2,281', LBL.dim); lE.position.set(xE + 0.42, 0.14, wz(2124.5)); g.add(lE);
  })();

  // 회전책장 여유 반경 링
  const ringMatA = new T.MeshBasicMaterial({ color: '#3E86AE', transparent: true, opacity: 0.95, side: T.DoubleSide });
  const ringMatB = new T.MeshBasicMaterial({ color: '#3E86AE', transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false });
  const rings = {};
  ['shelfA', 'shelfB'].forEach(function (k) {
    const r1 = new T.Mesh(new T.RingGeometry(0.296, 0.318, 56), ringMatA);
    r1.rotation.x = -Math.PI / 2; r1.position.y = 0.022; r1.renderOrder = 3;
    const fillC = new T.Mesh(new T.CircleGeometry(0.318, 56), ringMatB);
    fillC.rotation.x = -Math.PI / 2; fillC.position.y = 0.016; fillC.renderOrder = 2;
    overlay.add(r1, fillC); rings[k] = [r1, fillC];
  });

  function clearGroup(g) {
    while (g.children.length) {
      const c = g.children.pop();
      if (c.traverse) c.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
      else if (c.geometry) c.geometry.dispose();
    }
  }
  function buildPlanOverlay(name) {
    clearGroup(overlayPlan);
    const pl = D.plans[name], info = pl.info;
    const band = C.BALC_BAND, by = wz((band[0] + band[1]) / 2), bh = (band[1] - band[0]) * MM;
    if (pl.blocked) {
      const x0 = C.BALC_X0, x1 = C.BALC_X1, w = (x1 - x0) * MM, cx = wx((x0 + x1) / 2);
      overlayPlan.add(flat(w, bh, new T.MeshBasicMaterial({ color: '#E8756B', transparent: true, opacity: 0.24, depthWrite: false }), cx, by, 0.011));
      overlayPlan.add(flatOutline(w, bh, '#D05E52', cx, by, 0.02));
      const lb = makeLabel('발코니 커튼 앞 막힘 · ' + fmt(info.balcony_clear) + 'mm', LBL.flowBad); lb.position.set(cx, 0.50, by - 0.05); overlayPlan.add(lb);
    } else {
      const s0 = info.balcony_span[0], s1 = info.balcony_span[1];
      const w = (s1 - s0) * MM, cx = wx((s0 + s1) / 2);
      overlayPlan.add(flat(w, bh, new T.MeshBasicMaterial({ color: '#8FBF7F', transparent: true, opacity: 0.26, depthWrite: false }), cx, by, 0.011));
      overlayPlan.add(flatOutline(w, bh, '#5E9450', cx, by, 0.02));
      overlayPlan.add(flatArrow(0.42, '#5E9450', cx, by + 0.02, 'z+'));
      const lb = makeLabel('발코니 통로 ' + fmt(info.balcony_clear) + 'mm', LBL.flow); lb.position.set(cx, 0.46, by - 0.10); overlayPlan.add(lb);
    }
    const free = info.east_avail - info.east_used;
    const lb2 = makeLabel('동벽 사용 ' + fmt(info.east_used) + ' · 여유 ' + fmt(free) + 'mm', LBL.dim);
    lb2.position.set(wx(4740) + 0.62, 0.40, wz(2124.5)); overlayPlan.add(lb2);
  }

  // ------------------------------------------------------------------ plan targets & animation
  function targets(name) {
    const f = D.plans[name].furn;
    const rc = (o) => ({ x: (o.x0 + o.x1) / 2, y: (o.y0 + o.y1) / 2, rot: o.rot });
    return {
      shelfA: { x: f.shelfA.c[0], y: f.shelfA.c[1], rot: f.shelfA.rot || 0 },
      shelfB: { x: f.shelfB.c[0], y: f.shelfB.c[1], rot: f.shelfB.rot || 0 },
      kitchen: rc(f.kitchen),
      desk: { x: f.desk.cx, y: f.desk.cy, rot: f.desk.rot },
      fridge: rc(f.fridge), drawer: rc(f.drawer), trolley: rc(f.trolley)
    };
  }
  const anim = {};
  const KEYS = ['shelfA', 'shelfB', 'kitchen', 'desk', 'fridge', 'drawer', 'trolley'];
  KEYS.forEach(function (k) { anim[k] = { cur: { x: 0, y: 0, rot: 0 }, from: { x: 0, y: 0, rot: 0 }, to: { x: 0, y: 0, rot: 0 }, t0: -1, dur: 1150 }; });

  let curPlan = 'NOW';
  let showDims = true;

  function applyAnim(now) {
    ALWAYS_UPDATE.forEach(function (fn) { fn(now); });
    KEYS.forEach(function (k) {
      const a = anim[k];
      let e = 1, lift = 0;
      if (a.t0 >= 0) {
        const raw = (now - a.t0) / a.dur;
        if (raw < 1) {
          e = ease(Math.max(0, raw));
          lift = 0.045 * Math.sin(Math.PI * Math.max(0, raw));
        } else { a.t0 = -1; }
      }
      const x = lerp(a.from.x, a.to.x, e), y = lerp(a.from.y, a.to.y, e);
      const rot = a.from.rot + normAngle(a.to.rot - a.from.rot) * e;
      a.cur.x = x; a.cur.y = y; a.cur.rot = rot;
      const g = pieces[k].group;
      g.position.set(wx(x), lift, wz(y));
      g.rotation.y = rad(rot);
    });
    ['shelfA', 'shelfB'].forEach(function (k) {
      const g = pieces[k].group;
      rings[k][0].position.x = g.position.x; rings[k][0].position.z = g.position.z;
      rings[k][1].position.x = g.position.x; rings[k][1].position.z = g.position.z;
    });
  }
  const ALWAYS_UPDATE = [];

  function setPlan(name, instant) {
    if (!D.plans[name]) return;
    const tg = targets(name);
    const now = performance.now();
    KEYS.forEach(function (k) {
      const a = anim[k];
      a.from = { x: a.cur.x, y: a.cur.y, rot: a.cur.rot };
      a.to = tg[k];
      a.t0 = instant ? -1 : now;
      a.dur = instant ? 1 : 1150;
      if (instant) { a.cur.x = tg[k].x; a.cur.y = tg[k].y; a.cur.rot = tg[k].rot; }
    });
    curPlan = name;
    beanbag.visible = (name === 'NOW');
    buildPlanOverlay(name);
    updateUI(name);
    if (instant) applyAnim(now);
  }

  // ------------------------------------------------------------------ camera orbit
  const VIEWS = {
    diag: { az: 0.64, pol: 0.93, rad: 13.2, fov: 36, target: [0.05, 0.20, 0.72] },
    top: { az: 0.0, pol: 0.050, rad: 14.6, fov: 36, target: [0.0, 0.0, 0.72] },
    door: { az: 2.18, pol: 1.315, rad: 3.45, fov: 60, target: [-0.70, 0.82, 0.58] }
  };
  const cam = { az: 0.64, pol: 0.93, rad: 13.2, fov: 36, target: new T.Vector3(0.05, 0.20, 0.72) };
  let camTween = null;
  let aspect = 1;
  let curView = 'diag';

  function fitK() { return aspect < 1.05 ? Math.min(0.99 / aspect, 1.82) : 1; }
  function viewState(key) {
    const v = VIEWS[key]; const k = fitK();
    const fov = v.fov + (aspect < 0.8 ? 10 : (aspect < 1.25 ? 4 : 0));
    const st = { az: v.az, pol: v.pol, rad: v.rad * k, fov: fov, target: new T.Vector3(v.target[0], v.target[1], v.target[2]) };
    if (key === 'door') {
      // 세로·정사각 화면: 문 안쪽 자리를 지키고 화각만 넓혀 방 안을 한눈에 (멀리 물러나면 문틀·벽에 가려짐)
      const t = clamp((0.95 - aspect) / 0.40, 0, 1);
      st.pol = lerp(v.pol, 1.285, t);
      st.rad = lerp(v.rad, 3.62, t);
      st.fov = lerp(v.fov, 96, t);
      st.target.set(lerp(v.target[0], -0.72, t), lerp(v.target[1], 0.70, t), lerp(v.target[2], 0.64, t));
    } else if (aspect < 0.75) {
      // 폰 세로: 벽·가구·치수 라벨이 화면 밖으로 잘리지 않게 살짝 더 멀리
      st.rad *= 1.07; st.fov += 2;
    }
    return st;
  }
  function setView(key, instant) {
    const v = viewState(key);
    document.querySelectorAll('.vbtn').forEach(function (b) { b.classList.toggle('on', b.dataset.view === key); });
    if (instant) {
      cam.az = v.az; cam.pol = v.pol; cam.rad = v.rad; cam.fov = v.fov; cam.target.copy(v.target); camTween = null;
    } else {
      camTween = { t0: performance.now(), dur: 850, from: { az: cam.az, pol: cam.pol, rad: cam.rad, fov: cam.fov, target: cam.target.clone() }, to: v };
    }
    curView = key;
  }

  function updateCamera(now) {
    if (camTween) {
      const raw = Math.min(1, (now - camTween.t0) / camTween.dur); const e = ease(raw);
      cam.az = lerp(camTween.from.az, camTween.to.az, e);
      cam.pol = lerp(camTween.from.pol, camTween.to.pol, e);
      cam.rad = lerp(camTween.from.rad, camTween.to.rad, e);
      cam.fov = lerp(camTween.from.fov, camTween.to.fov, e);
      cam.target.copy(camTween.from.target).lerp(camTween.to.target, e);
      if (raw >= 1) camTween = null;
    }
    if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    const sp = Math.sin(cam.pol), cp = Math.cos(cam.pol);
    const px = cam.target.x + cam.rad * sp * Math.sin(cam.az);
    const py = cam.target.y + cam.rad * cp;
    const pz = cam.target.z + cam.rad * sp * Math.cos(cam.az);
    camera.position.set(px, Math.max(0.12, py), pz);
    camera.lookAt(cam.target);
    gWest.visible = px > wx(0) - 0.02;
    gEast.visible = px < wx(4740) + 0.02;
    gSouth.visible = pz < wz(3265) + 0.02;
  }

  // ------------------------------------------------------------------ UI
  const elTitle = document.getElementById('iTitle'), elTag = document.getElementById('iTag'), elChips = document.getElementById('iChips');
  const elInfo = document.getElementById('info'), elSum = document.getElementById('iSum');
  const infoOpenBtn = document.getElementById('infoOpen'), infoCloseBtn = document.getElementById('infoClose');
  const dimBtn = document.getElementById('dimBtn'), tentBtn = document.getElementById('tentBtn');
  let infoOpen = true, infoUserSet = false;
  function setInfoOpen(on) {
    infoOpen = !!on;
    elInfo.classList.toggle('collapsed', !infoOpen);
    infoOpenBtn.setAttribute('aria-expanded', infoOpen ? 'true' : 'false');
    infoCloseBtn.setAttribute('aria-expanded', infoOpen ? 'true' : 'false');
  }
  function updateUI(name) {
    const p = D.plans[name], inf = p.info;
    elTitle.textContent = p.title;
    elTag.textContent = p.tag;
    elSum.innerHTML = '<b data-plan="' + name + '">' + (name === 'NOW' ? '지금' : name) + '</b> <i>·</i> ' +
      '<span class="sbal ' + (p.blocked ? 'bad' : 'ok') + '">발코니 ' + fmt(inf.balcony_clear) + 'mm</span> <i>·</i> 동벽 ' +
      fmt(inf.east_used) + '/' + fmt(inf.east_avail);
    const blockChip = p.blocked
      ? '<span class="chip bad">발코니 앞 <b>' + fmt(inf.balcony_clear) + 'mm (막힘!)</b></span>'
      : '<span class="chip ok">발코니 앞 <b>' + fmt(inf.balcony_clear) + 'mm</b></span>';
    elChips.innerHTML =
      blockChip +
      '<span class="chip">동쪽 벽 <b>' + fmt(inf.east_used) + ' / ' + fmt(inf.east_avail) + 'mm</b></span>' +
      '<span class="chip ok">출입문 스윙 여유 <b>' + inf.door_min_gap + 'mm</b></span>' +
      '<span class="chip ok">베타 통로 여유 <b>' + inf.pass_min_gap + 'mm</b></span>' +
      '<span class="chip">회전책장 여유 <b>10cm · r318</b></span>';
    document.querySelectorAll('.pbtn').forEach(function (b) { b.classList.toggle('on', b.dataset.plan === name); });
  }
  function setDims(on) {
    showDims = !!on;
    overlay.visible = showDims;
    overlayPlan.visible = showDims;
    dimBtn.classList.toggle('on', showDims);
    dimBtn.setAttribute('aria-pressed', showDims ? 'true' : 'false');
  }
  let showTent = true;
  function setTent(on) {
    showTent = !!on;
    tentGroup.visible = showTent;
    tentBtn.classList.toggle('on', showTent);
    tentBtn.setAttribute('aria-pressed', showTent ? 'true' : 'false');
  }
  document.getElementById('planbar').addEventListener('click', function (ev) {
    const b = ev.target.closest('.pbtn'); if (!b) return;
    setPlan(b.dataset.plan, false);
  });
  document.getElementById('viewGroup').addEventListener('click', function (ev) {
    const b = ev.target.closest('.vbtn'); if (!b) return;
    setView(b.dataset.view, false);
  });
  dimBtn.addEventListener('click', function () { setDims(!showDims); });
  tentBtn.addEventListener('click', function () { setTent(!showTent); });
  infoOpenBtn.addEventListener('click', function () { infoUserSet = true; setInfoOpen(true); });
  infoCloseBtn.addEventListener('click', function () { infoUserSet = true; setInfoOpen(false); });

  // pointer orbit
  const pointers = new Map();
  let pinchDist = 0, dragging = false, lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) { dragging = true; lastX = e.clientX; lastY = e.clientY; camTween = null; }
    if (pointers.size === 2) { dragging = false; const p = Array.from(pointers.values()); pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const p = Array.from(pointers.values()); const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (pinchDist > 0) cam.rad = clamp(cam.rad * (pinchDist / d), 1.2, 12 * fitK());
      pinchDist = d; camTween = null; return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    cam.az -= dx * 0.0072;
    cam.pol = clamp(cam.pol - dy * 0.0060, 0.05, 1.50);
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (pointers.size === 0) dragging = false;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    cam.rad = clamp(cam.rad * Math.exp(e.deltaY * 0.0011), 1.2, 12 * fitK());
    camTween = null;
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    const order = D.constants.ORDER;   // NOW, B1..B4
    if (e.key >= '0' && e.key <= '4') setPlan(order[+e.key], false);
    if (e.key === 'v' || e.key === 'V') { const o = ['diag', 'top', 'door']; setView(o[(o.indexOf(curView) + 1) % 3], false); }
    if (e.key === 'd' || e.key === 'D') setDims(!showDims);
    if (e.key === 't' || e.key === 'T') setTent(!showTent);
  });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    if (!resize._init) { resize._init = true; setInfoOpen(w > 640); setView('diag', true); }
    else if (!infoUserSet) setInfoOpen(w > 640);   // 폰(≤640px)에서는 설명 카드 기본 접힘
  }
  window.addEventListener('resize', resize);
  resize();

  // 라벨 거리 보정
  const labelSprites = [];
  scene.traverse(function (o) { if (o.isSprite) { o.userData.baseScale = o.scale.clone(); labelSprites.push(o); } });
  const _v = new T.Vector3();
  function scaleLabels() {
    for (let i = 0; i < labelSprites.length; i++) {
      const sp = labelSprites[i];
      if (!sp.visible) continue;
      sp.getWorldPosition(_v);
      const d = camera.position.distanceTo(_v);
      const k = clamp(d / 10.2, 0.30, 1.16);
      sp.scale.set(sp.userData.baseScale.x * k, sp.userData.baseScale.y * k, 1);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    applyAnim(now);
    updateCamera(now);
    scaleLabels();
    renderer.render(scene, camera);
  }

  function boot() {
    setDims(true); setTent(true);
    setPlan('NOW', true);
    setView('diag', true);
    applyAnim(performance.now());
    updateCamera(performance.now());
    scaleLabels();
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    document.getElementById('loading').classList.add('hide');
    window.__READY = true;
  }
  const fontsReady = (document.fonts && document.fonts.load)
    ? Promise.all([document.fonts.load('48px JuaK'), document.fonts.load('700 48px PretendardK'), document.fonts.load('800 48px PretendardK')])
    : Promise.resolve();
  fontsReady.then(function () { setTimeout(boot, 30); }).catch(function () { setTimeout(boot, 30); });

  window.__APP = {
    setPlan: function (n, inst) { setPlan(n, !!inst); },
    setView: function (k, inst) { setView(k, !!inst); },
    setDims: function (on) { setDims(on); },
    setTent: function (on) { setTent(on); },
    setInfo: function (on) { infoUserSet = true; setInfoOpen(on); },
    setCam: function (o) { if (!o) return; if (o.az !== undefined) cam.az = o.az; if (o.pol !== undefined) cam.pol = o.pol; if (o.rad !== undefined) cam.rad = o.rad; if (o.fov !== undefined) cam.fov = o.fov; if (o.target) cam.target.set(o.target[0], o.target[1], o.target[2]); camTween = null; },
    state: function () { return { plan: curPlan, view: curView, dims: showDims, tent: showTent, infoOpen: infoOpen, cam: { az: cam.az, pol: cam.pol, rad: cam.rad, fov: cam.fov } }; }
  };
})();
