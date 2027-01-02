/* =====================================================================
   🏠 리얼 3D 미니어처 빵집
   - 로컬 three.global.js(r160) + common.js + real-helpers.js 만 사용 (외부 요청 0)
   - 승인 시안(diorama_real)의 실물 PBR 재질·조명·구도 상수를 그대로 계승
   - 실제 플레이: 빵·디저트·소품 32종 진열 / 선택·회전·이동·삭제 / 되돌리기
     / 프리셋 3종 / 낮·밤 조명 / 3칸 작품 보관 / 완성 보기·사진 저장
     / 360° 회전·줌 / Web Audio 효과음
   ===================================================================== */
(function () {
  'use strict';
  const T = THREE, TAU = Math.PI * 2;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const UP = new T.Vector3(0, 1, 0);
  const rnd = R.rng(20270113);

  /* =====================================================================
     A-1. HDR warm bakery-daylight environment (승인 시안 그대로)
     ===================================================================== */
  function bakeryEnv(u, v) {
    const up = 1 - v;
    let r = 0.050 + 0.15 * up * up, g = 0.030 + 0.105 * up * up, b = 0.016 + 0.062 * up * up;
    // lower half: dark walnut table
    const fl = R.smooth(0.60, 0.98, v);
    r = R.lerp(r, 0.085, fl); g = R.lerp(g, 0.045, fl); b = R.lerp(b, 0.02, fl);
    // big daylight window (cool-warm white) -- front-left
    {
      const m = R.envRect(u, v, 0.2, 0.42, 0.095, 0.2, 0.015);
      const I = 12.0 * m;
      r += I * 0.98; g += I * 0.96; b += I * 0.92;
    }
    // second soft daylight
    {
      const m = R.envRect(u, v, 0.72, 0.3, 0.07, 0.12, 0.03);
      const I = 5.0 * m;
      r += I * 0.92; g += I * 0.96; b += I * 1.0;
    }
    // warm ceiling glow (2700K)
    {
      const m = R.envRect(u, v, 0.48, 0.1, 0.24, 0.08, 0.06);
      const I = 2.6 * m;
      r += I * 1.0; g += I * 0.68; b += I * 0.36;
    }
    // edison bulb points
    for (let i = 0; i < 6; i++) {
      const cx = 0.24 + i * 0.105;
      const m = R.envRect(u, v, cx, 0.2 + (i % 2) * 0.03, 0.017, 0.034, 0.01);
      const I = 16.0 * m;
      r += I * 1.0; g += I * 0.58; b += I * 0.24;
    }
    // cream walls bounce (wide, soft)
    {
      const m = R.envRect(u, v, 0.48, 0.52, 0.5, 0.36, 0.3);
      r += m * 0.24; g += m * 0.17; b += m * 0.10;
    }
    return [r, g, b];
  }

  const bgTexDay = R.tex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#3a2a1e'); gr.addColorStop(0.55, '#2a1c13'); gr.addColorStop(1, '#1a110b');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const bgTexNight = R.tex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#15100c'); gr.addColorStop(0.55, '#0d0907'); gr.addColorStop(1, '#070504');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });

  /* =====================================================================
     A-2. 렌더러 · 무대 (시안 구도 상수: fov 30, look [0,1.5,-0.15], exposure 0.86)
     ===================================================================== */
  const canvasEl = document.getElementById('cv');
  let cssW = window.innerWidth, cssH = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new T.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(cssW, cssH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.outputColorSpace = T.SRGBColorSpace;

  const scene = new T.Scene();
  scene.background = bgTexDay;
  scene.environment = R.hdrEnv(renderer, bakeryEnv, 512, 256);
  const camera = new T.PerspectiveCamera(30, cssW / cssH, 0.1, 140);

  const envGlass = R.hdrEnv(renderer, function (u, v) { const c = bakeryEnv(u, v); return [c[0] * 0.26, c[1] * 0.26, c[2] * 0.26]; }, 256, 128);

  const F = 0.295, W = 5.0, D = 3.5, WH = 3.05, TOP = F + WH;

  /* =====================================================================
     A-3. lights (승인 시안 값 그대로, 낮/밤 전환용 참조 보관)
     ===================================================================== */
  const hemiLight = new T.HemisphereLight(0xfff0dd, 0x4a3524, 0.36);
  scene.add(hemiLight);
  const sunLight = R.sun(scene, { color: 0xffe7c8, intensity: 2.2, pos: [-4.6, 8.6, 6.4], target: [0, 1.25, 0], size: 5.4, mapSize: 2048, bias: -0.00025, normalBias: 0.02 });
  const fillCool = new T.DirectionalLight(0xcadcf5, 0.28); fillCool.position.set(5.8, 3.2, 4.2); scene.add(fillCool);
  const winGlow = new T.DirectionalLight(0xfff0d0, 0.5); winGlow.position.set(0.4, 2.6, -6.0); scene.add(winGlow);

  const warmSpots = [];   // { light, day, night }
  const warmPoints = [];  // { light, day, night }
  const bulbGlowSprites = [];
  function spot(pos, target, color, intensity, angle, dist, castShadow, nightI) {
    const s = new T.SpotLight(color, intensity, dist, angle, 0.75, 2.0);
    s.position.set(pos[0], pos[1], pos[2]);
    s.target.position.set(target[0], target[1], target[2]);
    if (castShadow) {
      s.castShadow = true; s.shadow.mapSize.set(1024, 1024);
      s.shadow.camera.near = 0.25; s.shadow.camera.far = dist + 1;
      s.shadow.bias = -0.0006; s.shadow.normalBias = 0.02;
    }
    scene.add(s); scene.add(s.target);
    warmSpots.push({ light: s, day: intensity, night: nightI == null ? intensity * 1.45 : nightI });
    return s;
  }

  /* =====================================================================
     A-4. procedural textures (승인 시안 그대로)
     ===================================================================== */
  function plasterTex(scale, seed) {
    const map = R.pixTex(512, 512, (x, y) => {
      const n = R.fbm(x * 0.014, y * 0.014, seed, 4);
      const s = R.fbm(x * 0.055 + 9, y * 0.02, seed + 31, 3);
      const b = 238 + (n - 0.5) * 20 + (s - 0.5) * 8;
      return [R.clamp(b, 0, 255), R.clamp(b * 0.96, 0, 255), R.clamp(b * 0.895, 0, 255)];
    }, { wrap: true, repeat: [scale, scale] });
    const bump = R.pixTex(256, 256, (x, y) => {
      const n = R.fbm(x * 0.03, y * 0.03, seed + 5, 3);
      const b = 120 + n * 70;
      return [b, b, b];
    }, { linear: true, wrap: true, repeat: [scale * 2, scale * 2] });
    return { map, bump };
  }
  const plasterExt = plasterTex(0.42, 3);
  const plasterBox = plasterTex(1.5, 3);
  const plasterMatExt = new T.MeshStandardMaterial({ map: plasterExt.map, bumpMap: plasterExt.bump, bumpScale: 0.3, roughness: 0.93, envMapIntensity: 0.35 });
  const plasterMatBox = new T.MeshStandardMaterial({ map: plasterBox.map, bumpMap: plasterBox.bump, bumpScale: 0.3, roughness: 0.93, envMapIntensity: 0.35 });

  function brickCanvas(mode) {
    return R.canvas(512, 512, (g, w, h) => {
      const rows = 8, cols = 4, m = 5;
      const bh = h / rows, bw = w / cols;
      g.fillStyle = mode === 'bump' ? '#3a3a3a' : mode === 'rough' ? 'rgb(208,208,208)' : '#d8c9b2';
      g.fillRect(0, 0, w, h);
      const pr = R.rng(88);
      for (let r0 = 0; r0 < rows; r0++) {
        const off = (r0 % 2) ? bw / 2 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * bw + off + m / 2, y = r0 * bh + m / 2, bwid = bw - m, bhgt = bh - m;
          if (mode === 'bump') {
            const v = 140 + pr() * 50;
            g.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')';
          } else if (mode === 'rough') {
            const v = 150 + pr() * 40;
            g.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')';
          } else {
            const dd = (pr() - 0.5) * 38;
            const cr = [194 + dd, 108 + dd * 0.8, 76 + dd * 0.7];
            const gr = g.createLinearGradient(x, y, x + bwid, y + bhgt);
            gr.addColorStop(0, R.rgb([cr[0] + 16, cr[1] + 12, cr[2] + 9]));
            gr.addColorStop(0.5, R.rgb(cr));
            gr.addColorStop(1, R.rgb([cr[0] - 22, cr[1] - 16, cr[2] - 12]));
            g.fillStyle = gr;
          }
          g.beginPath();
          const rr = 4;
          g.moveTo(x + rr, y); g.lineTo(x + bwid - rr, y); g.quadraticCurveTo(x + bwid, y, x + bwid, y + rr);
          g.lineTo(x + bwid, y + bhgt - rr); g.quadraticCurveTo(x + bwid, y + bhgt, x + bwid - rr, y + bhgt);
          g.lineTo(x + rr, y + bhgt); g.quadraticCurveTo(x, y + bhgt, x, y + bhgt - rr);
          g.lineTo(x, y + rr); g.quadraticCurveTo(x, y, x + rr, y); g.fill();
          if (mode === 'map') {
            for (let k = 0; k < 16; k++) {
              g.fillStyle = pr() < 0.5 ? 'rgba(96,54,38,' + (0.05 + pr() * 0.12) + ')' : 'rgba(244,208,178,' + (0.05 + pr() * 0.1) + ')';
              g.fillRect(x + pr() * bwid, y + pr() * bhgt, 2 + pr() * 5, 1 + pr() * 3);
            }
          }
        }
      }
    });
  }
  const brickMap = R.texture(brickCanvas('map'), { repeat: [1.35, 0.72] });
  const brickBump = R.texture(brickCanvas('bump'), { linear: true, repeat: [1.35, 0.72] });
  const brickRough = R.texture(brickCanvas('rough'), { linear: true, repeat: [1.35, 0.72] });
  const brickMat = new T.MeshStandardMaterial({ map: brickMap, bumpMap: brickBump, bumpScale: 0.7, roughnessMap: brickRough, roughness: 1.0, envMapIntensity: 0.35 });

  // glossy checker floor tiles (map / rough / bump)
  function tileCanvas(mode) {
    return R.canvas(1024, 768, (g, w, h) => {
      const cols = 10, rows = 7, tw = w / cols, th = h / rows, grout = 5;
      g.fillStyle = mode === 'bump' ? '#383838' : mode === 'rough' ? 'rgb(205,205,205)' : '#c9bca8';
      g.fillRect(0, 0, w, h);
      const pr = R.rng(451);
      for (let iy = 0; iy < rows; iy++) {
        for (let ix = 0; ix < cols; ix++) {
          const x = ix * tw + grout / 2, y = iy * th + grout / 2, ww = tw - grout, hh = th - grout;
          const ivory = (ix + iy) % 2 === 0;
          if (mode === 'map') {
            const tone = (pr() - 0.5) * 10;
            g.fillStyle = ivory ? R.rgb([236 + tone, 226 + tone, 208 + tone]) : R.rgb([186 + tone, 94 + tone * 0.6, 62 + tone * 0.5]);
            g.fillRect(x, y, ww, hh);
            if (ivory) {
              // soft marble veins
              for (let k = 0; k < 3; k++) {
                g.strokeStyle = 'rgba(120,108,92,' + (0.08 + pr() * 0.10) + ')';
                g.lineWidth = 1 + pr() * 2.4;
                g.beginPath();
                const sx = x + pr() * ww, sy = y + pr() * hh;
                g.moveTo(sx, sy);
                g.bezierCurveTo(sx + (pr() - 0.5) * 70, sy + 12 + pr() * 30, sx + (pr() - 0.5) * 90, sy + 40 + pr() * 30, sx + (pr() - 0.5) * 80, sy + (pr() - 0.2) * 80);
                g.stroke();
              }
              const rg = g.createRadialGradient(x + ww * 0.4, y + hh * 0.4, 4, x + ww * 0.5, y + hh * 0.5, ww * 0.8);
              rg.addColorStop(0, 'rgba(255,250,238,0.22)'); rg.addColorStop(1, 'rgba(255,250,238,0)');
              g.fillStyle = rg; g.fillRect(x, y, ww, hh);
            } else {
              for (let k = 0; k < 5; k++) {
                const rg = g.createRadialGradient(x + pr() * ww, y + pr() * hh, 2, x + pr() * ww, y + pr() * hh, ww * 0.5);
                rg.addColorStop(0, 'rgba(' + (pr() < 0.5 ? '150,66,40' : '214,128,92') + ',0.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
                g.fillStyle = rg; g.fillRect(x, y, ww, hh);
              }
            }
            // edge shadow (bevel)
            g.strokeStyle = 'rgba(70,52,38,0.20)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, ww - 2, hh - 2);
          } else if (mode === 'rough') {
            const base = ivory ? 46 : 92;
            const v = base + (pr() - 0.5) * 26;
            g.fillStyle = R.rgb([v, v, v]); g.fillRect(x, y, ww, hh);
            // worn glossy patches
            for (let k = 0; k < 3; k++) {
              const rg = g.createRadialGradient(x + pr() * ww, y + pr() * hh, 2, x + pr() * ww, y + pr() * hh, ww * 0.55);
              const d = pr() < 0.5 ? -14 : 16;
              rg.addColorStop(0, 'rgba(' + (v + d) + ',' + (v + d) + ',' + (v + d) + ',0.7)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
              g.fillStyle = rg; g.fillRect(x, y, ww, hh);
            }
          } else {
            const v = 165 + (pr() - 0.5) * 20;
            g.fillStyle = R.rgb([v, v, v]); g.fillRect(x + 2, y + 2, ww - 4, hh - 4);
            g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, ww - 6, hh - 6);
          }
        }
      }
    });
  }
  const tileMat = new T.MeshPhysicalMaterial({
    map: R.texture(tileCanvas('map'), {}), roughnessMap: R.texture(tileCanvas('rough'), { linear: true }),
    bumpMap: R.texture(tileCanvas('bump'), { linear: true }), bumpScale: 0.55, roughness: 1.0, metalness: 0.0,
    clearcoat: 0.55, clearcoatRoughness: 0.12, envMapIntensity: 1.0
  });

  // wood sets
  const oakSet = R.woodTex({ w: 1024, h: 512, seed: 21, base: [160, 108, 60], dark: [94, 56, 28], light: [198, 144, 88], lines: 180, knots: 1 }, [1, 1]);
  const walSet = R.woodTex({ w: 1024, h: 512, seed: 33, base: [98, 60, 34], dark: [46, 25, 12], light: [150, 96, 56], lines: 200, knots: 2 }, [1, 1]);
  function woodClone(set, rx, ry) {
    const m = set.map.clone(), b = set.bump.clone(), r = set.rough.clone();
    [m, b, r].forEach((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; });
    return { map: m, bump: b, rough: r };
  }
  function woodMat(set, rx, ry, extra) {
    const w = woodClone(set, rx, ry);
    return new T.MeshPhysicalMaterial(Object.assign({
      map: w.map, bumpMap: w.bump, bumpScale: 0.45, roughnessMap: w.rough, roughness: 1.0,
      clearcoat: 0.12, clearcoatRoughness: 0.42, envMapIntensity: 0.65
    }, extra || {}));
  }
  const oakMat = woodMat(oakSet, 0.55, 0.55);        // trims/frames (world-ish UV repeat)
  const oakMatBig = woodMat(oakSet, 1.0, 1.0);
  const walMat = woodMat(walSet, 0.55, 0.55);
  const walMatTable = woodMat(walSet, 3.0, 2.2, { clearcoat: 0.1, clearcoatRoughness: 0.45, envMapIntensity: 0.4, color: new T.Color('#d9c8b6') });
  const walMatDoor = woodMat(walSet, 0.8, 0.8);
  const oakTop = woodMat(oakSet, 1.2, 1.2, { clearcoat: 0.45, clearcoatRoughness: 0.2 });
  const walTop = woodMat(walSet, 1.2, 1.2, { clearcoat: 0.45, clearcoatRoughness: 0.22 });

  /* =====================================================================
     A-5. outside walnut table + plinth (승인 시안 그대로)
     ===================================================================== */
  const table = R.add(scene, new T.BoxGeometry(20, 0.5, 13), walMatTable, [0, -0.25, -1.2], { cast: false });
  table.receiveShadow = true;

  R.add(scene, M3.rboxGeo(W + 0.34, 0.26, D + 0.34, 0.09, 0.035), walMat, [0, 0.13, 0]);
  R.add(scene, M3.rboxGeo(W + 0.44, 0.06, D + 0.44, 0.08, 0.022), oakMat, [0, 0.26, 0]);

  /* =====================================================================
     A-6. room shell (승인 시안 그대로)
     ===================================================================== */
  // floor tiles slab
  const floorGeo = new T.BoxGeometry(W, 0.07, D);
  const floorMesh = new T.Mesh(floorGeo, [oakMat, oakMat, tileMat, oakMat, oakMat, oakMat]);
  floorMesh.position.set(0, F - 0.035, 0); floorMesh.receiveShadow = true; floorMesh.castShadow = false;
  scene.add(floorMesh);

  // back wall with a real window hole (extruded shape)
  const wxC = 0.55, wyC = 2.03, ww = 1.16, wh = 1.06;
  {
    const sw = W + 0.32, sh = WH;
    const shape = new T.Shape();
    shape.moveTo(-sw / 2, F); shape.lineTo(sw / 2, F); shape.lineTo(sw / 2, F + sh); shape.lineTo(-sw / 2, F + sh); shape.closePath();
    const hole = new T.Path();
    const hx0 = wxC - ww / 2, hx1 = wxC + ww / 2, hy0 = wyC - wh / 2, hy1 = wyC + wh / 2;
    hole.moveTo(hx0, hy0); hole.lineTo(hx1, hy0); hole.lineTo(hx1, hy1); hole.lineTo(hx0, hy1); hole.closePath();
    shape.holes.push(hole);
    const g = new T.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false, curveSegments: 4 });
    const wall = new T.Mesh(g, plasterMatExt);
    wall.position.set(0, 0, -D / 2 - 0.16);
    wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
  }
  // left / right walls : inner face plaster, outer faces oak (wooden diorama box)
  {
    const matsL = [plasterMatBox, oakMat, oakMat, oakMat, oakMat, oakMat];
    const matsR = [oakMat, plasterMatBox, oakMat, oakMat, oakMat, oakMat];
    const wl = new T.Mesh(new T.BoxGeometry(0.16, WH, D), matsL); wl.position.set(-W / 2 - 0.08, F + WH / 2, 0); wl.castShadow = true; wl.receiveShadow = true; scene.add(wl);
    const wr = new T.Mesh(new T.BoxGeometry(0.16, WH, D), matsR); wr.position.set(W / 2 + 0.08, F + WH / 2, 0); wr.castShadow = true; wr.receiveShadow = true; scene.add(wr);
  }

  // brick wainscot + chair rail + baseboard (back & left & right)
  R.add(scene, new T.BoxGeometry(W - 0.02, 0.76, 0.03), brickMat, [0, F + 0.38, -D / 2 + 0.004], { cast: false });
  R.add(scene, M3.rboxGeo(W, 0.055, 0.06, 0.02, 0.012), oakMat, [0, F + 0.79, -D / 2 + 0.02]);
  R.add(scene, M3.rboxGeo(W, 0.085, 0.05, 0.02, 0.012), walMat, [0, F + 0.04, -D / 2 + 0.016]);
  R.add(scene, new T.BoxGeometry(0.03, 0.76, D - 0.04), brickMat, [-W / 2 + 0.004, F + 0.38, 0], { cast: false });
  R.add(scene, M3.rboxGeo(0.06, 0.055, D, 0.02, 0.012), oakMat, [-W / 2 + 0.02, F + 0.79, 0]);
  R.add(scene, M3.rboxGeo(0.05, 0.085, D, 0.02, 0.012), walMat, [-W / 2 + 0.016, F + 0.04, 0]);
  R.add(scene, new T.BoxGeometry(0.03, 0.76, D - 0.04), brickMat, [W / 2 - 0.004, F + 0.38, 0], { cast: false });
  R.add(scene, M3.rboxGeo(0.06, 0.055, D, 0.02, 0.012), oakMat, [W / 2 - 0.02, F + 0.79, 0]);
  R.add(scene, M3.rboxGeo(0.05, 0.085, D, 0.02, 0.012), walMat, [W / 2 - 0.016, F + 0.04, 0]);

  // oak frame : top beams, posts, front rails
  const trimY = TOP + 0.06;
  R.add(scene, M3.rboxGeo(W + 0.52, 0.14, 0.22, 0.05, 0.03), oakMat, [0, trimY, -D / 2 - 0.08]);
  R.add(scene, M3.rboxGeo(0.22, 0.14, D + 0.24, 0.05, 0.03), oakMat, [-W / 2 - 0.08, trimY, 0]);
  R.add(scene, M3.rboxGeo(0.22, 0.14, D + 0.24, 0.05, 0.03), oakMat, [W / 2 + 0.08, trimY, 0]);
  R.add(scene, M3.rboxGeo(0.21, WH + 0.1, 0.21, 0.05, 0.03), oakMat, [-W / 2 - 0.08, F + WH / 2, D / 2 - 0.03]);
  R.add(scene, M3.rboxGeo(0.21, WH + 0.1, 0.21, 0.05, 0.03), oakMat, [W / 2 + 0.08, F + WH / 2, D / 2 - 0.03]);
  R.add(scene, M3.rboxGeo(0.72, 0.12, 0.18, 0.04, 0.025), oakMat, [-W / 2 + 0.3, trimY, D / 2 - 0.03]);
  R.add(scene, M3.rboxGeo(0.72, 0.12, 0.18, 0.04, 0.025), oakMat, [W / 2 - 0.3, trimY, D / 2 - 0.03]);
  R.add(scene, M3.rboxGeo(W + 0.34, 0.12, 0.18, 0.05, 0.025), oakMat, [0, 0.35, D / 2 + 0.04]);

  /* =====================================================================
     A-7. window : view, reveal, casing, mullions, glass, sill (승인 시안 그대로)
     ===================================================================== */
  const viewTex = R.tex(640, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.66);
    sky.addColorStop(0, '#7fb0da'); sky.addColorStop(0.55, '#c7deea'); sky.addColorStop(1, '#f7ecd3');
    g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.7);
    const sg = g.createRadialGradient(w * 0.28, h * 0.2, 0, w * 0.28, h * 0.2, w * 0.42);
    sg.addColorStop(0, 'rgba(255,248,224,0.95)'); sg.addColorStop(1, 'rgba(255,248,224,0)');
    g.fillStyle = sg; g.fillRect(0, 0, w, h * 0.72);
    function cloud(cx, cy, s, a) {
      g.save(); g.globalAlpha = a; g.fillStyle = '#ffffff';
      [[0, 0, 1], [0.9, 0.15, 0.75], [-0.9, 0.2, 0.7], [0.4, -0.35, 0.6], [-0.4, -0.25, 0.55]].forEach((d) => {
        g.beginPath(); g.ellipse(cx + d[0] * s, cy + d[1] * s, d[2] * s, d[2] * s * 0.55, 0, 0, TAU); g.fill();
      });
      g.restore();
    }
    cloud(w * 0.2, h * 0.17, 48, 0.92); cloud(w * 0.6, h * 0.1, 36, 0.75); cloud(w * 0.84, h * 0.25, 30, 0.6);
    g.fillStyle = '#93ab97'; g.beginPath(); g.moveTo(0, h * 0.58); g.quadraticCurveTo(w * 0.25, h * 0.46, w * 0.5, h * 0.56); g.quadraticCurveTo(w * 0.75, h * 0.64, w, h * 0.5); g.lineTo(w, h * 0.74); g.lineTo(0, h * 0.74); g.fill();
    g.fillStyle = '#74926f'; g.beginPath(); g.moveTo(0, h * 0.66); g.quadraticCurveTo(w * 0.3, h * 0.56, w * 0.58, h * 0.65); g.quadraticCurveTo(w * 0.82, h * 0.72, w, h * 0.62); g.lineTo(w, h * 0.82); g.lineTo(0, h * 0.82); g.fill();
    const tr = R.rng(99);
    for (let i = 0; i < 15; i++) {
      const x = i / 14 * w + (tr() - 0.5) * 20, y = h * 0.68 - tr() * h * 0.05, r0 = 20 + tr() * 22;
      g.fillStyle = i % 2 ? '#4f6f4b' : '#5d8055';
      g.beginPath(); g.ellipse(x, y, r0, r0 * 1.05, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(150,184,120,0.45)'; g.beginPath(); g.ellipse(x - r0 * 0.25, y - r0 * 0.3, r0 * 0.45, r0 * 0.4, 0, 0, TAU); g.fill();
    }
    const mg = g.createLinearGradient(0, h * 0.72, 0, h); mg.addColorStop(0, '#a8b377'); mg.addColorStop(1, '#7f9459');
    g.fillStyle = mg; g.fillRect(0, h * 0.74, w, h * 0.26);
    g.fillStyle = '#d9c49a'; g.beginPath(); g.moveTo(w * 0.4, h); g.quadraticCurveTo(w * 0.5, h * 0.87, w * 0.62, h * 0.77); g.lineTo(w * 0.7, h * 0.77); g.quadraticCurveTo(w * 0.62, h * 0.88, w * 0.66, h); g.fill();
    function house(x, y, s) {
      g.fillStyle = '#f1e6d2'; g.fillRect(x - s * 0.5, y - s * 0.5, s, s * 0.5);
      g.fillStyle = '#9c4a34'; g.beginPath(); g.moveTo(x - s * 0.62, y - s * 0.5); g.lineTo(x, y - s * 0.98); g.lineTo(x + s * 0.62, y - s * 0.5); g.fill();
      g.fillStyle = '#5b4634'; g.fillRect(x - s * 0.1, y - s * 0.28, s * 0.2, s * 0.28);
    }
    house(w * 0.15, h * 0.75, 44); house(w * 0.31, h * 0.77, 34); house(w * 0.86, h * 0.75, 42);
    g.strokeStyle = 'rgba(245,238,224,0.9)'; g.lineWidth = 5;
    for (let i = 0; i < 12; i++) { const x = w * 0.36 + i * w * 0.03; g.beginPath(); g.moveTo(x, h * 0.875); g.lineTo(x, h * 0.79); g.stroke(); }
    g.beginPath(); g.moveTo(w * 0.35, h * 0.81); g.lineTo(w * 0.72, h * 0.81); g.stroke();
    g.fillStyle = 'rgba(255,238,205,0.16)'; g.fillRect(0, 0, w, h);
  });
  const viewMat = new T.MeshBasicMaterial({ map: viewTex, toneMapped: false });
  const view = new T.Mesh(new T.PlaneGeometry(ww + 0.1, wh + 0.1), viewMat);
  view.position.set(wxC, wyC, -D / 2 - 0.2); scene.add(view);
  // deep reveal lining (cream) around the hole
  const revMat = new T.MeshStandardMaterial({ color: new T.Color('#efe3d0'), roughness: 0.85, envMapIntensity: 0.4 });
  R.add(scene, new T.BoxGeometry(ww + 0.02, 0.02, 0.17), revMat, [wxC, wyC + wh / 2 + 0.005, -D / 2 - 0.08], { cast: false });
  R.add(scene, new T.BoxGeometry(ww + 0.02, 0.02, 0.17), revMat, [wxC, wyC - wh / 2 - 0.005, -D / 2 - 0.08], { cast: false });
  R.add(scene, new T.BoxGeometry(0.02, wh + 0.02, 0.17), revMat, [wxC - ww / 2 - 0.005, wyC, -D / 2 - 0.08], { cast: false });
  R.add(scene, new T.BoxGeometry(0.02, wh + 0.02, 0.17), revMat, [wxC + ww / 2 + 0.005, wyC, -D / 2 - 0.08], { cast: false });
  // oak casing frame
  R.add(scene, M3.rboxGeo(ww + 0.22, 0.09, 0.09, 0.03, 0.02), oakTop, [wxC, wyC + wh / 2 + 0.045, -D / 2 + 0.03]);
  R.add(scene, M3.rboxGeo(ww + 0.22, 0.09, 0.09, 0.03, 0.02), oakTop, [wxC, wyC - wh / 2 - 0.045, -D / 2 + 0.03]);
  R.add(scene, M3.rboxGeo(0.09, wh, 0.09, 0.03, 0.02), oakTop, [wxC - ww / 2 - 0.045, wyC, -D / 2 + 0.03]);
  R.add(scene, M3.rboxGeo(0.09, wh, 0.09, 0.03, 0.02), oakTop, [wxC + ww / 2 + 0.045, wyC, -D / 2 + 0.03]);
  // sash frame + mullions (cream painted wood)
  const sashMat = new T.MeshStandardMaterial({ color: new T.Color('#f0e6d4'), roughness: 0.55, envMapIntensity: 0.5, bumpMap: plasterBox.bump, bumpScale: 0.1 });
  R.add(scene, M3.rboxGeo(ww, 0.05, 0.05, 0.015, 0.01), sashMat, [wxC, wyC + wh / 2 - 0.025, -D / 2 - 0.02]);
  R.add(scene, M3.rboxGeo(ww, 0.05, 0.05, 0.015, 0.01), sashMat, [wxC, wyC - wh / 2 + 0.025, -D / 2 - 0.02]);
  R.add(scene, M3.rboxGeo(0.05, wh, 0.05, 0.015, 0.01), sashMat, [wxC - ww / 2 + 0.025, wyC, -D / 2 - 0.02]);
  R.add(scene, M3.rboxGeo(0.05, wh, 0.05, 0.015, 0.01), sashMat, [wxC + ww / 2 - 0.025, wyC, -D / 2 - 0.02]);
  R.add(scene, M3.rboxGeo(0.028, wh - 0.08, 0.04, 0.008, 0.006), sashMat, [wxC, wyC, -D / 2 - 0.02]);
  R.add(scene, M3.rboxGeo(ww - 0.08, 0.028, 0.04, 0.008, 0.006), sashMat, [wxC, wyC, -D / 2 - 0.02]);
  // glass pane (subtle reflections)
  const paneMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f2fbff'), roughness: 0.03, metalness: 0, transparent: true, opacity: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.02, envMapIntensity: 1.8, envMap: envGlass, side: T.DoubleSide, depthWrite: false });
  const pane = new T.Mesh(new T.PlaneGeometry(ww - 0.06, wh - 0.06), paneMat);
  pane.position.set(wxC, wyC, -D / 2 - 0.045); scene.add(pane);
  const wglow = M3.glowSprite('#fff0cc', 1.5, 0.22); wglow.position.set(wxC, wyC, -D / 2 + 0.01); scene.add(wglow);
  // deep sill (interior)
  R.add(scene, M3.rboxGeo(ww + 0.34, 0.075, 0.3, 0.035, 0.022), oakTop, [wxC, wyC - wh / 2 - 0.03, -D / 2 + 0.1]);

  /* =====================================================================
     A-8. door (back right) (승인 시안 그대로)
     ===================================================================== */
  {
    const dx = 1.95, dw = 0.82, dh = 1.72;
    // casing
    R.add(scene, M3.rboxGeo(dw + 0.16, 0.09, 0.1, 0.03, 0.02), oakMat, [dx, F + dh + 0.045, -D / 2 + 0.03]);
    R.add(scene, M3.rboxGeo(0.09, dh + 0.05, 0.1, 0.03, 0.02), oakMat, [dx - dw / 2 - 0.04, F + dh / 2 + 0.02, -D / 2 + 0.03]);
    R.add(scene, M3.rboxGeo(0.09, dh + 0.05, 0.1, 0.03, 0.02), oakMat, [dx + dw / 2 + 0.04, F + dh / 2 + 0.02, -D / 2 + 0.03]);
    // slab
    R.add(scene, M3.rboxGeo(dw, dh, 0.055, 0.03, 0.016), walMatDoor, [dx, F + dh / 2, -D / 2 + 0.02]);
    // panels (raised frames)
    [[F + 0.46, 0.56], [F + 1.24, 0.56]].forEach((p) => {
      R.add(scene, M3.rboxGeo(dw - 0.2, p[1], 0.028, 0.04, 0.012), woodMat(walSet, 0.8, 0.5), [dx, p[0], -D / 2 + 0.056]);
      R.add(scene, M3.rboxGeo(dw - 0.32, p[1] - 0.12, 0.022, 0.035, 0.01), woodMat(walSet, 0.7, 0.4, { clearcoat: 0.4 }), [dx, p[0], -D / 2 + 0.066]);
    });
    // brass knob & plate
    const knobMat = new T.MeshStandardMaterial({ color: new T.Color('#d9a84f'), metalness: 0.95, roughness: 0.22, envMapIntensity: 1.8 });
    R.add(scene, new T.CylinderGeometry(0.035, 0.035, 0.03, 16), knobMat, [dx + 0.29, F + 0.83, -D / 2 + 0.07], { rot: [Math.PI / 2, 0, 0] });
    R.add(scene, new T.SphereGeometry(0.05, 18, 14), knobMat, [dx + 0.29, F + 0.83, -D / 2 + 0.11]);
    R.add(scene, M3.rboxGeo(0.08, 0.2, 0.02, 0.02, 0.008), knobMat, [dx + 0.29, F + 0.83, -D / 2 + 0.055]);
  }

  /* =====================================================================
     B. builders : 빵 · 디저트 · 소품 (승인 시안의 빵 빌더는 그대로 계승)
     ===================================================================== */
  const geoCache = {};
  function G(key, fn) { if (!geoCache[key]) geoCache[key] = fn(); return geoCache[key]; }
  // shared crust detail textures
  const crustMap = R.pixTex(256, 256, (x, y) => {
    const n = R.fbm(x * 0.035, y * 0.035, 61, 4);
    const sp = R.hash(x, y, 7);
    let v = 204 + (n - 0.5) * 58;
    if (sp > 0.986) v -= 62; else if (sp < 0.02) v += 26;
    return [R.clamp(v, 0, 255), R.clamp(v * 0.955, 0, 255), R.clamp(v * 0.87, 0, 255)];
  }, { wrap: true, repeat: [3, 2] });
  const crustBump = R.pixTex(256, 256, (x, y) => {
    const n = R.fbm(x * 0.08, y * 0.08, 71, 4);
    const c = R.fbm(x * 0.3, y * 0.3, 73, 2);
    const v = 60 + n * 120 + c * 60;
    return [v, v, v];
  }, { linear: true, wrap: true, repeat: [4, 2] });
  const crustRough = R.pixTex(256, 256, (x, y) => {
    const n = R.fbm(x * 0.05, y * 0.05, 81, 3);
    const v = 105 + n * 100;
    return [v, v, v];
  }, { linear: true, wrap: true, repeat: [3, 2] });
  const crustMat = new T.MeshPhysicalMaterial({ map: crustMap, vertexColors: true, bumpMap: crustBump, bumpScale: 0.45, roughnessMap: crustRough, roughness: 1.0, clearcoat: 0.34, clearcoatRoughness: 0.4, envMapIntensity: 0.9 });
  const crustPlain = new T.MeshPhysicalMaterial({ map: crustMap, bumpMap: crustBump, bumpScale: 0.32, roughnessMap: crustRough, roughness: 1.0, clearcoat: 0.36, clearcoatRoughness: 0.4, envMapIntensity: 0.9, color: new T.Color('#c48545') });

  // ----- croissant (sweep with bulging laminated segments + baked vertex colors) -----
  const L = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  const CR_SIDE = L('#b8783a'), CR_TOP = L('#8f5622'), CR_DEEP = L('#6d3c15'), CR_LIGHT = L('#e0ad68'), CR_RIDGE = L('#d69a50');
  function croissantGeo(segN) {
    const A = Math.PI * 1.16, Rc = 0.155;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, a = (t - 0.5) * A;
      pts.push(new T.Vector3(Math.sin(a) * Rc, 0.085, (Math.cos(a) - 0.5) * Rc * 1.02));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const rmax = 0.086;
    function rad(t) {
      const env = 0.14 + 0.86 * Math.pow(Math.sin(Math.PI * t), 0.55);
      const waves = Math.abs(Math.sin(Math.PI * t * segN));
      const bulge = 1 + 0.17 * Math.pow(waves, 0.6);
      return rmax * env * bulge;
    }
    function col(t, th) {
      const top = Math.cos(th);
      const ph = (t * segN) % 1;
      const groove = Math.exp(-Math.pow(ph / 0.11, 2)) + Math.exp(-Math.pow((ph - 1) / 0.11, 2));
      const ridge = Math.exp(-Math.pow((ph - 0.5) / 0.24, 2));
      let c = R.mix3(CR_SIDE, CR_TOP, R.clamp(0.35 + top * 0.55, 0, 1));
      c = R.mix3(c, CR_DEEP, R.clamp(groove * 0.62, 0, 1));
      c = R.mix3(c, CR_RIDGE, ridge * 0.42 * R.clamp(top + 0.25, 0, 1));
      c = R.mix3(c, CR_LIGHT, R.clamp(-top, 0, 1) * 0.28);
      return c;
    }
    const g = R.sweep(curve, rad, { segments: 72, radial: 18, colorFn: col, uRepeat: 2, vRepeat: 1 });
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox.min.y, 0);
    return g;
  }
  const croissantGeoA = croissantGeo(6);
  function makeCroissant(s, rotY) {
    const m = new T.Mesh(croissantGeoA, crustMat);
    m.castShadow = true; m.receiveShadow = true;
    const g = new T.Group(); g.add(m);
    g.scale.setScalar(s || 1); g.rotation.y = rotY || 0;
    return g;
  }

  // ----- baguette (sweep + painted slashes map) -----
  function baguetteCanvas(mode) {
    return R.canvas(512, 160, (g, w, h) => {
      if (mode === 'map') {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0.0, '#9c5a22'); gr.addColorStop(0.28, '#bf7f37'); gr.addColorStop(0.55, '#cd9148'); gr.addColorStop(1.0, '#b97c3a');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        // longitudinal bake variation
        const pr = R.rng(303);
        for (let i = 0; i < 90; i++) {
          g.fillStyle = pr() < 0.5 ? 'rgba(90,45,14,' + (0.05 + pr() * 0.12) + ')' : 'rgba(240,200,140,' + (0.05 + pr() * 0.1) + ')';
          g.beginPath(); g.ellipse(pr() * w, pr() * h, 6 + pr() * 26, 2 + pr() * 6, 0, 0, TAU); g.fill();
        }
        // slashes along the top band (canvas y small = top of loaf)
        for (let i = 0; i < 5; i++) {
          const cx = w * (0.15 + i * 0.175), cy = 34 + (i % 2) * 7;
          g.save(); g.translate(cx, cy); g.rotate(0.6);
          // dark toasted rim
          g.fillStyle = '#6e340c';
          g.beginPath(); g.moveTo(-48, 0); g.quadraticCurveTo(0, -24, 48, 0); g.quadraticCurveTo(0, 24, -48, 0); g.fill();
          // inner pale torn crumb
          g.fillStyle = '#f3d49c';
          g.beginPath(); g.moveTo(-37, 0); g.quadraticCurveTo(0, -16, 37, 0); g.quadraticCurveTo(0, 16, -37, 0); g.fill();
          g.fillStyle = 'rgba(255,242,208,0.7)';
          g.beginPath(); g.moveTo(-24, -1); g.quadraticCurveTo(0, -8, 26, -2); g.quadraticCurveTo(0, 2, -24, 3); g.fill();
          g.restore();
        }
        // flour dusting
        for (let i = 0; i < 320; i++) { g.fillStyle = 'rgba(255,248,230,' + (0.1 + pr() * 0.4) + ')'; g.fillRect(pr() * w, pr() * h, 1 + pr() * 2, 1 + pr() * 1.5); }
      } else {
        g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 5; i++) {
          const cx = w * (0.15 + i * 0.175), cy = 34 + (i % 2) * 7;
          g.save(); g.translate(cx, cy); g.rotate(0.6);
          g.fillStyle = '#3a3a3a';
          g.beginPath(); g.moveTo(-48, 0); g.quadraticCurveTo(0, -24, 48, 0); g.quadraticCurveTo(0, 24, -48, 0); g.fill();
          g.fillStyle = '#d0d0d0';
          g.beginPath(); g.moveTo(-37, 0); g.quadraticCurveTo(0, -16, 37, 0); g.quadraticCurveTo(0, 16, -37, 0); g.fill();
          g.restore();
        }
        const pr = R.rng(305);
        for (let i = 0; i < 500; i++) { const v = 110 + pr() * 70; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.5)'; g.fillRect(pr() * w, pr() * h, 2, 2); }
      }
    });
  }
  const bagMap = R.texture(baguetteCanvas('map'), {}); bagMap.flipY = false; bagMap.needsUpdate = true;
  const bagBump = R.texture(baguetteCanvas('bump'), { linear: true }); bagBump.flipY = false; bagBump.needsUpdate = true;
  const bagMat = new T.MeshPhysicalMaterial({ map: bagMap, bumpMap: bagBump, bumpScale: 0.5, roughness: 0.62, metalness: 0, clearcoat: 0.28, clearcoatRoughness: 0.45, envMapIntensity: 0.85 });
  function baguetteGeo(len, r0) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.01, 0), new T.Vector3(len * 0.33, 0.02, 0.012), new T.Vector3(len * 0.66, 0.015, -0.012), new T.Vector3(len, 0.0, 0)
    ]);
    const rf = (t) => r0 * (0.16 + 0.84 * Math.pow(Math.sin(Math.PI * t), 0.42)) * (1 + 0.035 * Math.sin(t * 34));
    const g = R.sweep(curve, rf, { segments: 44, radial: 16, uRepeat: 1, vRepeat: 1 });
    g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0);
    return g;
  }
  const bagGeoLong = baguetteGeo(0.62, 0.072);
  const bagGeoMid = baguetteGeo(0.5, 0.066);
  function makeBaguette(len) {
    const g = new T.Group();
    const m = new T.Mesh(len > 0.56 ? bagGeoLong : bagGeoMid, bagMat);
    m.castShadow = true; m.receiveShadow = true; g.add(m);
    return g;
  }

  // ----- brioche a tete -----
  const briocheMat = crustPlain.clone(); briocheMat.color = new T.Color('#c98a46'); briocheMat.clearcoat = 0.55; briocheMat.clearcoatRoughness = 0.28;
  const briocheBaseGeo = G('briocheBase', () => R.flutedLathe([[0.0001, 0], [0.085, 0], [0.112, 0.018], [0.122, 0.062], [0.112, 0.105], [0.082, 0.13], [0.06, 0.138]], 48, { n: 9, amp: 0.055, fn: (i) => (i >= 2 && i <= 4 ? 1 : 0.25) }));
  const briocheTopGeo = G('briocheTop', () => new T.SphereGeometry(0.062, 26, 20));
  function makeBrioche(s) {
    const g = new T.Group();
    const base = new T.Mesh(briocheBaseGeo, briocheMat);
    base.castShadow = true; base.receiveShadow = true; g.add(base);
    const top = new T.Mesh(briocheTopGeo, briocheMat);
    top.scale.set(1, 0.9, 1); top.position.y = 0.152; top.castShadow = true; g.add(top);
    g.scale.setScalar(s || 1);
    return g;
  }

  // ----- donut -----
  const doughMat = crustPlain.clone(); doughMat.color = new T.Color('#c08040'); doughMat.clearcoat = 0.4;
  const donutDustMat = new T.MeshStandardMaterial({ color: new T.Color('#fff6e4'), roughness: 0.95, transparent: true, opacity: 0.5 });
  const donutGlzPink = new T.MeshPhysicalMaterial({ color: new T.Color('#e8708e'), roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
  const donutGlzChoco = new T.MeshPhysicalMaterial({ color: new T.Color('#5a2f18'), roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
  const sprinkleMats = {};
  function sprinkleMat(col) {
    if (!sprinkleMats[col]) sprinkleMats[col] = new T.MeshPhysicalMaterial({ color: new T.Color(col), roughness: 0.4, clearcoat: 0.6 });
    return sprinkleMats[col];
  }
  const donutDustGeoT = new T.TorusGeometry(0.1, 0.0565, 20, 36);
  const donutDustGeoS = new T.SphereGeometry(1, 6, 5);
  const donutDripGeoS = new T.SphereGeometry(1, 10, 8);
  const donutSprinkleGeo = new T.CapsuleGeometry(0.0045, 0.018, 3, 6);
  function makeDonut(kind, s) {
    const g = new T.Group();
    const base = new T.Mesh(G('donutBaseRing', () => new T.TorusGeometry(0.1, 0.055, 20, 36)), doughMat);
    base.rotation.x = Math.PI / 2; base.position.y = 0.055; base.castShadow = true; base.receiveShadow = true; g.add(base);
    if (kind === 'sugar') {
      const dustMat = donutDustMat;
      const dust = new T.Mesh(donutDustGeoT, dustMat);
      dust.rotation.x = Math.PI / 2; dust.position.y = 0.056; g.add(dust);
      const pr2 = R.rng(31);
      for (let i = 0; i < 26; i++) {
        const a = pr2() * TAU, r = 0.1 + (pr2() - 0.5) * 0.1;
        const sp = new T.Mesh(donutDustGeoS, dustMat);
        sp.scale.setScalar(0.006 + pr2() * 0.007);
        sp.position.set(Math.cos(a) * r, 0.106 - Math.abs(pr2() - 0.5) * 0.03, Math.sin(a) * r); g.add(sp);
      }
    } else {
      const glz = kind === 'pink' ? donutGlzPink : donutGlzChoco;
      const ring = new T.Mesh(G('donutGlzRing', () => new T.TorusGeometry(0.1, 0.058, 20, 36)), glz);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.064; ring.scale.z = 1.0; g.add(ring);
      // drips
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + 0.3;
        const d = new T.Mesh(donutDripGeoS, glz);
        const ds = 0.02 + (i % 2) * 0.006; d.scale.set(ds, ds * 1.5, ds * 0.6);
        d.position.set(Math.cos(a) * 0.152, 0.058 - (i % 3) * 0.012, Math.sin(a) * 0.152); g.add(d);
      }
      // sprinkles
      const cols = kind === 'pink' ? ['#fff3e0', '#ffd6e2', '#9fd8c8', '#ffe08a'] : ['#f3d9a8', '#fff3e0', '#e6b47a'];
      const pr3 = R.rng(kind === 'pink' ? 5 : 9);
      for (let i = 0; i < 22; i++) {
        const a = pr3() * TAU, rr = 0.1 + (pr3() - 0.5) * 0.075;
        const sp = new T.Mesh(donutSprinkleGeo, sprinkleMat(cols[i % cols.length]));
        sp.position.set(Math.cos(a) * rr, 0.117 + (pr3() - 0.5) * 0.008, Math.sin(a) * rr);
        sp.rotation.set(pr3() * 3, pr3() * 3, pr3() * 3); g.add(sp);
      }
    }
    g.scale.setScalar(s || 1);
    return g;
  }

  // ----- strawberry, cream, sponge mats -----
  const strawMap = R.pixTex(128, 128, (x, y) => {
    const gx = (x / 128) * 9, gy = (y / 128) * 9;
    const sd = Math.hypot(((gx % 1) - 0.5) * 1.0, ((gy % 1) - 0.5) * 1.0);
    const n = R.fbm(x * 0.05, y * 0.05, 17, 3);
    let c = R.mix3([178, 22, 32], [232, 52, 48], n);
    if (sd < 0.13) c = [242, 214, 120];
    return c;
  }, { wrap: true, repeat: [2, 2] });
  const strawMat = new T.MeshPhysicalMaterial({ map: strawMap, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 1.1 });
  const creamMat = new T.MeshPhysicalMaterial({ color: new T.Color('#fbf3e3'), roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.35, envMapIntensity: 0.8 });
  const creamGloss = new T.MeshPhysicalMaterial({ color: new T.Color('#fff8ec'), roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });
  const spongeMap = R.pixTex(128, 128, (x, y) => {
    const n = R.fbm(x * 0.09, y * 0.09, 23, 3);
    const sp = R.hash(x, y, 3);
    let v = 0.75 + n * 0.4; if (sp > 0.96) v *= 0.72;
    return [R.clamp(236 * v, 0, 255), R.clamp(196 * v, 0, 255), R.clamp(108 * v, 0, 255)];
  }, { wrap: true, repeat: [3, 2] });
  const spongeMat = new T.MeshStandardMaterial({ map: spongeMap, roughness: 0.78, envMapIntensity: 0.4 });
  const berryBlueMat = new T.MeshPhysicalMaterial({ color: new T.Color('#28264e'), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.35, envMapIntensity: 0.9 });
  const mintMat = new T.MeshStandardMaterial({ color: new T.Color('#3f7a3c'), roughness: 0.55, side: T.DoubleSide });

  function makeStrawberry(r) {
    const g = new T.Group();
    const rk = Math.round(r * 10000);
    const body = new T.Mesh(G('strawBody' + rk, () => new T.SphereGeometry(r, 18, 14)), strawMat);
    body.scale.set(1, 1.08, 1); body.position.y = r; body.castShadow = true; g.add(body);
    const tip = new T.Mesh(G('strawTip' + rk, () => new T.ConeGeometry(r * 0.62, r * 0.8, 14)), strawMat);
    tip.position.y = r * 1.75; tip.castShadow = true; g.add(tip);
    // calyx
    const leafGeo = G('strawLeaf' + rk, () => new T.ConeGeometry(r * 0.22, r * 0.7, 5));
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU;
      const lf = new T.Mesh(leafGeo, mintMat);
      lf.rotation.z = Math.PI / 2 - 0.5; lf.rotation.y = a; lf.position.set(Math.cos(a) * r * 0.42, r * 2.16, Math.sin(a) * r * 0.42);
      g.add(lf);
    }
    return g;
  }
  const rosetteGeo = G('rosette', () => R.flutedLathe([[0.0001, 0], [0.034, 0.004], [0.043, 0.018], [0.036, 0.035], [0.022, 0.046], [0.01, 0.054], [0.0001, 0.06]], 18, { n: 7, amp: 0.12, fn: (i) => (i >= 1 && i <= 4 ? 1 : 0.3) }));
  function makeRosette(s) {
    const g = new T.Mesh(rosetteGeo, creamGloss);
    g.castShadow = true; g.scale.setScalar(s || 1); return g;
  }

  // ----- cake slice (stacked wedges) -----
  function wedgeGeo(r, ang, h) {
    return G('wedge|' + r + '|' + ang + '|' + h, () => {
      const s = new T.Shape();
      s.moveTo(0, 0); s.lineTo(Math.cos(-ang / 2) * r, Math.sin(-ang / 2) * r); s.absarc(0, 0, r, -ang / 2, ang / 2, false); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 });
      g.rotateX(-Math.PI / 2);
      return g;
    });
  }
  function makeCakeSlice(s) {
    const g = new T.Group();
    const ang = 0.5, r = 0.205;
    let y = 0;
    function layer(h, mat) {
      const m = new T.Mesh(wedgeGeo(r, ang, h), mat);
      m.position.y = y; m.castShadow = true; m.receiveShadow = true; g.add(m); y += h; return m;
    }
    layer(0.042, spongeMat);
    layer(0.036, creamMat);
    // strawberry slices embedded in the cream layer
    const bitGeo = G('sliceBit', () => new T.CylinderGeometry(0.017, 0.017, 0.034, 10));
    [0.07, 0.13, 0.175].forEach((rr, i) => {
      const a = (i - 1) * 0.17;
      const bit = new T.Mesh(bitGeo, strawMat);
      bit.position.set(Math.cos(a) * rr, 0.042 + 0.018, Math.sin(a) * rr); g.add(bit);
    });
    layer(0.042, spongeMat);
    layer(0.03, creamMat);
    layer(0.014, creamGloss);
    // top decorations : rosette + strawberry + mint
    const ros = makeRosette(0.62); ros.position.set(r * 0.55, y - 0.002, 0.0); g.add(ros);
    const sb = makeStrawberry(0.036); sb.position.set(r * 0.2, y - 0.004, 0.02); g.add(sb);
    const ml = new T.Mesh(G('sliceMint', () => new T.SphereGeometry(0.02, 8, 6)), mintMat); ml.scale.set(1.6, 0.25, 0.8); ml.position.set(r * 0.55, y + 0.05, 0.045); ml.rotation.y = 0.5; g.add(ml);
    g.scale.setScalar(s || 1);
    return g;
  }

  // ----- whole strawberry cream cake -----
  function makeWholeCake(r, h) {
    const g = new T.Group();
    const body = new T.Mesh(G('wcBody|' + r + '|' + h, () => new T.CylinderGeometry(r, r, h, 48)), creamMat);
    body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const top = new T.Mesh(G('wcTop|' + r, () => new T.CylinderGeometry(r * 1.005, r * 1.005, 0.014, 48)), creamGloss);
    top.position.y = h; g.add(top);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU;
      const ros = makeRosette(1.0);
      ros.position.set(Math.cos(a) * r * 0.82, h + 0.004, Math.sin(a) * r * 0.82); g.add(ros);
    }
    const rosC = makeRosette(1.15); rosC.position.set(0, h + 0.004, 0); g.add(rosC);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + 0.35;
      const sb = makeStrawberry(0.04);
      sb.position.set(Math.cos(a) * r * 0.54, h + 0.012, Math.sin(a) * r * 0.54); g.add(sb);
    }
    return g;
  }

  // ----- fruit tart -----
  const tartFillMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f5dfae'), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });
  const tartDrizzleMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f2b23a'), roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.75 });
  const tartBerryGeo = new T.SphereGeometry(1, 12, 10);
  function makeTart(r, s) {
    const g = new T.Group();
    const shellProf = [[0.0001, 0], [r * 0.84, 0], [r * 0.985, 0.014], [r, 0.058], [r * 1.02, 0.066], [r * 0.95, 0.066], [r * 0.925, 0.05], [r * 0.9, 0.032], [0.0001, 0.03]];
    const shell = new T.Mesh(G('tartShell|' + r, () => R.flutedLathe(shellProf, 64, { n: 22, amp: 0.03, fn: (i) => (i >= 2 && i <= 6 ? 1 : 0.1) })), crustPlain);
    shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
    const fill = new T.Mesh(G('tartFill|' + r, () => new T.CylinderGeometry(r * 0.9, r * 0.9, 0.02, 36)), tartFillMat);
    fill.position.y = 0.046; g.add(fill);
    // berries
    const pr = R.rng(Math.round(r * 1000));
    const nb = Math.max(5, Math.round(r * 46));
    for (let i = 0; i < nb; i++) {
      const a = i * 2.4, rad = Math.sqrt((i + 0.5) / nb) * r * 0.72;
      if (i % 3 === 0) {
        const sb = makeStrawberry(r * 0.24);
        sb.position.set(Math.cos(a) * rad, 0.052, Math.sin(a) * rad); g.add(sb);
      } else {
        const bb = new T.Mesh(tartBerryGeo, berryBlueMat);
        bb.scale.setScalar(r * 0.13);
        bb.position.set(Math.cos(a) * rad, 0.052 + r * 0.12, Math.sin(a) * rad); bb.castShadow = true; g.add(bb);
      }
    }
    // glaze drizzle
    const dz = new T.Mesh(G('tartDz|' + r, () => new T.TorusGeometry(r * 0.55, 0.008, 8, 40)), tartDrizzleMat);
    dz.rotation.x = Math.PI / 2; dz.position.y = 0.07; g.add(dz);
    g.scale.setScalar(s || 1);
    return g;
  }

  // ----- cup & saucer -----
  const ceramicMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f6f0e4'), roughness: 0.12, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
  const coffeeMat = new T.MeshPhysicalMaterial({ color: new T.Color('#3a2010'), roughness: 0.08, clearcoat: 1, envMapIntensity: 1.3 });
  const cupSaucerGeo = R.flutedLathe([[0.0001, 0], [0.05, 0], [0.075, 0.01], [0.085, 0.02], [0.082, 0.022], [0.07, 0.012], [0.045, 0.006], [0.0001, 0.006]], 40, null);
  const cupBodyGeo = R.flutedLathe([[0.0001, 0.006], [0.03, 0.006], [0.043, 0.018], [0.05, 0.055], [0.053, 0.068], [0.049, 0.069], [0.046, 0.055], [0.037, 0.02], [0.0001, 0.014]], 36, null);
  const cupCoffGeo = new T.CircleGeometry(0.045, 24);
  const cupFoamGeo = new T.TorusGeometry(0.03, 0.006, 6, 20);
  const cupHandleGeo = new T.TorusGeometry(0.024, 0.0065, 8, 18);
  function makeCup(coffee) {
    const g = new T.Group();
    const ceramic = ceramicMat;
    const saucer = new T.Mesh(cupSaucerGeo, ceramic);
    saucer.castShadow = true; saucer.receiveShadow = true; g.add(saucer);
    const cup = new T.Mesh(cupBodyGeo, ceramic);
    cup.castShadow = true; cup.receiveShadow = true; g.add(cup);
    if (coffee) {
      const cof = new T.Mesh(cupCoffGeo, coffeeMat);
      cof.rotation.x = -Math.PI / 2; cof.position.y = 0.058; g.add(cof);
      const foam = new T.Mesh(cupFoamGeo, creamMat);
      foam.rotation.x = Math.PI / 2; foam.position.y = 0.0585; foam.scale.z = 0.1; g.add(foam);
    }
    const handle = new T.Mesh(cupHandleGeo, ceramic);
    handle.position.set(0.056, 0.036, 0); handle.castShadow = true; g.add(handle);
    return g;
  }

  // ----- jar -----
  const glassMat = new T.MeshPhysicalMaterial({ color: new T.Color('#ffffff'), roughness: 0.0, metalness: 0, transmission: 0.975, thickness: 0.012, ior: 1.5, clearcoat: 0.45, clearcoatRoughness: 0.01, envMapIntensity: 1.5, envMap: envGlass, attenuationColor: new T.Color('#f0fbff'), attenuationDistance: 5.0, transparent: false });
  const corkMat = new T.MeshStandardMaterial({ color: new T.Color('#c69a63'), roughness: 0.9 });
  const jarFillMats = {};
  const jarLabelMats = {};
  function jarFillMat(fillCol) {
    if (!jarFillMats[fillCol]) jarFillMats[fillCol] = new T.MeshStandardMaterial({ color: new T.Color(fillCol), roughness: 0.85 });
    return jarFillMats[fillCol];
  }
  function jarLabelMat(label) {
    if (!jarLabelMats[label]) {
      const labTex = R.tex(160, 100, (c, w, hh) => {
        c.fillStyle = '#efe2c8'; c.fillRect(0, 0, w, hh);
        c.strokeStyle = '#8a6a44'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, hh - 12);
        c.fillStyle = '#5b3d24'; c.font = '700 30px PretendardK'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(label, w / 2, hh / 2 + 2);
      });
      jarLabelMats[label] = new T.MeshStandardMaterial({ map: labTex, roughness: 0.85 });
    }
    return jarLabelMats[label];
  }
  function makeJar(r, h, fillCol, label) {
    const g = new T.Group();
    const k = r + '|' + h;
    const glass = new T.Mesh(G('jarGlass|' + k, () => new T.CylinderGeometry(r, r, h, 28)), glassMat);
    glass.position.y = h / 2; g.add(glass);
    const fill = new T.Mesh(G('jarFill|' + k, () => new T.CylinderGeometry(r * 0.86, r * 0.86, h * 0.72, 24)), jarFillMat(fillCol));
    fill.position.y = h * 0.38; fill.receiveShadow = true; g.add(fill);
    const lid = new T.Mesh(G('jarLid|' + k, () => new T.CylinderGeometry(r * 1.03, r * 1.03, 0.035, 26)), oakTop);
    lid.position.y = h + 0.018; lid.castShadow = true; g.add(lid);
    const cork = new T.Mesh(G('jarCork|' + k, () => new T.CylinderGeometry(r * 0.9, r * 0.9, 0.03, 20)), corkMat);
    cork.position.y = h + 0.045; g.add(cork);
    if (label) {
      const lm = new T.Mesh(G('jarLabel|' + k, () => new T.CylinderGeometry(r * 0.905, r * 0.905, h * 0.36, 20, 1, true, -0.95, 1.9)), jarLabelMat(label));
      lm.position.y = h * 0.42; g.add(lm);
    }
    return g;
  }

  /* ================= plants ================= */
  const leafTexA = R.pixTex(128, 256, (x, y) => {
    const u = x / 128, v = 1 - y / 256; // v: 0 base -> 1 tip
    const mid = 0.5 + 0.03 * Math.sin(v * 4);
    const d = Math.abs(u - mid);
    const vein = Math.exp(-Math.pow(d / 0.022, 2));
    const sv = Math.exp(-Math.pow((((v * 10 + d * 8) % 1) - 0.5) / 0.07, 2)) * Math.exp(-d * 4);
    const n = R.fbm(x * 0.05, y * 0.025, 43, 3);
    let c = R.mix3([34, 70, 34], [66, 110, 52], R.clamp((0.45 - d) * 1.5, 0, 1) * 0.55 + n * 0.45);
    const vv = R.clamp(vein * 0.8 + sv * 0.55, 0, 1) * 0.55;
    c = R.mix3(c, [150, 184, 110], vv);
    return c;
  }, { clamp: true });
  const leafTexB = R.pixTex(128, 256, (x, y) => {
    const u = x / 128, v = 1 - y / 256;
    const mid = 0.5;
    const d = Math.abs(u - mid);
    const vein = Math.exp(-Math.pow(d / 0.022, 2));
    const n = R.fbm(x * 0.05, y * 0.025, 47, 3);
    let c = R.mix3([54, 92, 48], [104, 142, 76], R.clamp((0.45 - d) * 1.5, 0, 1) * 0.5 + n * 0.5);
    c = R.mix3(c, [176, 200, 138], vein * 0.45);
    return c;
  }, { clamp: true });
  const leafMatA = new T.MeshStandardMaterial({ map: leafTexA, roughness: 0.5, envMapIntensity: 0.6, side: T.DoubleSide });
  const leafMatB = new T.MeshStandardMaterial({ map: leafTexB, roughness: 0.55, envMapIntensity: 0.6, side: T.DoubleSide });
  function leafGeo(len, wid, curl, fold) {
    const s = new T.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(wid * 0.62, len * 0.12, wid * 0.55, len * 0.68, 0, len);
    s.bezierCurveTo(-wid * 0.55, len * 0.68, -wid * 0.62, len * 0.12, 0, 0);
    const g = new T.ShapeGeometry(s, 10);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), t = y / len;
      const nx = x / (wid * 0.5);
      pos.setZ(i, -curl * t * t * len - Math.abs(nx) * fold * wid * 0.5);
      pos.setX(i, x * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, t * 1.1))));
      uv.setXY(i, 0.5 + x / wid, t);
    }
    g.computeVertexNormals();
    return g;
  }
  const leafGeoBig = leafGeo(0.34, 0.2, 0.45, 0.35);
  const leafGeoMid = leafGeo(0.24, 0.14, 0.4, 0.3);
  const leafGeoSmall = leafGeo(0.14, 0.085, 0.35, 0.25);

  const wickerMat = (function () {
    const wc = R.tex(256, 256, (g, w, h) => {
      g.fillStyle = '#a97a45'; g.fillRect(0, 0, w, h);
      const rows = 8;
      for (let r = 0; r < rows; r += 2) {
        g.fillStyle = '#bb8b52'; g.fillRect(0, r * h / rows, w, h / rows);
        g.fillStyle = 'rgba(80,50,22,0.35)'; g.fillRect(0, (r + 1) * h / rows - 2, w, 3);
      }
      g.strokeStyle = 'rgba(70,42,18,0.5)'; g.lineWidth = 4;
      for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.strokeStyle = 'rgba(230,190,130,0.3)'; g.lineWidth = 2;
      for (let x = 16; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    });
    return new T.MeshStandardMaterial({ map: wc, roughness: 0.85, envMapIntensity: 0.5, side: T.DoubleSide });
  })();

  /* ---------- bentwood chair (승인 시안 그대로, 재사용 빌더) ---------- */
  const chairWoodMat = woodMat(oakSet, 0.6, 0.6, { clearcoat: 0.4, clearcoatRoughness: 0.25 });
  const cushionMat = new T.MeshStandardMaterial({ color: new T.Color('#96603a'), roughness: 0.78, envMapIntensity: 0.5 });
  const chairLegGeo = new T.CylinderGeometry(0.02, 0.014, 0.44, 10);
  const chairSeatGeo = new T.CylinderGeometry(0.215, 0.205, 0.045, 30);
  const chairCushionGeo = new T.CylinderGeometry(0.19, 0.2, 0.03, 28);
  const chairUpGeo = new T.CylinderGeometry(0.018, 0.02, 0.46, 10);
  const chairHoopGeo = new T.TorusGeometry(0.17, 0.02, 10, 30, Math.PI);
  const chairHoop2Geo = new T.TorusGeometry(0.095, 0.015, 8, 24, Math.PI);
  const chairRailGeo = new T.TorusGeometry(0.17, 0.012, 8, 26, Math.PI);
  function makeChair() {
    const g = new T.Group();
    const wm = chairWoodMat;
    // seat
    const seat = new T.Mesh(chairSeatGeo, wm);
    seat.position.y = 0.45; seat.castShadow = true; seat.receiveShadow = true; g.add(seat);
    const cushion = new T.Mesh(chairCushionGeo, cushionMat);
    cushion.position.y = 0.478; cushion.castShadow = true; g.add(cushion);
    // legs
    [[-0.145, -0.145], [0.145, -0.145], [-0.145, 0.145], [0.145, 0.145]].forEach((p) => {
      const leg = new T.Mesh(chairLegGeo, wm);
      leg.position.set(p[0] * 1.12, 0.22, p[1] * 1.12); leg.rotation.set(-p[1] * 0.5, 0, p[0] * 0.5); leg.castShadow = true; g.add(leg);
    });
    // backrest : two rear uprights + curved bentwood hoop + inner ring
    [-0.155, 0.155].forEach((bx) => {
      const up = new T.Mesh(chairUpGeo, wm);
      up.position.set(bx, 0.68, -0.19); up.rotation.x = 0.14; up.castShadow = true; g.add(up);
    });
    const hoop = new T.Mesh(chairHoopGeo, wm);
    hoop.position.set(0, 0.9, -0.14); hoop.rotation.x = 0.14; hoop.castShadow = true; g.add(hoop);
    const hoop2 = new T.Mesh(chairHoop2Geo, wm);
    hoop2.position.set(0, 0.8, -0.125); hoop2.rotation.x = 0.14; hoop2.castShadow = true; g.add(hoop2);
    const rail = new T.Mesh(chairRailGeo, wm);
    rail.position.set(0, 0.55, -0.19); rail.rotation.x = 0.14; rail.castShadow = true; g.add(rail);
    return g;
  }

  /* ---------- small cafe table (item) ---------- */
  const ironMat = new T.MeshStandardMaterial({ color: new T.Color('#2e2a26'), metalness: 0.85, roughness: 0.45, envMapIntensity: 1.0 });
  const brassMat = new T.MeshStandardMaterial({ color: new T.Color('#d2a251'), metalness: 0.95, roughness: 0.22, envMapIntensity: 1.9 });
  const brassColMat = new T.MeshStandardMaterial({ color: new T.Color('#c79a4e'), metalness: 0.92, roughness: 0.28, envMapIntensity: 1.6 });
  function makeCafeTable() {
    const g = new T.Group();
    M3.add(g, G('cafeTableBase', () => R.flutedLathe([[0.0001, 0], [0.20, 0], [0.235, 0.018], [0.16, 0.05], [0.07, 0.068], [0.04, 0.11], [0.04, 0.52], [0.055, 0.54], [0.055, 0.58], [0.0001, 0.58]], 32, null)), ironMat, [0, 0, 0]);
    M3.add(g, G('cafeTableCol', () => new T.CylinderGeometry(0.045, 0.045, 0.1, 20)), brassColMat, [0, 0.55, 0]);
    const TT = 0.62;
    const topProf = [[0.0001, TT - 0.055], [0.35, TT - 0.055], [0.4, TT - 0.04], [0.42, TT - 0.018], [0.42, TT - 0.002], [0.405, TT], [0.0001, TT]];
    const topMesh = new T.Mesh(G('cafeTableTop', () => R.flutedLathe(topProf, 48, null)), walTop);
    topMesh.castShadow = true; topMesh.receiveShadow = true; g.add(topMesh);
    const edgeRing = new T.Mesh(G('cafeTableRing', () => new T.TorusGeometry(0.42, 0.015, 10, 48)), brassColMat);
    edgeRing.rotation.x = Math.PI / 2; edgeRing.position.y = TT - 0.016; g.add(edgeRing);
    return g;
  }

  /* ================= plants (승인 시안 빌더) ================= */
  const plantTerraMat = new T.MeshPhysicalMaterial({ color: new T.Color('#b5653f'), roughness: 0.72, envMapIntensity: 0.5, bumpMap: plasterBox.bump, bumpScale: 0.25 });
  const plantPotGeo = R.flutedLathe([[0.0001, 0], [0.2, 0], [0.26, 0.02], [0.3, 0.3], [0.33, 0.32], [0.335, 0.365], [0.3, 0.375], [0.285, 0.33], [0.25, 0.04], [0.0001, 0.04]], 44, { n: 1, amp: 0, fn: () => 1 });
  const plantSoilMat = new T.MeshStandardMaterial({ color: new T.Color('#3d2a1c'), roughness: 0.98 });
  const plantSoilGeo = new T.CylinderGeometry(0.28, 0.28, 0.02, 28);
  const plantStemMat = new T.MeshStandardMaterial({ color: new T.Color('#5a6b3a'), roughness: 0.8 });
  function makeBigPlant(s) {
    const g = new T.Group();
    const pot = new T.Mesh(plantPotGeo, plantTerraMat);
    pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
    const soil = new T.Mesh(plantSoilGeo, plantSoilMat);
    soil.position.y = 0.33; g.add(soil);
    // stems + leaves
    const pr = R.rng(71);
    const stems = [
      { lean: [0.1, 0.05], h: 0.62, n: 7, geo: leafGeoBig },
      { lean: [-0.22, 0.08], h: 0.52, n: 6, geo: leafGeoBig },
      { lean: [0.16, -0.16], h: 0.46, n: 6, geo: leafGeoMid }
    ];
    const stemMat = plantStemMat;
    stems.forEach((st, si) => {
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(0, 0.33, 0), new T.Vector3(st.lean[0] * 0.5, 0.33 + st.h * 0.55, st.lean[1] * 0.5), new T.Vector3(st.lean[0], 0.33 + st.h, st.lean[1])
      ]);
      const stem = new T.Mesh(G('plantStem' + si, () => R.sweep(curve, (t) => 0.016 * (1 - t * 0.55), { segments: 14, radial: 7 })), stemMat);
      stem.castShadow = true; g.add(stem);
      for (let i = 0; i < st.n; i++) {
        const t = 0.3 + (i / (st.n - 1)) * 0.68;
        const p = curve.getPointAt(t);
        const a = i * 2.4 + si * 0.8;
        const leaf = new T.Mesh(st.geo, i % 3 === 2 ? leafMatB : leafMatA);
        leaf.position.set(p.x, p.y, p.z);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = a;
        leaf.rotation.x = -(0.35 + pr() * 0.75) - (1 - t) * 0.4;
        leaf.rotation.z = (pr() - 0.5) * 0.5;
        leaf.scale.setScalar(0.8 + t * 0.45 + pr() * 0.15);
        leaf.castShadow = true; leaf.receiveShadow = true; g.add(leaf);
      }
    });
    g.scale.setScalar(s || 1);
    return g;
  }

  const herbTerraMat = new T.MeshPhysicalMaterial({ color: new T.Color('#c27a50'), roughness: 0.72, envMapIntensity: 0.5 });
  const herbPotGeo = R.flutedLathe([[0.0001, 0], [0.055, 0], [0.075, 0.01], [0.088, 0.1], [0.098, 0.108], [0.1, 0.125], [0.088, 0.128], [0.08, 0.1], [0.068, 0.014], [0.0001, 0.014]], 28, null);
  function makeHerbPot(s) {
    const g = new T.Group();
    const pot = new T.Mesh(herbPotGeo, herbTerraMat);
    pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
    const pr = R.rng(Math.round(s * 1000) + 5);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.2, tilt = 0.4 + pr() * 0.8;
      const leaf = new T.Mesh(leafGeoSmall, i % 2 ? leafMatA : leafMatB);
      leaf.position.set(Math.cos(a) * 0.03, 0.105 + (i % 3) * 0.018, Math.sin(a) * 0.03);
      leaf.rotation.order = 'YXZ'; leaf.rotation.y = a; leaf.rotation.x = -tilt;
      leaf.scale.setScalar(0.75 + pr() * 0.5);
      leaf.castShadow = true; g.add(leaf);
    }
    g.scale.setScalar(s || 1);
    return g;
  }

  /* ================= chalkboard menu texture ================= */
  function drawMenu(c, w, h) {
    c.fillStyle = '#2c322e'; c.fillRect(0, 0, w, h);
    const pr = R.rng(12);
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,255,255,' + pr() * 0.035 + ')'; c.fillRect(pr() * w, pr() * h, 20 + pr() * 50, 8 + pr() * 20); }
    c.strokeStyle = 'rgba(244,236,220,0.75)'; c.lineWidth = 4; c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = '#f3ead8'; c.textAlign = 'center';
    c.font = '400 58px JuaK'; c.fillText('BAKERY', w / 2, 86);
    c.font = '700 20px PretendardK'; c.fillStyle = '#e9c98a'; c.fillText('— TODAY —', w / 2, 120);
    c.textAlign = 'left'; c.font = '400 27px JuaK'; c.fillStyle = '#f3ead8';
    const items = [['크루아상', '3.5'], ['바게트', '4.0'], ['브리오슈', '4.5'], ['딸기 케이크', '6.5'], ['과일 타르트', '5.5'], ['도넛', '3.0']];
    items.forEach((it, i) => {
      const y = 166 + i * 34;
      c.fillText(it[0], 40, y); c.textAlign = 'right'; c.fillStyle = '#e9c98a'; c.fillText(it[1], w - 40, y); c.textAlign = 'left'; c.fillStyle = '#f3ead8';
      c.strokeStyle = 'rgba(243,234,216,0.18)'; c.lineWidth = 1.5; c.setLineDash([2, 5]);
      c.beginPath(); c.moveTo(40 + c.measureText(it[0]).width + 8, y - 8); c.lineTo(w - 64, y - 8); c.stroke(); c.setLineDash([]);
    });
    // small chalk croissant doodle
    c.strokeStyle = '#e9c98a'; c.lineWidth = 3.5; c.beginPath(); c.arc(w / 2, 350, 26, 0.5, Math.PI - 0.5); c.stroke();
    c.beginPath(); c.arc(w / 2, 350, 15, 0.6, Math.PI - 0.6); c.stroke();
  }
  const wallMenuTex = R.tex(300, 380, (c, w, h) => drawMenu(c, w, h));

  /* ================= Edison bulb (승인 시안 값 그대로) ================= */
  const bulbProf = [[0.0001, 0.05], [0.014, 0.045], [0.024, 0.03], [0.038, 0.005], [0.047, -0.03], [0.047, -0.06], [0.038, -0.088], [0.02, -0.104], [0.0001, -0.108]];
  const bulbGeo = R.flutedLathe(bulbProf, 20, null);
  const bulbGlass = new T.MeshPhysicalMaterial({ color: new T.Color('#ffddb0'), roughness: 0.06, metalness: 0, transmission: 0.9, thickness: 0.03, ior: 1.45, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, attenuationColor: new T.Color('#ffb46a'), attenuationDistance: 0.22, transparent: false });
  const filMatBase = new T.MeshBasicMaterial({ color: new T.Color('#ffb055'), toneMapped: false });
  const bulbFilGeo1 = new T.TorusGeometry(0.018, 0.0055, 6, 16);
  const bulbFilGeo2 = new T.CylinderGeometry(0.004, 0.004, 0.07, 5);
  const bulbSockMat = new T.MeshStandardMaterial({ color: new T.Color('#c99a48'), metalness: 0.92, roughness: 0.3, envMapIntensity: 1.6 });
  const bulbCapMat = new T.MeshStandardMaterial({ color: new T.Color('#3a2e22'), metalness: 0.6, roughness: 0.45, envMapIntensity: 1.0 });
  const sockGeo = new T.CylinderGeometry(0.022, 0.026, 0.055, 14);
  const glowTexCache = {};
  function makeGlowSpriteShared(hex, size, opacity) {
    const key = hex.replace('#', '');
    if (!glowTexCache[key]) {
      const r = parseInt(key.substring(0, 2), 16), gg = parseInt(key.substring(2, 4), 16), b = parseInt(key.substring(4, 6), 16);
      glowTexCache[key] = M3.canvasTex(128, 128, (g) => {
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.18, 'rgba(' + r + ',' + gg + ',' + b + ',1)');
        gr.addColorStop(0.45, 'rgba(' + r + ',' + gg + ',' + b + ',0.45)');
        gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      });
    }
    const m = new T.SpriteMaterial({ map: glowTexCache[key], color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: opacity == null ? 1 : opacity, toneMapped: false });
    m.userData.perItem = true;
    const s = new T.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  }
  // bulb unit whose socket centre sits at (0,0,0); bulb hangs below
  function addBulbUnit(parent, x, y, z, sc, filMat) {
    const s = sc || 1;
    const sock = new T.Mesh(sockGeo, bulbSockMat); sock.position.set(x, y, z); sock.scale.setScalar(s); sock.castShadow = true; parent.add(sock);
    const bulge = new T.Mesh(bulbGeo, bulbGlass); bulge.position.set(x, y - 0.058 * s, z); bulge.scale.setScalar(s); parent.add(bulge);
    const fil = new T.Mesh(bulbFilGeo1, filMat || filMatBase);
    fil.rotation.x = Math.PI / 2; fil.position.set(x, y - 0.103 * s, z); fil.scale.setScalar(s); parent.add(fil);
    const fil2 = new T.Mesh(bulbFilGeo2, filMat || filMatBase);
    fil2.position.set(x, y - 0.068 * s, z); fil2.scale.setScalar(s); parent.add(fil2);
    return bulge;
  }

  /* =====================================================================
     C. static room : 승인 시안의 방·가구·조명 (진열 아이템이 놓일 표면 포함)
     ===================================================================== */
  const CX = -1.6, CZ = -1.44, CT = F + 0.992;                 // counter cabinet centre & top
  const trayX = CX + 0.06, trayZ = CZ + 0.06;
  const TRAYY = CT + 0.0355;                                   // counter tray top
  const plateX = CX + 0.55, plateZ = CZ + 0.12;
  const PLATEY = CT + 0.02;                                    // small plate top
  const TBL = { x: 0.02, z: 0.78, y: F + 0.72, r: 0.52 };     // round cafe table
  let counterTopMesh = null, trayMesh = null, smallPlateMesh = null, tableTopMesh = null;

  /* ================= counter cabinet (back-left) ================= */
  {
    const bodyMat = new T.MeshStandardMaterial({ color: new T.Color('#f1e6d2'), roughness: 0.62, envMapIntensity: 0.5, bumpMap: plasterBox.bump, bumpScale: 0.08 });
    R.add(scene, M3.rboxGeo(1.62, 0.92, 0.52, 0.03, 0.015), bodyMat, [CX, F + 0.46, CZ]);
    // countertop oak slab
    counterTopMesh = R.add(scene, M3.rboxGeo(1.72, 0.075, 0.62, 0.045, 0.025), oakTop, [CX, F + 0.955, CZ + 0.04]);
    // doors : shaker frames + brass knobs
    [-0.4, 0.4].forEach((dx) => {
      R.add(scene, M3.rboxGeo(0.7, 0.68, 0.03, 0.03, 0.012), bodyMat, [CX + dx, F + 0.44, CZ + 0.262]);
      R.add(scene, M3.rboxGeo(0.54, 0.52, 0.024, 0.025, 0.01), new T.MeshStandardMaterial({ color: new T.Color('#e9dcc4'), roughness: 0.6, envMapIntensity: 0.45 }), [CX + dx, F + 0.44, CZ + 0.272]);
      const k = new T.Mesh(new T.SphereGeometry(0.032, 16, 12), new T.MeshStandardMaterial({ color: new T.Color('#d9a84f'), metalness: 0.95, roughness: 0.2, envMapIntensity: 1.8 }));
      k.position.set(CX + dx + (dx < 0 ? 0.26 : -0.26), F + 0.5, CZ + 0.3); k.castShadow = true; scene.add(k);
    });
    // drawer strip
    R.add(scene, M3.rboxGeo(1.52, 0.14, 0.025, 0.02, 0.01), bodyMat, [CX, F + 0.86, CZ + 0.265]);
    const dk = new T.Mesh(new T.SphereGeometry(0.026, 14, 12), new T.MeshStandardMaterial({ color: new T.Color('#d9a84f'), metalness: 0.95, roughness: 0.2, envMapIntensity: 1.8 }));
    dk.position.set(CX, F + 0.86, CZ + 0.29); dk.castShadow = true; scene.add(dk);

    // empty oak tray on the counter (croissants land here) + small plate
    trayMesh = R.add(scene, M3.rboxGeo(0.56, 0.035, 0.38, 0.05, 0.015), oakMat, [trayX, CT + 0.018, trayZ], { rot: [0, 0.08, 0] });
    const plateMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f5efe3'), roughness: 0.12, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.15 });
    smallPlateMesh = new T.Mesh(R.flutedLathe([[0.0001, 0], [0.08, 0], [0.12, 0.012], [0.125, 0.02], [0.118, 0.022], [0.075, 0.01], [0.0001, 0.008]], 40, null), plateMat);
    smallPlateMesh.position.set(plateX, CT, plateZ); smallPlateMesh.castShadow = true; smallPlateMesh.receiveShadow = true; scene.add(smallPlateMesh);
  }

  /* ================= wall shelves above counter ================= */
  {
    const shelfX = -1.6, z0 = -D / 2 + 0.16;
    [[2.12, 0], [2.6, 1]].forEach(([sy, idx]) => {
      R.add(scene, M3.rboxGeo(1.52, 0.055, 0.28, 0.03, 0.018), oakTop, [shelfX, sy, z0]);
      const brass = new T.MeshStandardMaterial({ color: new T.Color('#c99a48'), metalness: 0.92, roughness: 0.3, envMapIntensity: 1.5 });
      [-0.6, 0.6].forEach((bx) => {
        R.add(scene, M3.rboxGeo(0.035, 0.17, 0.035, 0.012, 0.006), brass, [shelfX + bx, sy - 0.105, z0 - 0.09]);
        R.add(scene, M3.rboxGeo(0.035, 0.035, 0.22, 0.012, 0.006), brass, [shelfX + bx, sy - 0.19, z0 - 0.02]);
      });
      if (idx === 0) {
        const j1 = makeJar(0.062, 0.2, '#f2ead8', 'FLOUR'); j1.position.set(shelfX - 0.6, sy + 0.03, z0); scene.add(j1);
        const j2 = makeJar(0.058, 0.17, '#f7f1e2', 'SUGAR'); j2.position.set(shelfX - 0.44, sy + 0.03, z0 + 0.02); scene.add(j2);
        const j3 = makeJar(0.055, 0.19, '#6b4426', 'COCOA'); j3.position.set(shelfX - 0.29, sy + 0.03, z0); scene.add(j3);
        // stacked plates
        for (let i = 0; i < 4; i++) {
          const pl = new T.Mesh(new T.CylinderGeometry(0.085, 0.07, 0.014, 28), ceramicMat);
          pl.position.set(shelfX - 0.06, sy + 0.04 + i * 0.016, z0 + 0.01); pl.castShadow = true; scene.add(pl);
        }
        // boule + basket
        const boule = new T.Mesh(new T.SphereGeometry(0.085, 26, 18), briocheMat);
        boule.scale.set(1.12, 0.72, 1.12); boule.position.set(shelfX + 0.16, sy + 0.085, z0 + 0.01); boule.castShadow = true; scene.add(boule);
        // little plant pot
        const pp = makeHerbPot(0.62); pp.position.set(shelfX + 0.5, sy + 0.03, z0 + 0.01); scene.add(pp);
      } else {
        const j4 = makeJar(0.06, 0.22, '#c99a5a', 'BEANS'); j4.position.set(shelfX - 0.58, sy + 0.03, z0); scene.add(j4);
        const j5 = makeJar(0.05, 0.15, '#e8b34a', 'HONEY'); j5.position.set(shelfX - 0.42, sy + 0.03, z0 + 0.02); scene.add(j5);
        // baguettes leaning in a basket
        const bk = new T.Group(); bk.position.set(shelfX + 0.05, sy + 0.03, z0); scene.add(bk);
        const wb = new T.Mesh(new T.CylinderGeometry(0.11, 0.085, 0.14, 22, 1, true), wickerMat); wb.castShadow = true; bk.add(wb);
        const wbBase = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.01, 22), wickerMat); wbBase.position.y = -0.065; bk.add(wbBase);
        const b1 = makeBaguette(0.5); b1.position.set(-0.03, 0.02, 0); b1.rotation.set(0.15, 0.2, 1.25); bk.add(b1);
        const b2 = makeBaguette(0.5); b2.position.set(0.04, 0.02, -0.02); b2.rotation.set(-0.12, 0.5, 1.05); bk.add(b2);
        // teapot
        const tp = new T.Group(); tp.position.set(shelfX + 0.48, sy + 0.03, z0 + 0.01); scene.add(tp);
        const tpMat = new T.MeshPhysicalMaterial({ color: new T.Color('#e9dcc6'), roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
        const tpb = new T.Mesh(new T.SphereGeometry(0.085, 24, 18), tpMat); tpb.scale.set(1, 0.85, 1); tpb.position.y = 0.075; tpb.castShadow = true; tp.add(tpb);
        const tpl = new T.Mesh(new T.CylinderGeometry(0.04, 0.05, 0.03, 18), tpMat); tpl.position.y = 0.15; tp.add(tpl);
        const tpk = new T.Mesh(new T.SphereGeometry(0.02, 12, 10), tpMat); tpk.position.y = 0.178; tp.add(tpk);
        const spout = new T.Mesh(new T.CylinderGeometry(0.016, 0.024, 0.1, 12), tpMat); spout.position.set(0.095, 0.09, 0); spout.rotation.z = -0.85; tp.add(spout);
        const hdl = new T.Mesh(new T.TorusGeometry(0.045, 0.011, 8, 18, Math.PI * 1.2), tpMat); hdl.position.set(-0.075, 0.08, 0); hdl.rotation.z = 1.4; tp.add(hdl);
      }
    });
  }

  /* ================= chalkboard menu (left wall) ================= */
  {
    const g = new T.Group();
    g.position.set(-W / 2 + 0.035, 2.3, -0.5); g.rotation.y = Math.PI / 2; scene.add(g);
    R.add(g, M3.rboxGeo(0.76, 0.94, 0.05, 0.03, 0.015), walMat, [0, 0, 0]);
    const face = new T.Mesh(new T.PlaneGeometry(0.66, 0.84), new T.MeshStandardMaterial({ map: wallMenuTex, roughness: 0.85 }));
    face.position.z = 0.028; g.add(face);
  }

  /* ================= glass pastry showcase (right side) ================= */
  const SH = new T.Group();
  SH.position.set(1.42, F, -0.22); SH.rotation.y = -0.12;
  scene.add(SH);
  {
    const cW = 1.1, cD = 0.72, baseH = 0.6;
    // base cabinet (walnut) + cream panel + brass pull
    R.add(SH, M3.rboxGeo(cW, baseH, cD, 0.04, 0.02), woodMat(walSet, 0.9, 0.6), [0, baseH / 2, 0]);
    R.add(SH, M3.rboxGeo(cW - 0.14, baseH - 0.16, 0.025, 0.03, 0.012), new T.MeshStandardMaterial({ color: new T.Color('#efe4d0'), roughness: 0.6, envMapIntensity: 0.5 }), [0, baseH / 2 + 0.01, cD / 2 + 0.004]);
    const pull = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.3, 12), brassMat);
    pull.rotation.z = Math.PI / 2; pull.position.set(0, baseH - 0.12, cD / 2 + 0.05); pull.castShadow = true; SH.add(pull);
    [-0.13, 0.13].forEach((dx) => { const st = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.04, 8), brassMat); st.rotation.x = Math.PI / 2; st.position.set(dx, baseH - 0.12, cD / 2 + 0.032); SH.add(st); });
    // oak counter slab on base
    const topY = baseH + 0.035;
    R.add(SH, M3.rboxGeo(cW + 0.08, 0.07, cD + 0.08, 0.045, 0.022), oakTop, [0, baseH + 0.015, 0]);
    // glass case : half-cylinder curved front, centre on the back panel plane
    const gH = 0.88, gR = 0.54, gz = -(cD / 2 - 0.07);
    const gStart = topY + 0.02, gTop = gStart + gH;
    const glassCase = new T.MeshPhysicalMaterial({ color: new T.Color('#ffffff'), roughness: 0.0, metalness: 0, transmission: 0.98, thickness: 0.003, ior: 1.5, clearcoat: 0.4, clearcoatRoughness: 0.01, envMapIntensity: 1.7, envMap: envGlass, specularIntensity: 0.9, attenuationColor: new T.Color('#ffffff'), attenuationDistance: 5.0, transparent: false });
    const curved = new T.Mesh(new T.CylinderGeometry(gR, gR, gH, 44, 1, true, -Math.PI / 2, Math.PI), glassCase);
    curved.position.set(0, gStart + gH / 2, gz); curved.castShadow = false; curved.receiveShadow = false; SH.add(curved);
    // back panel (oak)
    R.add(SH, M3.rboxGeo(cW - 0.04, gH, 0.04, 0.02, 0.012), oakMat, [0, gStart + gH / 2, gz + 0.01]);
    // top glass (half disc)
    function halfDisc(r) {
      const s2 = new T.Shape(); s2.moveTo(-r, 0); s2.absarc(0, 0, r, Math.PI, 0, true); s2.closePath();
      const g2 = new T.ShapeGeometry(s2, 26); g2.rotateX(Math.PI / 2); return g2;
    }
    const topGlass = new T.Mesh(halfDisc(gR), glassCase);
    topGlass.position.set(0, gTop, gz); topGlass.castShadow = false; SH.add(topGlass);
    // brass top rim following the curve + corner posts
    const rim = new T.Mesh(new T.TorusGeometry(gR + 0.008, 0.017, 10, 52, Math.PI), brassMat);
    rim.rotation.x = Math.PI / 2; rim.position.set(0, gTop, gz); SH.add(rim);
    [[-1, 0], [1, 0]].forEach((c) => {
      const post = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, gH + 0.02, 12), brassMat);
      post.position.set(c[0] * (gR - 0.012), gStart + gH / 2, gz + 0.02); post.castShadow = true; SH.add(post);
    });
    // mid glass shelf (half disc)
    const shelf = new T.Mesh(halfDisc(gR - 0.04), new T.MeshPhysicalMaterial({ color: new T.Color('#ffffff'), roughness: 0.0, transmission: 0.96, thickness: 0.003, ior: 1.5, envMapIntensity: 1.3, envMap: envGlass, clearcoat: 0.3, transparent: false }));
    shelf.position.set(0, gStart + gH * 0.5, gz); SH.add(shelf);
    // interior warm spotlight
    const cs = new T.SpotLight(0xffb264, 2.6, 2.0, 1.15, 0.85, 2.0);
    cs.position.set(0, gTop - 0.05, gz + 0.3); cs.target.position.set(0, gStart + 0.18, gz + 0.24);
    cs.castShadow = true; cs.shadow.mapSize.set(512, 512); cs.shadow.camera.near = 0.05; cs.shadow.camera.far = 2.0; cs.shadow.bias = -0.0008; cs.shadow.normalBias = 0.01;
    SH.add(cs); SH.add(cs.target);
    warmSpots.push({ light: cs, day: 2.6, night: 4.2 });
    const cp = new T.PointLight(0xffb264, 0.1, 1.5, 2); cp.position.set(0, gStart + gH * 0.72, gz + 0.28); SH.add(cp);
    warmPoints.push({ light: cp, day: 0.1, night: 0.55 });

    // ----- goodies inside the case (승인 시안 그대로) -----
    const deckY = gStart + 0.004, shelfY = gStart + gH * 0.5 + 0.012;
    const boardMat = new T.MeshPhysicalMaterial({ color: new T.Color('#efe6d6'), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.8 });
    const plateMat2 = new T.MeshPhysicalMaterial({ color: new T.Color('#f5efe3'), roughness: 0.12, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
    // bottom deck (z from gz to gz+gR): board + croissants at left/back
    R.add(SH, M3.rboxGeo(0.42, 0.022, 0.36, 0.04, 0.012), boardMat, [-0.24, deckY + 0.011, gz + 0.2]);
    const sc1 = makeCroissant(0.62, 0.4); sc1.position.set(-0.3, deckY + 0.03, gz + 0.22); SH.add(sc1);
    const sc2 = makeCroissant(0.6, -0.7); sc2.position.set(-0.15, deckY + 0.03, gz + 0.15); SH.add(sc2);
    // plate + cake slice front-centre
    const pl1 = new T.Mesh(R.flutedLathe([[0.0001, 0], [0.06, 0], [0.09, 0.009], [0.095, 0.015], [0.088, 0.017], [0.055, 0.008], [0.0001, 0.006]], 32, null), plateMat2);
    pl1.position.set(0.06, deckY, gz + 0.3); pl1.castShadow = true; pl1.receiveShadow = true; SH.add(pl1);
    const csl = makeCakeSlice(0.64); csl.position.set(0.06, deckY + 0.018, gz + 0.3); csl.rotation.y = -2.4; SH.add(csl);
    // tartlet + pink donut
    const tart1 = makeTart(0.062, 1.0); tart1.position.set(-0.32, deckY + 0.004, gz + 0.38); SH.add(tart1);
    const dnP = makeDonut('pink', 0.6); dnP.position.set(0.29, deckY + 0.004, gz + 0.2); SH.add(dnP);
    // upper shelf : brioche x2, sugared donut, choco donut, tartlet, croissant
    const br1 = makeBrioche(0.76); br1.position.set(-0.3, shelfY, gz + 0.15); SH.add(br1);
    const br2 = makeBrioche(0.74); br2.position.set(-0.17, shelfY, gz + 0.3); SH.add(br2);
    const dnS = makeDonut('sugar', 0.6); dnS.position.set(0.02, shelfY, gz + 0.36); SH.add(dnS);
    const dnC = makeDonut('choco', 0.58); dnC.position.set(0.2, shelfY, gz + 0.2); SH.add(dnC);
    const tart2 = makeTart(0.06, 1.0); tart2.position.set(0.31, shelfY, gz + 0.34); SH.add(tart2);
    const sc3 = makeCroissant(0.52, 2.2); sc3.position.set(0.08, shelfY, gz + 0.13); SH.add(sc3);
  }

  /* ================= round cafe table + bentwood chairs + braided rug ================= */
  {
    const TX = TBL.x, TZ = TBL.z;
    // braided rug
    const rugTex = R.tex(512, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      const cols = ['#c8a57a', '#ad8658', '#dcc39a', '#96724a', '#e3cfa9', '#b89468'];
      for (let r = 250; r > 4; r -= 9) {
        g.strokeStyle = cols[Math.floor(r / 9) % cols.length];
        g.lineWidth = 8;
        g.beginPath();
        for (let a = 0; a <= 64; a++) {
          const th = a / 64 * TAU;
          const rr = r + Math.sin(th * 14 + r * 0.3) * 1.6;
          const x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr;
          if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();
      }
      // soft shading & noise
      const rg = g.createRadialGradient(cx, cy, 20, cx, cy, 260);
      rg.addColorStop(0, 'rgba(255,240,215,0.18)'); rg.addColorStop(1, 'rgba(80,50,25,0.22)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
    const rugBump = R.pixTex(256, 256, (x, y) => {
      const r = Math.hypot(x - 128, y - 128);
      const v = 128 + 60 * Math.sin(r * 0.7) + (R.hash(x, y, 5) - 0.5) * 40;
      return [R.clamp(v, 0, 255), R.clamp(v, 0, 255), R.clamp(v, 0, 255)];
    }, { linear: true, repeat: [2, 2] });
    const rug = new T.Mesh(new T.CircleGeometry(1.02, 64), new T.MeshStandardMaterial({ map: rugTex, bumpMap: rugBump, bumpScale: 0.5, roughness: 0.95, transparent: true }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(TX, F + 0.012, TZ + 0.02); rug.receiveShadow = true; rug.castShadow = false; scene.add(rug);

    const tbl = new T.Group(); tbl.position.set(TX, F, TZ); scene.add(tbl);
    const TT = 0.72;
    // cast iron base + brass column
    M3.add(tbl, R.flutedLathe([[0.0001, 0], [0.26, 0], [0.3, 0.02], [0.2, 0.055], [0.08, 0.075], [0.045, 0.12], [0.045, 0.6], [0.06, 0.62], [0.06, 0.66], [0.0001, 0.66]], 36, null), ironMat, [0, 0, 0]);
    M3.add(tbl, new T.CylinderGeometry(0.05, 0.05, 0.12, 20), brassColMat, [0, TT - 0.1, 0]);
    // walnut top (lathe with rounded edge) + brass edge
    const topProf = [[0.0001, TT - 0.06], [0.44, TT - 0.06], [0.5, TT - 0.045], [0.52, TT - 0.02], [0.52, TT - 0.002], [0.505, TT], [0.0001, TT]];
    tableTopMesh = new T.Mesh(R.flutedLathe(topProf, 56, null), walTop);
    tableTopMesh.castShadow = true; tableTopMesh.receiveShadow = true; tbl.add(tableTopMesh);
    const edgeRing = new T.Mesh(new T.TorusGeometry(0.52, 0.017, 10, 56), brassColMat);
    edgeRing.rotation.x = Math.PI / 2; edgeRing.position.y = TT - 0.018; tbl.add(edgeRing);

    // two bentwood chairs as in the approved mock
    const ch1 = makeChair(); ch1.position.set(-0.86, F, 0.98); ch1.rotation.y = 1.25; scene.add(ch1);
    const ch2 = makeChair(); ch2.position.set(0.95, F, 1.02); ch2.rotation.y = -1.15; scene.add(ch2);
  }

  /* ================= herbs on window sill (승인 시안 그대로) ================= */
  {
    const sillY = wyC - wh / 2 + 0.012;
    const h1 = makeHerbPot(0.85); h1.position.set(wxC - 0.4, sillY, -D / 2 + 0.12); scene.add(h1);
    const h2 = makeHerbPot(0.72); h2.position.set(wxC + 0.42, sillY, -D / 2 + 0.1); scene.add(h2);
    const h3 = makeHerbPot(0.62); h3.position.set(wxC + 0.02, sillY, -D / 2 + 0.1); scene.add(h3);
  }

  /* ================= window curtains (승인 시안 그대로) ================= */
  {
    const rodMat = new T.MeshStandardMaterial({ color: new T.Color('#b98b45'), metalness: 0.92, roughness: 0.3, envMapIntensity: 1.5 });
    const rod = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, ww + 0.7, 12), rodMat);
    rod.rotation.z = Math.PI / 2; rod.position.set(wxC, wyC + wh / 2 + 0.17, -D / 2 + 0.13); rod.castShadow = true; scene.add(rod);
    [-1, 1].forEach((sx) => {
      const fin = new T.Mesh(new T.SphereGeometry(0.035, 14, 12), rodMat);
      fin.position.set(wxC + sx * (ww / 2 + 0.36), wyC + wh / 2 + 0.17, -D / 2 + 0.13); scene.add(fin);
    });
    const curMat = new T.MeshStandardMaterial({ color: new T.Color('#f1e5cf'), roughness: 0.92, envMapIntensity: 0.35, side: T.DoubleSide, bumpMap: plasterBox.bump, bumpScale: 0.15 });
    function curtain(x0, side) {
      const g = new T.PlaneGeometry(0.34, wh + 0.42, 18, 4);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const t = (y + (wh + 0.42) / 2) / (wh + 0.42);
        pos.setZ(i, Math.sin(x * 42 + 0.6) * 0.03 * (1.1 - t * 0.35));
        pos.setX(i, x * (0.72 + (1 - t) * 0.32));
      }
      g.computeVertexNormals();
      const m = new T.Mesh(g, curMat);
      m.position.set(x0 + side * 0.14, wyC + 0.05, -D / 2 + 0.14);
      m.castShadow = true; m.receiveShadow = true; scene.add(m);
    }
    curtain(wxC - ww / 2 - 0.12, -1);
    curtain(wxC + ww / 2 + 0.12, 1);
  }

  /* ================= wall clock (left wall) ================= */
  {
    const clk = new T.Group();
    clk.position.set(-W / 2 + 0.035, 2.32, 0.42); clk.rotation.y = Math.PI / 2; scene.add(clk);
    const brass = new T.MeshStandardMaterial({ color: new T.Color('#c4964a'), metalness: 0.92, roughness: 0.28, envMapIntensity: 1.6 });
    R.add(clk, new T.CylinderGeometry(0.26, 0.26, 0.05, 40), brass, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    const faceTex = R.tex(256, 256, (g, w, h) => {
      g.fillStyle = '#f2ead9'; g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.fill();
      g.fillStyle = '#5a4232';
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.save(); g.translate(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.rotate(a + Math.PI / 2); g.fillRect(-3, -12, 6, 24); g.restore(); }
      g.strokeStyle = '#4a3222'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 46, 128 - 34); g.stroke();
      g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 22, 128 - 84); g.stroke();
      g.fillStyle = '#c4964a'; g.beginPath(); g.arc(128, 128, 10, 0, TAU); g.fill();
    });
    const face = new T.Mesh(new T.CircleGeometry(0.235, 40), new T.MeshStandardMaterial({ map: faceTex, roughness: 0.5 }));
    face.position.z = 0.028; clk.add(face);
    const ring = new T.Mesh(new T.TorusGeometry(0.25, 0.022, 10, 44), brass); ring.position.z = 0.03; clk.add(ring);
  }

  /* ================= Edison string lights across the room ================= */
  {
    const wirePts = [];
    const NSEG = 28;
    for (let i = 0; i <= NSEG; i++) {
      const t = i / NSEG;
      const x = -2.32 + 4.64 * t;
      const sag = 0.32 * (1 - Math.pow(2 * t - 1, 2));
      wirePts.push(new T.Vector3(x, 3.12 - sag, -D / 2 + 0.32));
    }
    const wireCurve = new T.CatmullRomCurve3(wirePts);
    const wire = new T.Mesh(new T.TubeGeometry(wireCurve, 72, 0.011, 6, false), new T.MeshStandardMaterial({ color: new T.Color('#2c241d'), roughness: 0.7 }));
    wire.castShadow = false; scene.add(wire);
    const N_BULB = 7;
    const bulbPos = [];
    for (let i = 0; i < N_BULB; i++) {
      const t = (i + 0.5) / N_BULB;
      const p = wireCurve.getPointAt(t);
      // socket + cord drop
      const dropLen = 0.06;
      const sockY = p.y - dropLen - 0.027;
      const drop = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, dropLen + 0.01, 6), bulbCapMat);
      drop.position.set(p.x, p.y - dropLen / 2, p.z); scene.add(drop);
      addBulbUnit(scene, p.x, sockY, p.z, 1, filMatBase);
      const bx = p.x, by = p.y - dropLen - 0.055, bz = p.z;
      bulbPos.push([bx, by, bz]);
      // glow
      const gl = M3.glowSprite('#ffb35c', 0.44, 0.62);
      gl.position.set(bx, by - 0.07, bz + 0.02); scene.add(gl);
      gl.userData.dayScale = 0.44;
      bulbGlowSprites.push(gl);
    }
    // warm lights from the bulbs (no shadows, coexist with spots)
    const p1 = new T.PointLight(0xffb060, 1.0, 5.5, 2); p1.position.set(bulbPos[1][0], bulbPos[1][1] - 0.1, bulbPos[1][2] + 0.1); scene.add(p1);
    const p2 = new T.PointLight(0xffb060, 1.0, 5.5, 2); p2.position.set(bulbPos[4][0], bulbPos[4][1] - 0.1, bulbPos[4][2] + 0.1); scene.add(p2);
    const p3 = new T.PointLight(0xffab58, 0.75, 4.5, 2); p3.position.set(bulbPos[2][0], bulbPos[2][1] - 0.1, bulbPos[2][2] + 0.1); scene.add(p3);
    warmPoints.push({ light: p1, day: 1.0, night: 2.9 });
    warmPoints.push({ light: p2, day: 1.0, night: 2.9 });
    warmPoints.push({ light: p3, day: 0.75, night: 2.2 });
    // warm spotlights over counter & table (with shadows)
    spot([-1.25, 3.05, -0.85], [-1.45, 1.3, -1.15], 0xffb264, 4.6, 0.7, 6.5, true, 6.4);
    spot([0.05, 3.02, 0.12], [0.05, 0.95, 0.72], 0xffb264, 4.2, 0.62, 6.0, true, 5.9);
    spot([1.35, 3.02, 0.5], [1.42, 1.2, -0.05], 0xffb264, 3.2, 0.62, 6.0, false, 4.8);
  }

  /* ================= brass BAKERY plaque on the plinth ================= */
  {
    const plaqueMapC = R.canvas(1024, 192, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#7c5c22'); gr.addColorStop(0.14, '#d9b466'); gr.addColorStop(0.4, '#f2d791'); gr.addColorStop(0.62, '#c9a04e'); gr.addColorStop(0.85, '#e8c97e'); gr.addColorStop(1, '#8a6a28');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const pr = R.rng(6);
      for (let i = 0; i < 180; i++) { g.strokeStyle = 'rgba(' + (pr() < 0.5 ? '255,240,200' : '90,64,20') + ',' + (0.04 + pr() * 0.08) + ')'; g.lineWidth = 1; g.beginPath(); const y = pr() * h; g.moveTo(0, y); g.lineTo(w, y + (pr() - 0.5) * 4); g.stroke(); }
      g.strokeStyle = 'rgba(60,40,10,0.75)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
      g.strokeStyle = 'rgba(255,240,200,0.5)'; g.lineWidth = 2; g.strokeRect(20, 20, w - 40, h - 40);
      g.font = '700 104px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = 'BAKERY';
      g.fillStyle = 'rgba(255,244,206,0.75)';
      g.fillText(txt.split('').join('\u2009'), w / 2 + 2, h / 2 + 8);
      g.fillStyle = 'rgba(58,38,8,0.92)';
      g.fillText(txt.split('').join('\u2009'), w / 2, h / 2 + 4);
      // screws
      [[48, 48], [w - 48, 48], [48, h - 48], [w - 48, h - 48]].forEach((p) => {
        const rg = g.createRadialGradient(p[0] - 4, p[1] - 4, 1, p[0], p[1], 16);
        rg.addColorStop(0, '#f7e3b0'); rg.addColorStop(0.7, '#9c7a34'); rg.addColorStop(1, '#5a4214');
        g.fillStyle = rg; g.beginPath(); g.arc(p[0], p[1], 14, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(40,26,6,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0] - 8, p[1] - 4); g.lineTo(p[0] + 8, p[1] + 4); g.stroke();
      });
    });
    const plaqueBumpC = R.canvas(1024, 192, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      g.font = '700 104px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#303030'; g.fillText('BAKERY'.split('').join('\u2009'), w / 2, h / 2 + 4);
    });
    const plaqueMat = new T.MeshStandardMaterial({ map: R.texture(plaqueMapC, {}), bumpMap: R.texture(plaqueBumpC, { linear: true }), bumpScale: 0.8, metalness: 0.88, roughness: 0.3, envMapIntensity: 1.6 });
    const plaque = new T.Mesh(new T.BoxGeometry(1.36, 0.25, 0.03), plaqueMat);
    const plainBrass = new T.MeshStandardMaterial({ color: new T.Color('#b8923f'), metalness: 0.9, roughness: 0.35, envMapIntensity: 1.5 });
    plaque.material = [plainBrass, plainBrass, plainBrass, plainBrass, plaqueMat, plainBrass];
    plaque.position.set(-1.46, 0.132, (D + 0.34) / 2 + 0.018);
    plaque.castShadow = true; plaque.receiveShadow = true; scene.add(plaque);
  }

  /* =====================================================================
     D. 진열 아이템 빌더 (빵·디저트·소품 32종)
     ===================================================================== */
  const walnutItemMat = woodMat(walSet, 0.4, 0.4, { clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const shokuCrustMat = crustPlain.clone(); shokuCrustMat.color = new T.Color('#e3b171');
  const shokuTopMat = crustPlain.clone(); shokuTopMat.color = new T.Color('#b06d2c');
  const shokuCrumbMat = new T.MeshStandardMaterial({ color: new T.Color('#fbf1dc'), roughness: 0.86, bumpMap: crustBump, bumpScale: 0.25, envMapIntensity: 0.45 });
  const cinnamonMat = new T.MeshStandardMaterial({ color: new T.Color('#6b3a1a'), roughness: 0.62, envMapIntensity: 0.4 });
  const pretzelMat = crustPlain.clone(); pretzelMat.color = new T.Color('#a8622a'); pretzelMat.clearcoat = 0.5;
  const saltMat = new T.MeshStandardMaterial({ color: new T.Color('#fff8ee'), roughness: 0.55, envMapIntensity: 0.5 });
  const bagelMat = crustPlain.clone(); bagelMat.color = new T.Color('#c9924c'); bagelMat.clearcoat = 0.3;
  const sesameMat = new T.MeshStandardMaterial({ color: new T.Color('#f7e7c2'), roughness: 0.7 });
  const rollMat = crustPlain.clone(); rollMat.color = new T.Color('#d19a55'); rollMat.clearcoat = 0.42;
  const paperMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f2a4b8'), roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.5, side: T.DoubleSide });
  const frostMat = new T.MeshPhysicalMaterial({ color: new T.Color('#ffd0da'), roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.25, envMapIntensity: 0.9 });
  const macShellMats = {};
  function macShellMat(col) {
    if (!macShellMats[col]) macShellMats[col] = new T.MeshPhysicalMaterial({ color: new T.Color(col), roughness: 0.55, clearcoat: 0.22, clearcoatRoughness: 0.5, envMapIntensity: 0.6 });
    return macShellMats[col];
  }
  const macShellGeo = R.flutedLathe([[0.0001, 0], [0.028, 0.001], [0.031, 0.006], [0.03, 0.013], [0.022, 0.0165], [0.0001, 0.017]], 24, null);
  function makeMacaron(s, col) {
    const g = new T.Group();
    const mat = macShellMat(col);
    const sh1 = new T.Mesh(macShellGeo, mat); sh1.castShadow = true; sh1.receiveShadow = true; g.add(sh1);
    const fl = new T.Mesh(G('macFilling', () => new T.CylinderGeometry(0.0265, 0.0265, 0.009, 20)), creamMat); fl.position.y = 0.0215; g.add(fl);
    const sh2 = new T.Mesh(macShellGeo, mat); sh2.rotation.x = Math.PI; sh2.position.y = 0.043; sh2.castShadow = true; g.add(sh2);
    g.scale.setScalar(s || 1);
    return g;
  }

  function makeShokupanItem() {
    const g = new T.Group();
    const body = new T.Mesh(G('shokuBody', () => M3.rboxGeo(0.42, 0.2, 0.25, 0.055, 0.045)), shokuCrustMat);
    body.position.y = 0.1; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const dg = G('shokuDome', () => { const x = new T.CylinderGeometry(0.125, 0.125, 0.41, 22); x.rotateZ(Math.PI / 2); x.scale(1, 0.55, 1); return x; });
    const dome = new T.Mesh(dg, shokuTopMat); dome.position.y = 0.2; dome.castShadow = true; g.add(dome);
    // soft cut-face on the front (reads as a fresh loaf)
    const faceGeo = G('shokuFace', () => new T.BoxGeometry(0.335, 0.128, 0.012));
    const face = new T.Mesh(faceGeo, shokuCrumbMat); face.position.set(0, 0.102, 0.123); face.receiveShadow = true; g.add(face);
    const crustRimGeo = G('shokuRim', () => new T.BoxGeometry(0.37, 0.165, 0.008));
    const rim = new T.Mesh(crustRimGeo, shokuTopMat); rim.position.set(0, 0.1, 0.121); g.add(rim);
    // three little score marks on top
    const smGeo = G('shokuScore', () => new T.BoxGeometry(0.07, 0.006, 0.012));
    [-0.1, 0, 0.1].forEach((dx) => {
      const sc = new T.Mesh(smGeo, cinnamonMat);
      sc.position.set(dx, 0.267, 0); sc.rotation.z = 0.3; g.add(sc);
    });
    return g;
  }

  function makeCinnamonRollItem() {
    const g = new T.Group();
    const body = new T.Mesh(G('cinBody', () => new T.CylinderGeometry(0.104, 0.112, 0.085, 32)), rollMat);
    body.position.y = 0.0425; body.castShadow = true; body.receiveShadow = true; g.add(body);
    // cinnamon swirl
    const swirl = new T.Mesh(G('cinSwirl', () => {
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const t = i / 44, a = t * TAU * 2.15, r = 0.012 + 0.085 * t;
        pts.push(new T.Vector3(Math.cos(a) * r, 0.089 - 0.006 * t, Math.sin(a) * r));
      }
      return R.sweep(new T.CatmullRomCurve3(pts), () => 0.0125, { segments: 90, radial: 6 });
    }), cinnamonMat);
    g.add(swirl);
    // white glaze drizzle
    const glaze = new T.Mesh(G('cinGlaze', () => {
      const gp = [];
      for (let i = 0; i <= 30; i++) {
        const t = i / 30, a = t * TAU * 1.5 + 1.2, r = 0.03 + 0.07 * t;
        gp.push(new T.Vector3(Math.cos(a) * r, 0.095 - 0.01 * t, Math.sin(a) * r));
      }
      return R.sweep(new T.CatmullRomCurve3(gp), () => 0.007, { segments: 60, radial: 6 });
    }), creamGloss);
    g.add(glaze);
    return g;
  }

  function makePretzelItem() {
    const g = new T.Group();
    const raw = [
      [0, 0.045], [-0.055, 0.115], [-0.13, 0.14], [-0.185, 0.09], [-0.185, 0.02], [-0.15, -0.07], [-0.09, -0.135],
      [-0.03, -0.16], [0.03, -0.16], [0.09, -0.135], [0.15, -0.07], [0.185, 0.02], [0.185, 0.09], [0.13, 0.14], [0.055, 0.115]
    ];
    const loop = G('preLoopCurve', () => new T.CatmullRomCurve3(raw.map((p) => new T.Vector3(p[0], p[1], 0)), true));
    const m1 = new T.Mesh(G('preLoopGeo', () => R.sweep(loop, () => 0.03, { segments: 120, radial: 10, up: new T.Vector3(0, 0, 1) })), pretzelMat);
    m1.castShadow = true; m1.receiveShadow = true; g.add(m1);
    const arms = [
      [[-0.11, 0.125], [-0.06, 0.075], [-0.01, 0.02], [0.05, -0.03]],
      [[0.11, 0.125], [0.06, 0.075], [0.01, 0.02], [-0.05, -0.03]]
    ];
    arms.forEach((a, ai) => {
      const geo = G('preArmGeo' + ai, () => {
        const c = new T.CatmullRomCurve3(a.map((p) => new T.Vector3(p[0], p[1], 0.005)));
        return R.sweep(c, () => 0.028, { segments: 30, radial: 10, up: new T.Vector3(0, 0, 1) });
      });
      const m = new T.Mesh(geo, pretzelMat);
      m.castShadow = true; g.add(m);
    });
    // salt crystals
    const pr = R.rng(4242);
    const saltGeo = G('preSalt', () => new T.SphereGeometry(1, 6, 5));
    for (let i = 0; i < 18; i++) {
      const p = loop.getPointAt(pr());
      const sp = new T.Mesh(saltGeo, saltMat);
      sp.scale.setScalar(0.005 + pr() * 0.003);
      sp.position.set(p.x + (pr() - 0.5) * 0.02, p.y + (pr() - 0.5) * 0.02, 0.03); g.add(sp);
    }
    g.rotation.x = -Math.PI / 2;
    g.position.y = 0.03;
    const wrap = new T.Group(); wrap.add(g);
    return wrap;
  }

  function makeBagelItem() {
    const g = new T.Group();
    const ring = new T.Mesh(G('bagelRing', () => new T.TorusGeometry(0.095, 0.047, 18, 32)), bagelMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.047; ring.castShadow = true; ring.receiveShadow = true; g.add(ring);
    const pr = R.rng(555);
    const sesameGeo = G('sesame', () => new T.SphereGeometry(0.007, 6, 5));
    for (let i = 0; i < 16; i++) {
      const a = pr() * TAU, r = 0.095 + (pr() - 0.5) * 0.07;
      const s = new T.Mesh(sesameGeo, sesameMat);
      s.scale.set(1.5, 0.5, 0.8);
      s.position.set(Math.cos(a) * r, 0.093 - Math.abs(pr() - 0.5) * 0.02, Math.sin(a) * r); s.rotation.y = pr() * 3; g.add(s);
    }
    return g;
  }

  function makeSaltBreadItem() {
    const g = new T.Group();
    const body = new T.Mesh(G('saltBreadBody', () => new T.CapsuleGeometry(0.062, 0.13, 8, 18)), rollMat);
    body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.82);
    body.position.y = 0.05; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const pr = R.rng(808);
    const saltBox = G('saltBox', () => new T.BoxGeometry(0.009, 0.006, 0.009));
    for (let i = 0; i < 12; i++) {
      const s = new T.Mesh(saltBox, saltMat);
      s.position.set((pr() - 0.5) * 0.2, 0.104 - Math.abs(pr() - 0.5) * 0.01, (pr() - 0.5) * 0.06); s.rotation.y = pr() * 3; g.add(s);
    }
    return g;
  }

  function makeCupcakeItem() {
    const g = new T.Group();
    const wrap = new T.Mesh(G('cupWrap', () => R.flutedLathe([[0.0001, 0.002], [0.05, 0.002], [0.06, 0.008], [0.078, 0.068], [0.09, 0.08], [0.084, 0.082], [0.0001, 0.078]], 34, { n: 16, amp: 0.05, fn: (i) => (i >= 3 && i <= 4 ? 1 : 0.2) })), paperMat);
    wrap.castShadow = true; wrap.receiveShadow = true; g.add(wrap);
    const cake = new T.Mesh(G('cupCake', () => new T.SphereGeometry(0.084, 24, 14)), spongeMat);
    cake.scale.set(1, 0.5, 1); cake.position.y = 0.082; g.add(cake);
    const fr = new T.Mesh(G('cupFrost', () => R.flutedLathe([[0.0001, 0], [0.082, 0.004], [0.092, 0.02], [0.078, 0.042], [0.06, 0.056], [0.056, 0.074], [0.04, 0.092], [0.03, 0.104], [0.014, 0.114], [0.0001, 0.118]], 36, { n: 8, amp: 0.07, fn: (i) => (i >= 1 && i <= 8 ? 1 : 0.2) })), frostMat);
    fr.position.y = 0.1; fr.castShadow = true; g.add(fr);
    const ros = new T.Mesh(rosetteGeo, frostMat);
    ros.scale.setScalar(0.85); ros.position.y = 0.212; g.add(ros);
    const sb = makeStrawberry(0.026); sb.position.y = 0.262; g.add(sb);
    return g;
  }

  function makeMacaronTowerItem() {
    const g = new T.Group();
    const plate = new T.Mesh(G('macTowerPlate', () => R.flutedLathe([[0.0001, 0], [0.10, 0], [0.125, 0.012], [0.132, 0.022], [0.125, 0.024], [0.10, 0.012], [0.0001, 0.01]], 40, null)), ceramicMat);
    plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
    const rod = new T.Mesh(G('macTowerRod', () => new T.CylinderGeometry(0.009, 0.009, 0.3, 10)), brassColMat);
    rod.position.y = 0.02 + 0.15; g.add(rod);
    const ball = new T.Mesh(G('macTowerBall', () => new T.SphereGeometry(0.016, 12, 10)), brassColMat); ball.position.y = 0.325; g.add(ball);
    const cols = ['#f7a8bf', '#9fdfc4', '#ffe08a', '#c7b3ff', '#ffb48c'];
    const rows = [{ y: 0.03, rad: 0.085, n: 5 }, { y: 0.095, rad: 0.06, n: 4 }, { y: 0.16, rad: 0.036, n: 3 }, { y: 0.225, rad: 0, n: 1 }];
    let ci = 0;
    rows.forEach((r, ri) => {
      for (let i = 0; i < r.n; i++) {
        const a = (i / r.n) * TAU + ri * 0.5;
        const m = makeMacaron(1.52, cols[ci++ % cols.length]);
        m.position.set(Math.cos(a) * r.rad, r.y, Math.sin(a) * r.rad);
        m.rotation.y = a * 1.7; g.add(m);
      }
    });
    return g;
  }

  function makeCakeDomeItem() {
    const g = new T.Group();
    const standProf = [[0.0001, 0], [0.1, 0], [0.115, 0.012], [0.06, 0.03], [0.032, 0.06], [0.03, 0.1], [0.14, 0.118], [0.19, 0.128], [0.195, 0.138], [0.185, 0.142], [0.0001, 0.128]];
    const standMat = G('domeStandMat', () => new T.MeshPhysicalMaterial({ color: new T.Color('#f4efe5'), roughness: 0.14, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }));
    const stand = new T.Mesh(G('domeStand', () => R.flutedLathe(standProf, 48, null)), standMat);
    stand.castShadow = true; stand.receiveShadow = true; g.add(stand);
    const cake = makeWholeCake(0.155, 0.135); cake.position.y = 0.14; g.add(cake);
    const domeProf = [[0.0001, 0.262], [0.012, 0.258], [0.026, 0.236], [0.06, 0.226], [0.115, 0.19], [0.165, 0.12], [0.185, 0.03], [0.185, 0.0], [0.175, 0.0]];
    const dome = new T.Mesh(G('domeGlass', () => R.flutedLathe(domeProf, 48, null)), glassMat);
    dome.position.y = 0.142; g.add(dome);
    const knob = new T.Mesh(G('domeKnob', () => new T.SphereGeometry(0.022, 16, 12)), glassMat);
    knob.position.y = 0.142 + 0.268; g.add(knob);
    return g;
  }

  function makeWholeCakeItem() {
    const g = new T.Group();
    const plate = new T.Mesh(G('wcPlate', () => R.flutedLathe([[0.0001, 0], [0.11, 0], [0.155, 0.012], [0.165, 0.022], [0.156, 0.024], [0.11, 0.012], [0.0001, 0.008]], 44, null)), ceramicMat);
    plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
    const cake = makeWholeCake(0.15, 0.135); cake.position.y = 0.02; g.add(cake);
    return g;
  }

  const vaseStemMat = new T.MeshStandardMaterial({ color: new T.Color('#4e7040'), roughness: 0.7 });
  const vaseFlwMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f3e4c0'), roughness: 0.5 });
  const vaseFlw2Mat = new T.MeshPhysicalMaterial({ color: new T.Color('#e9a23b'), roughness: 0.5 });
  const vaseGeo = R.flutedLathe([[0.0001, 0], [0.03, 0], [0.04, 0.02], [0.034, 0.06], [0.016, 0.09], [0.02, 0.115], [0.016, 0.118], [0.012, 0.09], [0.028, 0.06], [0.032, 0.022], [0.0001, 0.012]], 24, null);
  const vaseStemGeo = new T.CylinderGeometry(0.005, 0.005, 0.2, 6);
  const vaseFlwGeo = new T.SphereGeometry(0.035, 12, 10);
  const vaseFlw2Geo = new T.SphereGeometry(0.02, 10, 8);
  function makeVaseItem() {
    const g = new T.Group();
    const vase = new T.Mesh(vaseGeo, glassMat);
    g.add(vase);
    const sprig = new T.Group(); sprig.position.y = 0.1; g.add(sprig);
    const stem = new T.Mesh(vaseStemGeo, vaseStemMat);
    stem.position.y = 0.09; sprig.add(stem);
    const flw = new T.Mesh(vaseFlwGeo, vaseFlwMat);
    flw.position.y = 0.2; flw.scale.set(1, 0.7, 1); sprig.add(flw);
    const flw2 = new T.Mesh(vaseFlw2Geo, vaseFlw2Mat);
    flw2.position.set(0.02, 0.225, 0.01); sprig.add(flw2);
    return g;
  }

  function makeBasketItem() {
    const g = new T.Group();
    const wb = new T.Mesh(G('basketGeo', () => R.flutedLathe([[0.0001, 0], [0.15, 0], [0.19, 0.06], [0.2, 0.26], [0.21, 0.28], [0.2, 0.285], [0.192, 0.26], [0.182, 0.07], [0.14, 0.02], [0.0001, 0.02]], 28, null)), wickerMat);
    wb.castShadow = true; wb.receiveShadow = true; g.add(wb);
    const bb1 = makeBaguette(0.5); bb1.position.set(-0.04, 0.12, 0); bb1.rotation.set(0.25, 0.4, 0.9); g.add(bb1);
    const bb2 = makeBaguette(0.5); bb2.position.set(0.05, 0.12, -0.03); bb2.rotation.set(-0.2, -0.2, 1.05); g.add(bb2);
    return g;
  }

  function makeCrateItem() {
    const g = new T.Group();
    const cw = 0.56, cd = 0.4, ch = 0.24;
    const gH = G('crateSlatH', () => M3.rboxGeo(cw, 0.055, 0.02, 0.012, 0.008));
    const gD = G('crateSlatD', () => M3.rboxGeo(0.02, 0.055, cd, 0.012, 0.008));
    const gPost = G('cratePost', () => M3.rboxGeo(0.035, ch, 0.035, 0.01, 0.006));
    const gBase = G('crateBase', () => M3.rboxGeo(cw + 0.02, 0.02, cd + 0.02, 0.01, 0.006));
    for (let i = 0; i < 3; i++) {
      R.add(g, gH, oakMat, [0, 0.045 + i * 0.075, cd / 2]);
      R.add(g, gH, oakMat, [0, 0.045 + i * 0.075, -cd / 2]);
      R.add(g, gD, oakMat, [-cw / 2, 0.045 + i * 0.075, 0]);
      R.add(g, gD, oakMat, [cw / 2, 0.045 + i * 0.075, 0]);
    }
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((c) => R.add(g, gPost, walMat, [c[0] * (cw / 2 - 0.012), ch / 2, c[1] * (cd / 2 - 0.012)]));
    R.add(g, gBase, oakMat, [0, 0.02, 0]);
    const bgA = makeBaguette(0.62); bgA.position.set(-0.06, 0.1, 0.03); bgA.rotation.set(0.15, 0.3, 1.05); g.add(bgA);
    const bgB = makeBaguette(0.62); bgB.position.set(0.06, 0.1, -0.06); bgB.rotation.set(-0.12, -0.3, 0.95); g.add(bgB);
    const bgC = makeBaguette(0.5); bgC.position.set(0.0, 0.1, 0.1); bgC.rotation.set(0.3, 0.1, 1.2); g.add(bgC);
    return g;
  }

  function makeShelfItem() {
    const g = new T.Group();
    const w = 0.62, d = 0.24, h = 0.66;
    const gPost = G('shelfPost', () => M3.rboxGeo(0.04, h, 0.04, 0.012, 0.008));
    const gBoard = G('shelfBoard', () => M3.rboxGeo(w, 0.035, d, 0.03, 0.016));
    const gBrk = G('shelfBrk', () => M3.rboxGeo(0.02, 0.1, 0.03, 0.008, 0.005));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((c) => {
      R.add(g, gPost, oakMat, [c[0] * (w / 2 - 0.03), h / 2, c[1] * (d / 2 - 0.03)]);
    });
    [0.1, 0.38, 0.64].forEach((y) => R.add(g, gBoard, oakTop, [0, y, 0]));
    // brass corner brackets
    [-1, 1].forEach((sx) => { R.add(g, gBrk, brassColMat, [sx * (w / 2 - 0.07), 0.59, d / 2 - 0.03]); });
    return g;
  }

  function makeLampItem() {
    const g = new T.Group();
    const base = new T.Mesh(G('lampBase', () => new T.CylinderGeometry(0.07, 0.08, 0.028, 28)), walnutItemMat);
    base.position.y = 0.014; base.castShadow = true; base.receiveShadow = true; g.add(base);
    const ring = new T.Mesh(G('lampRing', () => new T.TorusGeometry(0.072, 0.008, 8, 28)), brassColMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    const pole = new T.Mesh(G('lampPole', () => {
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(0, 0.028, 0), new T.Vector3(0, 0.24, -0.005), new T.Vector3(0, 0.44, 0.01), new T.Vector3(0, 0.535, 0.075), new T.Vector3(0, 0.545, 0.17), new T.Vector3(0, 0.52, 0.215)
      ]);
      return R.sweep(curve, () => 0.012, { segments: 30, radial: 8 });
    }), brassColMat);
    pole.castShadow = true; g.add(pole);
    const sockY = 0.475;
    const cord = new T.Mesh(G('lampCord', () => new T.CylinderGeometry(0.006, 0.006, 0.05, 6)), bulbCapMat);
    cord.position.set(0, 0.505, 0.215); g.add(cord);
    const filMat = filMatBase.clone(); filMat.userData.perItem = true;
    addBulbUnit(g, 0, sockY, 0.215, 1.12, filMat);
    const glow = makeGlowSpriteShared('#ffb35c', 0.4, 0.5); glow.position.set(0, sockY - 0.11, 0.235); g.add(glow);
    const light = new T.PointLight(0xffb060, 1.0, 2.4, 2); light.position.set(0, sockY - 0.13, 0.24); g.add(light);
    g.userData.setOn = function (on, night) {
      glow.visible = !!on;
      glow.material.opacity = on ? (night ? 0.9 : 0.5) : 0;
      const sc = on ? (night ? 0.56 : 0.4) : 0.01; glow.scale.set(sc, sc, 1);
      light.intensity = on ? (night ? 2.0 : 1.0) : 0;
      filMat.color.set(on ? (night ? '#ffdc9a' : '#ffb055') : '#5a4636');
    };
    return g;
  }

  function makeBellItem() {
    const g = new T.Group();
    const base = new T.Mesh(G('bellBase', () => new T.CylinderGeometry(0.062, 0.07, 0.02, 28)), walnutItemMat);
    base.position.y = 0.01; base.castShadow = true; base.receiveShadow = true; g.add(base);
    const dome = new T.Group(); g.add(dome); g.userData.dome = dome;
    const dg = G('bellDome', () => { const x = new T.SphereGeometry(0.05, 26, 16, 0, TAU, 0, Math.PI / 2); x.scale(1, 0.92, 1); return x; });
    const dm = new T.Mesh(dg, brassMat); dm.position.y = 0.022; dm.castShadow = true; dome.add(dm);
    const rim = new T.Mesh(G('bellRim', () => new T.TorusGeometry(0.05, 0.0065, 8, 28)), brassMat); rim.rotation.x = Math.PI / 2; rim.position.y = 0.024; dome.add(rim);
    const btn = new T.Mesh(G('bellBtn', () => new T.CylinderGeometry(0.011, 0.011, 0.02, 12)), brassMat); btn.position.y = 0.078; dome.add(btn);
    const knob = new T.Mesh(G('bellKnob', () => new T.SphereGeometry(0.015, 12, 10)), brassMat); knob.position.y = 0.094; dome.add(knob);
    return g;
  }

  const coffeeDarkSteel = new T.MeshStandardMaterial({ color: new T.Color('#3a3632'), metalness: 0.8, roughness: 0.38, envMapIntensity: 1.1 });
  const coffeeEnamel = new T.MeshPhysicalMaterial({ color: new T.Color('#f3e9d8'), roughness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 0.9 });
  const coffeeGaugeFace = new T.MeshPhysicalMaterial({ color: new T.Color('#fbf5e8'), roughness: 0.2, clearcoat: 0.9 });
  const coffeeNeedleMat = new T.MeshBasicMaterial({ color: new T.Color('#b23434') });
  const coffeeLampMat = new T.MeshBasicMaterial({ color: new T.Color('#ff5a3a'), toneMapped: false });
  function makeCoffeeMachineItem() {
    const g = new T.Group();
    const darkSteel = coffeeDarkSteel;
    const enamel = coffeeEnamel;
    R.add(g, G('cmBase', () => M3.rboxGeo(0.32, 0.038, 0.3, 0.03, 0.018)), darkSteel, [0, 0.019, 0]);
    R.add(g, G('cmBody', () => M3.rboxGeo(0.3, 0.3, 0.24, 0.05, 0.04)), enamel, [0, 0.185, 0]);
    R.add(g, G('cmPanel', () => M3.rboxGeo(0.24, 0.19, 0.016, 0.03, 0.008)), brassMat, [0, 0.2, 0.121]);
    // gauge
    const gb = new T.Mesh(G('cmGauge', () => new T.CylinderGeometry(0.036, 0.036, 0.014, 24)), brassMat); gb.rotation.x = Math.PI / 2; gb.position.set(0.065, 0.235, 0.132); g.add(gb);
    const gf = new T.Mesh(G('cmGaugeFace', () => new T.CircleGeometry(0.027, 24)), coffeeGaugeFace); gf.position.set(0.065, 0.235, 0.1405); g.add(gf);
    const nd = new T.Mesh(G('cmNeedle', () => new T.BoxGeometry(0.004, 0.02, 0.002)), coffeeNeedleMat); nd.position.set(0.07, 0.239, 0.142); nd.rotation.z = -0.6; g.add(nd);
    // group head + portafilter
    const gh = new T.Mesh(G('cmHead', () => new T.CylinderGeometry(0.034, 0.04, 0.05, 20)), darkSteel); gh.position.set(-0.045, 0.19, 0.135); g.add(gh);
    const pf = new T.Mesh(G('cmPF', () => new T.CylinderGeometry(0.012, 0.012, 0.13, 10)), walnutItemMat); pf.rotation.x = Math.PI / 2; pf.position.set(-0.045, 0.16, 0.2); pf.castShadow = true; g.add(pf);
    const pfb = new T.Mesh(G('cmPFB', () => new T.CylinderGeometry(0.036, 0.03, 0.028, 18)), darkSteel); pfb.position.set(-0.045, 0.16, 0.152); g.add(pfb);
    R.add(g, G('cmTray', () => M3.rboxGeo(0.16, 0.014, 0.12, 0.03, 0.008)), darkSteel, [-0.045, 0.044, 0.14]);
    const cup = makeCup(true); cup.scale.setScalar(0.7); cup.position.set(-0.045, 0.05, 0.14); g.add(cup);
    // steam wand
    const wand = new T.Mesh(G('cmWand', () => new T.CylinderGeometry(0.008, 0.008, 0.12, 8)), brassMat); wand.position.set(0.1, 0.16, 0.14); wand.rotation.z = -0.45; g.add(wand);
    // top rail
    const railGeo = G('cmRail', () => new T.CylinderGeometry(0.008, 0.008, 0.26, 8));
    const rail1 = new T.Mesh(railGeo, brassMat); rail1.rotation.z = Math.PI / 2; rail1.position.set(0, 0.36, 0.09); g.add(rail1);
    const rail2 = new T.Mesh(railGeo, brassMat); rail2.rotation.z = Math.PI / 2; rail2.position.set(0, 0.36, -0.09); g.add(rail2);
    const cmPostGeo = G('cmPost', () => new T.CylinderGeometry(0.007, 0.007, 0.03, 8));
    [-0.11, 0.11].forEach((x) => [0.09, -0.09].forEach((z) => { const p = new T.Mesh(cmPostGeo, brassMat); p.position.set(x, 0.345, z); g.add(p); }));
    const lamp = new T.Mesh(G('cmLamp', () => new T.SphereGeometry(0.011, 10, 8)), coffeeLampMat); lamp.position.set(0.105, 0.272, 0.128); g.add(lamp);
    return g;
  }

  const chalkFaceMat = new T.MeshStandardMaterial({ map: wallMenuTex, roughness: 0.85 });
  const chalkBackMat = new T.MeshStandardMaterial({ color: new T.Color('#2c322e'), roughness: 0.88 });
  function makeChalkboardItem() {
    const g = new T.Group();
    const faceMat = chalkFaceMat;
    const backMat = chalkBackMat;
    const panelGeo = G('cbPanel', () => M3.rboxGeo(0.42, 0.56, 0.03, 0.03, 0.014));
    const faceGeo = G('cbFace', () => new T.PlaneGeometry(0.35, 0.46));
    function panel(sign) {
      const p = new T.Group();
      p.position.set(0, 0.3, sign * 0.045); p.rotation.x = -sign * 0.15;
      R.add(p, panelGeo, oakMat, [0, 0, 0]);
      const f = new T.Mesh(faceGeo, sign > 0 ? faceMat : backMat);
      f.position.z = sign * 0.017; if (sign < 0) f.rotation.y = Math.PI;
      p.add(f);
      g.add(p);
    }
    panel(1); panel(-1);
    const hinge = new T.Mesh(G('cbHinge', () => new T.CylinderGeometry(0.016, 0.016, 0.44, 10)), brassMat); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, 0.57, 0); g.add(hinge);
    return g;
  }

  function signTex(kind) {
    return R.tex(256, 176, (c, w, h) => {
      const open = kind === 'open';
      c.fillStyle = open ? '#31503e' : '#57302f'; c.fillRect(0, 0, w, h);
      const pr = R.rng(open ? 3 : 9);
      for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,255,255,' + pr() * 0.04 + ')'; c.fillRect(pr() * w, pr() * h, 14 + pr() * 30, 5 + pr() * 10); }
      c.strokeStyle = 'rgba(244,236,220,0.8)'; c.lineWidth = 5; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#f6eedd'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '400 ' + (open ? '78' : '58') + 'px JuaK';
      c.fillText(open ? 'OPEN' : 'CLOSED', w / 2, h / 2 + 4);
    });
  }
  const signTexOpen = signTex('open'), signTexClosed = signTex('closed');
  const signMatOpen = new T.MeshStandardMaterial({ map: signTexOpen, roughness: 0.6 });
  const signMatClosed = new T.MeshStandardMaterial({ map: signTexClosed, roughness: 0.6 });
  const signFaceGeo = new T.PlaneGeometry(0.225, 0.138);
  const signRingGeo = new T.TorusGeometry(0.011, 0.0035, 6, 14);
  const signPostGeo = new T.CylinderGeometry(0.009, 0.009, 0.2, 8);
  const signBarGeo = new T.CylinderGeometry(0.01, 0.01, 0.22, 8);
  const signBoardGeo = M3.rboxGeo(0.26, 0.17, 0.018, 0.03, 0.008);
  const signBaseGeo = M3.rboxGeo(0.22, 0.03, 0.12, 0.03, 0.012);

  function makeOpenSignItem() {
    const g = new T.Group();
    R.add(g, signBaseGeo, walnutItemMat, [0, 0.015, 0]);
    [-0.085, 0.085].forEach((x) => { const p = new T.Mesh(signPostGeo, oakMat); p.position.set(x, 0.12, 0); p.castShadow = true; g.add(p); });
    const bar = new T.Mesh(signBarGeo, oakMat); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.225, 0); g.add(bar);
    const board = new T.Group(); board.position.set(0, 0.145, 0.012); g.add(board);
    R.add(board, signBoardGeo, walnutItemMat, [0, 0, 0]);
    const face = new T.Mesh(signFaceGeo, signMatOpen); face.position.z = 0.011; board.add(face);
    [-0.07, 0.07].forEach((x) => { const r = new T.Mesh(signRingGeo, brassMat); r.position.set(x, 0.085, 0); board.add(r); });
    g.userData.setOn = function (on) { face.material = on ? signMatOpen : signMatClosed; };
    return g;
  }

  function makeJarItem() { return makeJar(0.058, 0.172, '#b4373a', 'JAM'); }

  /* =====================================================================
     D-2. 카탈로그 (32종) & 프리셋
     ===================================================================== */
  const CATALOG = {};
  const CAT_ORDER = ['bread', 'sweet', 'prop'];
  function reg(o) { CATALOG[o.id] = o; return o; }

  /* --- 빵 8 --- */
  reg({ id: 'croissant', cat: 'bread', name: '크루아상', full: '노릇노릇 크루아상', ico: '🥐', dot: '#ffe2ba', r: 0.17, h: 0.1, surf: 'top', build: () => makeCroissant(1.05, 0) });
  reg({
    id: 'baguette', cat: 'bread', name: '바게트', full: '칼집 바게트', ico: '🥖', dot: '#f3d3a2', r: 0.24, h: 0.09, surf: 'top',
    build: () => { const g = new T.Group(); const b = makeBaguette(0.62); b.position.x = -0.31; g.add(b); return g; }
  });
  reg({ id: 'brioche', cat: 'bread', name: '브리오슈', full: '브리오슈 아 테트', ico: '🍞', dot: '#ffd8a8', r: 0.15, h: 0.2, surf: 'top', build: () => makeBrioche(1.2) });
  reg({ id: 'shokupan', cat: 'bread', name: '식빵', full: '폭신 식빵 한 덩이', ico: '🍞', dot: '#f7d7ad', r: 0.24, h: 0.16, surf: 'top', build: makeShokupanItem });
  reg({ id: 'cinnamonroll', cat: 'bread', name: '시나몬롤', full: '시나몬롤', ico: '🌀', dot: '#f0c69a', r: 0.125, h: 0.06, surf: 'top', build: makeCinnamonRollItem });
  reg({ id: 'pretzel', cat: 'bread', name: '프레첼', full: '소금 프레첼', ico: '🥨', dot: '#e8b98a', r: 0.18, h: 0.04, surf: 'top', build: makePretzelItem });
  reg({ id: 'bagel', cat: 'bread', name: '베이글', full: '참깨 베이글', ico: '🥯', dot: '#f1d0a0', r: 0.14, h: 0.07, surf: 'top', build: makeBagelItem });
  reg({ id: 'saltbread', cat: 'bread', name: '소금빵', full: '버터 소금빵', ico: '🧈', dot: '#fbe0a8', r: 0.15, h: 0.07, surf: 'top', build: makeSaltBreadItem });

  /* --- 디저트 8 --- */
  reg({ id: 'cakeslice', cat: 'sweet', name: '딸기 쇼트케이크', full: '딸기 쇼트케이크', ico: '🍰', dot: '#ffd3dd', r: 0.18, h: 0.1, surf: 'top', build: () => makeCakeSlice(1.3) });
  reg({ id: 'wholecake', cat: 'sweet', name: '딸기 케이크', full: '딸기 생크림 케이크', ico: '🎂', dot: '#ffd9e2', r: 0.19, h: 0.17, surf: 'top', build: makeWholeCakeItem });
  reg({ id: 'cupcake', cat: 'sweet', name: '컵케이크', full: '딸기 컵케이크', ico: '🧁', dot: '#ffd0dc', r: 0.1, h: 0.15, surf: 'top', build: makeCupcakeItem });
  reg({ id: 'macarontower', cat: 'sweet', name: '마카롱 타워', full: '파스텔 마카롱 타워', ico: '🍬', dot: '#e6d6ff', r: 0.16, h: 0.17, surf: 'top', build: makeMacaronTowerItem });
  reg({ id: 'donutpink', cat: 'sweet', name: '핑크 도넛', full: '핑크 글레이즈 도넛', ico: '🍩', dot: '#ffc2d4', r: 0.15, h: 0.07, surf: 'top', build: () => makeDonut('pink', 0.82) });
  reg({ id: 'donutchoco', cat: 'sweet', name: '초코 도넛', full: '초코 글레이즈 도넛', ico: '🍩', dot: '#d6a98a', r: 0.15, h: 0.07, surf: 'top', build: () => makeDonut('choco', 0.82) });
  reg({ id: 'donutsugar', cat: 'sweet', name: '슈거 도넛', full: '슈가 파우더 도넛', ico: '🍩', dot: '#f3e8d2', r: 0.15, h: 0.07, surf: 'top', build: () => makeDonut('sugar', 0.82) });
  reg({ id: 'tart', cat: 'sweet', name: '과일 타르트', full: '과일 타르트', ico: '🥧', dot: '#ffe0b0', r: 0.14, h: 0.06, surf: 'top', build: () => makeTart(0.11, 1.2) });

  /* --- 소품 16 --- */
  reg({ id: 'domedcake', cat: 'prop', name: '케이크 스탠드', full: '유리 돔 케이크 스탠드', ico: '🍽️', dot: '#f6ead8', r: 0.2, h: 0.22, surf: 'top', build: makeCakeDomeItem });
  reg({ id: 'lamp', cat: 'prop', name: '에디슨 펜던트', full: '에디슨 펜던트 조명', ico: '💡', dot: '#ffe6a8', r: 0.11, h: 0.3, surf: 'top', toggle: true, on: true, build: makeLampItem });
  reg({ id: 'plant', cat: 'prop', name: '잎사귀 화분', full: '큰 잎사귀 화분', ico: '🪴', dot: '#cfe6c2', r: 0.34, h: 0.5, surf: 'floor', build: () => makeBigPlant(0.92) });
  reg({ id: 'herbpot', cat: 'prop', name: '허브 화분', full: '허브 미니 화분', ico: '🌿', dot: '#d8ecc4', r: 0.15, h: 0.18, surf: 'top', build: () => makeHerbPot(1.35) });
  reg({ id: 'basket', cat: 'prop', name: '빵 바구니', full: '바게트가 든 빵 바구니', ico: '🧺', dot: '#ecd0a4', r: 0.25, h: 0.16, surf: 'floor', build: makeBasketItem });
  reg({ id: 'crate', cat: 'prop', name: '나무 빵 상자', full: '바게트 든 빵 상자', ico: '📦', dot: '#e8cfa8', r: 0.33, h: 0.14, surf: 'floor', build: makeCrateItem });
  reg({ id: 'shelf', cat: 'prop', name: '나무 선반', full: '3단 나무 진열 선반', ico: '🪜', dot: '#f2dcb8', r: 0.33, h: 0.34, surf: 'floor', build: makeShelfItem });
  reg({ id: 'table', cat: 'prop', name: '카페 테이블', full: '우드 카페 테이블', ico: '🪑', dot: '#f5d9b4', r: 0.42, h: 0.32, surf: 'floor', build: makeCafeTable });
  reg({ id: 'chair', cat: 'prop', name: '우드 체어', full: '벤트우드 우드 체어', ico: '💺', dot: '#f2d2a8', r: 0.26, h: 0.48, surf: 'floor', build: makeChair });
  reg({ id: 'bell', cat: 'prop', name: '카운터 벨', full: '카운터 벨 (딩!)', ico: '🛎️', dot: '#ffe9b8', r: 0.075, h: 0.06, surf: 'top', act: 'ring', build: makeBellItem });
  reg({ id: 'coffee', cat: 'prop', name: '커피 머신', full: '레트로 에스프레소 머신', ico: '☕', dot: '#e9e0d0', r: 0.2, h: 0.2, surf: 'top', build: makeCoffeeMachineItem });
  reg({ id: 'chalkboard', cat: 'prop', name: '칠판 메뉴판', full: '입간판 칠판 메뉴판', ico: '📋', dot: '#cfd8d0', r: 0.24, h: 0.32, surf: 'floor', build: makeChalkboardItem });
  reg({ id: 'opensign', cat: 'prop', name: 'OPEN 팻말', full: 'OPEN / CLOSED 팻말', ico: '🪧', dot: '#cfe6d4', r: 0.17, h: 0.2, surf: 'top', toggle: true, on: true, build: () => { const g = makeOpenSignItem(); g.scale.setScalar(1.3); return g; } });
  reg({ id: 'vase', cat: 'prop', name: '꽃병', full: '꽃 한 송이 유리 꽃병', ico: '🌷', dot: '#ffd8c8', r: 0.08, h: 0.2, surf: 'top', build: makeVaseItem });
  reg({ id: 'cup', cat: 'prop', name: '커피 한 잔', full: '따뜻한 커피 한 잔', ico: '🍵', dot: '#f3e6d2', r: 0.1, h: 0.07, surf: 'top', build: () => makeCup(true) });
  reg({ id: 'jar', cat: 'prop', name: '잼 단지', full: '딸기잼 유리 단지', ico: '🍯', dot: '#f4c2c2', r: 0.085, h: 0.13, surf: 'top', build: makeJarItem });
  const ALL_IDS = Object.keys(CATALOG);

  /* --- 프리셋 3종 --- */
  const PRESETS = {
    sunny: {
      key: 'sunny', e: '☀️', name: '햇살 진열', desc: '크루아상·케이크·바게트를 아늑하게',
      items: [
        { t: 'domedcake', x: -2.08, z: -1.38, y: CT, ry: 0 },
        { t: 'croissant', x: -1.70, z: -1.34, y: TRAYY, ry: 0.45 },
        { t: 'croissant', x: -1.40, z: -1.45, y: TRAYY, ry: -0.6 },
        { t: 'tart', x: -1.05, z: -1.32, y: PLATEY + 0.004, ry: 0.2 },
        { t: 'lamp', x: -0.87, z: -1.42, y: CT, ry: 0.35, on: true },
        { t: 'cakeslice', x: -0.15, z: 0.86, y: TBL.y, ry: 0.55 },
        { t: 'cup', x: 0.22, z: 0.84, y: TBL.y, ry: -0.7 },
        { t: 'vase', x: 0.04, z: 0.58, y: TBL.y, ry: 0 },
        { t: 'plant', x: -2.02, z: 1.12, y: F, ry: 0 },
        { t: 'herbpot', x: -2.2, z: 0.32, y: F, ry: 0 },
        { t: 'crate', x: -2.02, z: -0.42, y: F, ry: 0.24 },
        { t: 'basket', x: 2.12, z: 0.62, y: F, ry: -0.4 }
      ]
    },
    tea: {
      key: 'tea', e: '🍓', name: '손님맞이 티파티', desc: '홀 케이크와 마카롱 타워로 화려하게',
      items: [
        { t: 'wholecake', x: 0.0, z: 0.80, y: TBL.y, ry: 0.2 },
        { t: 'macarontower', x: -0.26, z: 0.64, y: TBL.y, ry: 0 },
        { t: 'cupcake', x: 0.27, z: 0.68, y: TBL.y, ry: 0.3 },
        { t: 'cupcake', x: -0.12, z: 0.45, y: TBL.y, ry: -0.2 },
        { t: 'cup', x: -0.28, z: 0.97, y: TBL.y, ry: 0.6 },
        { t: 'cup', x: 0.30, z: 0.90, y: TBL.y, ry: -0.8 },
        { t: 'vase', x: 0.04, z: 0.42, y: TBL.y, ry: 0 },
        { t: 'coffee', x: -2.2, z: -1.42, y: CT, ry: 0.08 },
        { t: 'croissant', x: -1.70, z: -1.34, y: TRAYY, ry: 0.45 },
        { t: 'croissant', x: -1.40, z: -1.45, y: TRAYY, ry: -0.6 },
        { t: 'tart', x: -1.05, z: -1.32, y: PLATEY + 0.004, ry: 0.2 },
        { t: 'bell', x: -0.86, z: -1.27, y: CT, ry: 0 },
        { t: 'opensign', x: -0.87, z: -1.57, y: CT, ry: -0.25, on: true },
        { t: 'shelf', x: -0.42, z: -0.55, y: F, ry: -0.4 },
        { t: 'plant', x: -2.02, z: 1.12, y: F, ry: 0 },
        { t: 'crate', x: -2.02, z: -0.42, y: F, ry: 0.24 },
        { t: 'basket', x: 2.12, z: 0.62, y: F, ry: -0.4 },
        { t: 'chalkboard', x: -1.48, z: 1.45, y: F, ry: 0.35 }
      ]
    },
    party: {
      key: 'party', e: '🎉', name: '달콤 도넛 가게', desc: '도넛·컵케이크·마카롱으로 알록달록',
      items: [
        { t: 'donutpink', x: -1.74, z: -1.36, y: TRAYY, ry: 0.3 },
        { t: 'donutchoco', x: -1.42, z: -1.32, y: TRAYY, ry: -0.4 },
        { t: 'donutsugar', x: -1.52, z: -1.47, y: TRAYY, ry: 0.8 },
        { t: 'cupcake', x: -1.05, z: -1.32, y: PLATEY + 0.004, ry: 0.2 },
        { t: 'donutpink', x: 0.24, z: 0.60, y: TBL.y, ry: 0 },
        { t: 'donutchoco', x: -0.24, z: 0.62, y: TBL.y, ry: 0.5 },
        { t: 'macarontower', x: 0.02, z: 0.88, y: TBL.y, ry: 0 },
        { t: 'cupcake', x: 0.28, z: 0.94, y: TBL.y, ry: -0.4 },
        { t: 'cup', x: -0.24, z: 0.96, y: TBL.y, ry: 0.6 },
        { t: 'vase', x: 0.03, z: 0.5, y: TBL.y, ry: 0 },
        { t: 'coffee', x: -2.16, z: -1.42, y: CT, ry: 0.1 },
        { t: 'lamp', x: -0.85, z: -1.5, y: CT, ry: 0.3, on: true },
        { t: 'bell', x: -0.86, z: -1.24, y: CT, ry: 0 },
        { t: 'donutsugar', x: -0.52, z: 1.38, y: F, ry: 0.4 },
        { t: 'donutpink', x: 0.02, z: 1.48, y: F, ry: -0.3 },
        { t: 'donutchoco', x: 1.62, z: 1.34, y: F, ry: 0.6 },
        { t: 'cupcake', x: -1.0, z: 1.42, y: F, ry: 0 },
        { t: 'cupcake', x: 1.98, z: 1.1, y: F, ry: 0.3 },
        { t: 'plant', x: -2.02, z: 1.12, y: F, ry: 0 },
        { t: 'herbpot', x: -2.2, z: 0.32, y: F, ry: 0 },
        { t: 'basket', x: 2.12, z: 0.62, y: F, ry: -0.4 },
        { t: 'crate', x: -2.02, z: -0.42, y: F, ry: 0.24 }
      ]
    }
  };
  /* =====================================================================
     E-1. 상태 & 저장 (localStorage bakery3d.v1 + pagehide)
     ===================================================================== */
  const SAVE_KEY = 'bakery3d.v1';
  const MAX_ITEMS = 60;
  function cloneItems(arr) { return arr.map((it) => Object.assign({}, it)); }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function cleanItem(o) {
    if (!o || typeof o !== 'object') return null;
    const def = CATALOG[o.t]; if (!def) return null;
    const it = { t: o.t, x: R.clamp(num(o.x, 0), -2.4, 2.4), z: R.clamp(num(o.z, 0), -1.7, 1.7), y: R.clamp(num(o.y, F), F - 0.02, TOP), ry: num(o.ry, 0) };
    if (def.toggle) it.on = o.on !== false;
    return it;
  }
  function cleanItems(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(cleanItem).filter(Boolean).slice(0, MAX_ITEMS);
  }
  function defaultState() {
    return { v: 1, daylight: 'day', mute: false, cat: 'bread', items: cleanItems(PRESETS.sunny.items), slots: [null, null, null] };
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || o.v !== 1) return null;
      const st = defaultState();
      st.daylight = o.daylight === 'night' ? 'night' : 'day';
      st.mute = !!o.mute;
      st.cat = CAT_ORDER.includes(o.cat) ? o.cat : 'bread';
      if (Array.isArray(o.items)) st.items = cleanItems(o.items);
      if (Array.isArray(o.slots)) {
        for (let i = 0; i < 3; i++) {
          const s = o.slots[i];
          if (s && typeof s === 'object' && Array.isArray(s.items) && s.items.length) {
            st.slots[i] = { daylight: s.daylight === 'night' ? 'night' : 'day', items: cleanItems(s.items) };
          }
        }
      }
      return st;
    } catch (e) { return null; }
  }
  let state = loadState() || defaultState();
  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 1, daylight: state.daylight, mute: state.mute, cat: state.cat, items: state.items, slots: state.slots
      }));
    } catch (e) { /* storage full / private mode: 조용히 무시 */ }
  }
  window.addEventListener('pagehide', saveState);
  window.addEventListener('beforeunload', saveState);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveState(); });

  /* =====================================================================
     E-2. 카메라 · 안전 영역 · 온디맨드 렌더 루프
     ===================================================================== */
  const cam = { az: 0.223, el: 0.303, zoom: 1 };
  let camDist = null, camDistTarget = null, needsRender = true;
  let safe = { x: 0, y: 0, w: 1, h: 1 }, safeDirty = true;
  const ANC = new T.Vector3(0, 1.5, -0.15);
  const FIT = (() => { const c = []; [-2.86, 2.86].forEach((x) => [0, 3.62].forEach((y) => [-2.12, 2.12].forEach((z) => c.push([x, y, z])))); return c; })();
  const FIT_K = 0.85;
  function fitK() { return (cssW / cssH) < 0.8 ? 0.78 : 0.85; }
  function invalidateSafe() { safeDirty = true; markDirty(); }
  function recomputeSafe() {
    const Wc = cssW, Hc = cssH;
    let top = 0, bottom = Hc;
    const tb = document.querySelector('.topbar').getBoundingClientRect();
    if (tb.height > 0) top = Math.max(top, tb.bottom + 4);
    if (document.body.classList.contains('present')) {
      const r = $('#presentBar').getBoundingClientRect(); if (r.height > 0) bottom = Math.min(bottom, r.top - 6);
    } else if (ui.dockOpen) {
      const r = $('#dock').getBoundingClientRect(); if (r.height > 0) bottom = Math.min(bottom, r.top - 6);
    } else {
      const r = $('#dockMini').getBoundingClientRect(); if (r.height > 0) bottom = Math.min(bottom, r.top - 6);
    }
    const h = Math.max(140, bottom - top);
    safe = { x: 0, y: top, w: Wc, h: h };
    safeDirty = false;
  }

  const _dir = new T.Vector3(), _right = new T.Vector3(), _up = new T.Vector3(), _rel = new T.Vector3();
  function computeFitD(dir) {
    const tanV = Math.tan(camera.fov * Math.PI / 360);
    const aspect = cssW / cssH;
    _right.crossVectors(UP, dir).normalize();
    _up.crossVectors(dir, _right).normalize();
    const halfWFrac = Math.max(0.05, (safe.w * 0.945) / cssW);
    const halfHFrac = Math.max(0.05, (safe.h * 0.945) / cssH);
    let d = 4.0;
    for (let i = 0; i < FIT.length; i++) {
      const c = FIT[i];
      _rel.set(c[0] - ANC.x, c[1] - ANC.y, c[2] - ANC.z);
      const u = _rel.dot(_right), v = _rel.dot(_up), zc = _rel.dot(dir);
      d = Math.max(d, zc + Math.abs(u) / (tanV * aspect * halfWFrac), zc + Math.abs(v) / (tanV * halfHFrac));
    }
    return d * fitK();
  }

  function updateCamera(dt) {
    if (safeDirty) recomputeSafe();
    const el = R.clamp(cam.el, 0.1, 1.35);
    const az = cam.az;
    _dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camDistTarget = computeFitD(_dir) / R.clamp(cam.zoom, 0.55, 2.6);
    if (camDist == null) camDist = camDistTarget;
    let moving = false;
    if (Math.abs(camDist - camDistTarget) > 0.002) {
      const k = dt > 0 ? 1 - Math.exp(-dt * 13) : 1;
      camDist += (camDistTarget - camDist) * k;
      if (Math.abs(camDist - camDistTarget) <= 0.002) camDist = camDistTarget;
      moving = true;
    }
    camera.position.set(ANC.x + _dir.x * camDist, ANC.y + _dir.y * camDist, ANC.z + _dir.z * camDist);
    camera.up.set(0, 1, 0);
    camera.lookAt(ANC);
    const sx = safe.x + safe.w / 2, sy = safe.y + safe.h / 2;
    const dx = sx - cssW / 2, dy = sy - cssH / 2;
    camera.setViewOffset(cssW, cssH, -dx, -dy, cssW, cssH);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return moving;
  }

  function markDirty() { needsRender = true; }

  const anims = [];
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function tween(durMs, fn, opt) {
    return new Promise((resolve) => {
      anims.push({ t: 0, dur: Math.max(0.001, durMs / 1000), fn, opt: opt || {}, resolve });
      markDirty();
    });
  }
  function updateAnims(dt) {
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      const e = a.opt.ease ? a.opt.ease(k) : easeOutCubic(k);
      try { a.fn(e, k); } catch (err) { /* noop */ }
      if (k >= 1) { anims.splice(i, 1); if (a.resolve) a.resolve(); }
    }
  }

  /* sparkle burst (pooled sprites) */
  const sparkTex = M3.canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 60);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.moveTo(64, 6); g.quadraticCurveTo(70, 58, 122, 64); g.quadraticCurveTo(70, 70, 64, 122);
    g.quadraticCurveTo(58, 70, 6, 64); g.quadraticCurveTo(58, 58, 64, 6); g.fill();
  });
  const fxGroup = new T.Group(); scene.add(fxGroup);
  const sparkSprites = [];
  for (let i = 0; i < 12; i++) {
    const mat = new T.SpriteMaterial({ map: sparkTex, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false });
    const s = new T.Sprite(mat); s.visible = false; s.renderOrder = 6; fxGroup.add(s); sparkSprites.push(s);
  }
  let sparkCursor = 0;
  function burstSparkle(center, colorHex, count) {
    const n = count || 7;
    const cols = [colorHex || '#fff2c2', '#ffd1a4', '#d7f1ff', '#ffe6a6'];
    const parts = [];
    for (let i = 0; i < n; i++) {
      const s = sparkSprites[(sparkCursor++) % sparkSprites.length];
      s.visible = true; s.position.copy(center); s.material.color.set(cols[i % cols.length]); s.material.opacity = 1;
      const ang = (i / n) * TAU + rnd() * 0.6; const sp = 0.16 + rnd() * 0.2;
      parts.push({ s, vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, vy: 0.22 + rnd() * 0.24, size: 0.12 + rnd() * 0.1, spin: (rnd() - 0.5) * 4 });
    }
    tween(520, (e) => {
      parts.forEach((p) => {
        p.s.position.set(center.x + p.vx * e, center.y + p.vy * e * (1 - e * 0.35), center.z + p.vz * e);
        const sc = p.size * (0.45 + 0.9 * Math.sin(Math.min(1, e * 1.35) * Math.PI));
        p.s.scale.set(sc, sc, 1); p.s.material.opacity = Math.max(0, 1 - e * e); p.s.material.rotation = p.spin * e;
      });
    }, { ease: easeOutCubic }).then(() => { parts.forEach((p) => { p.s.visible = false; p.s.material.opacity = 0; }); markDirty(); });
  }

  /* =====================================================================
     E-3. 사운드 (Web Audio · 외부 파일 0)
     ===================================================================== */
  let actx = null, master = null;
  function ensureAudio() {
    if (state.mute) return;
    try {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC(); master = actx.createGain(); master.gain.value = 0.24; master.connect(actx.destination);
      }
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* noop */ }
  }
  function mTone(freq, dur, type, vol, delay, slideTo) {
    if (!actx) return;
    try {
      const t0 = actx.currentTime + (delay || 0);
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.4), t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { /* noop */ }
  }
  function sfx(name) {
    if (state.mute) return;
    if (!actx) return;
    const d = 0.95 + Math.random() * 0.1;
    switch (name) {
      case 'pick': mTone(1320 * d, 0.05, 'sine', 0.2); break;
      case 'place': mTone(330 * d, 0.09, 'sine', 0.5, 0, 200); mTone(880 * d, 0.04, 'triangle', 0.16, 0.002); break;
      case 'rotate': mTone(1180 * d, 0.05, 'triangle', 0.26); mTone(1570 * d, 0.04, 'sine', 0.16, 0.035); break;
      case 'remove': mTone(880, 0.13, 'triangle', 0.36, 0, 420); break;
      case 'undo': mTone(980, 0.09, 'sine', 0.3, 0, 1400); break;
      case 'click': mTone(2300, 0.02, 'square', 0.2); mTone(1500, 0.022, 'square', 0.17, 0.05); break;
      case 'bell':
        mTone(1760, 0.8, 'sine', 0.45); mTone(3520, 0.45, 'sine', 0.16, 0.004); mTone(2640, 0.55, 'triangle', 0.12, 0.002);
        mTone(1760, 0.7, 'sine', 0.22, 0.16); mTone(3520, 0.4, 'sine', 0.08, 0.164);
        break;
      case 'full': mTone(300, 0.1, 'square', 0.13, 0, 220); mTone(240, 0.12, 'square', 0.11, 0.09, 180); break;
      case 'complete':
        [523, 659, 784, 1047, 1319].forEach((f, i) => mTone(f, 0.28, 'sine', 0.3, i * 0.085)); mTone(1568, 0.4, 'triangle', 0.14, 0.42);
        break;
      case 'shot': mTone(1900, 0.05, 'square', 0.12); mTone(2400, 0.06, 'square', 0.1, 0.06); break;
      case 'ui': mTone(900 * d, 0.04, 'sine', 0.22); break;
      default: break;
    }
  }

  /* =====================================================================
     E-4. 진열 아이템 런타임
     ===================================================================== */
  const itemsGroup = new T.Group(); scene.add(itemsGroup);
  let itemRefs = [];
  const ui = { cat: state.cat || 'bread', selected: null, dockOpen: true, busy: false };
  const present = { on: false, zoom0: 1 };
  const undoStack = [];
  let booted = false;

  const ringGeo = new T.RingGeometry(0.84, 1.0, 56); ringGeo.rotateX(-Math.PI / 2);
  const selRing = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xff8f4d, transparent: true, opacity: 0.92, side: T.DoubleSide, toneMapped: false, depthWrite: false }));
  selRing.visible = false; selRing.renderOrder = 4; scene.add(selRing);

  function disposeItemGroup(g) {
    try {
      g.traverse((o) => {
        if (!o.isMesh && !o.isSprite) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m && m.userData && m.userData.perItem) m.dispose(); });
      });
    } catch (err) { /* noop */ }
  }
  function rebuildItems() {
    renderer.shadowMap.needsUpdate = true;
    for (let i = itemsGroup.children.length - 1; i >= 0; i--) { disposeItemGroup(itemsGroup.children[i]); itemsGroup.remove(itemsGroup.children[i]); }
    itemRefs = [];
    selRing.visible = false;
    state.items.forEach((it, i) => {
      const def = CATALOG[it.t]; if (!def) return;
      let g = null;
      try { g = def.build(it); } catch (e) { console.warn('build fail', it.t, e && e.message); return; }
      g.position.set(it.x, it.y, it.z);
      g.rotation.y = it.ry || 0;
      g.traverse((o) => { o.userData.idx = i; });
      itemsGroup.add(g);
      if (def.toggle && g.userData.setOn) g.userData.setOn(it.on !== false, state.daylight === 'night');
      itemRefs.push({ group: g, def, it, center: new T.Vector3(it.x, it.y + def.h, it.z) });
    });
    updateSelectionRing();
    invalidateSafe();
    refreshTools();
    markDirty();
  }

  function updateSelectionRing() {
    const i = ui.selected;
    if (i == null || !itemRefs[i] || present.on) { selRing.visible = false; return; }
    const ref = itemRefs[i];
    const rr = Math.max(0.13, ref.def.r * 1.32);
    selRing.position.set(ref.it.x, ref.it.y + 0.014, ref.it.z);
    selRing.scale.set(rr, 1, rr);
    selRing.visible = true;
    markDirty();
  }

  /* =====================================================================
     E-5. 동작: 놓기 · 선택 · 회전 · 이동 · 삭제 · 되돌리기 · 프리셋
     ===================================================================== */
  function pushUndoSnapshot(snap) {
    undoStack.push({ items: snap || cloneItems(state.items) });
    if (undoStack.length > 60) undoStack.shift();
    refreshTools();
  }
  function pushUndo() { pushUndoSnapshot(cloneItems(state.items)); }
  function commit() { saveState(); refreshTools(); renderSlots(); refreshPresentBar(); }

  /* auto placement spots */
  const TOP_SPOTS = [];
  // table spots first (centre stage), then counter spots
  [[0.02, 0.80], [-0.2, 0.64], [0.22, 0.66], [-0.15, 0.95], [0.24, 0.94], [0.03, 0.52], [-0.3, 0.82], [0.31, 0.82]].forEach(([x, z]) => TOP_SPOTS.push({ x, z, y: TBL.y }));
  [[-2.08, -1.38, CT], [-1.70, -1.34, TRAYY], [-1.40, -1.45, TRAYY], [-1.05, -1.32, PLATEY + 0.004], [-0.87, -1.42, CT], [-0.88, -1.24, CT], [-2.32, -1.5, CT], [-2.32, -1.26, CT], [-1.96, -1.26, CT], [-1.12, -1.5, CT]].forEach(([x, z, y]) => TOP_SPOTS.push({ x, z, y }));
  const FLOOR_SPOTS = (() => {
    const out = [];
    for (let z = -1.45; z <= 1.5; z += 0.33) {
      for (let x = -2.15; x <= 2.15; x += 0.34) {
        if (Math.hypot(x - TBL.x, z - TBL.z) < 1.16) continue;                 // table + chairs
        if (Math.hypot(x + 0.86, z - 0.98) < 0.42) continue;
        if (Math.hypot(x - 0.95, z - 1.02) < 0.42) continue;
        if (x < -0.62 && z < -1.0) continue;                                     // counter cabinet
        if (Math.hypot(x - 1.42, z + 0.22) < 0.82) continue;                    // showcase
        out.push({ x, z, y: F });
      }
    }
    out.sort((a, b) => (Math.hypot(a.x + 0.3, a.z - 1.3) - Math.hypot(b.x + 0.3, b.z - 1.3)));
    return out;
  })();
  function spotFree(spot, def) {
    for (let i = 0; i < state.items.length; i++) {
      const o = state.items[i], od = CATALOG[o.t]; if (!od) continue;
      const d = Math.hypot(spot.x - o.x, spot.z - o.z);
      if (Math.abs(spot.y - o.y) > 0.5) { if (d < (def.r + od.r) * 0.55) return false; continue; }
      if (d < (def.r + od.r) * 0.86) return false;
    }
    return true;
  }
  function findSpot(def) {
    const lists = def.surf === 'floor' ? [FLOOR_SPOTS] : [TOP_SPOTS, FLOOR_SPOTS];
    for (const list of lists) {
      for (const s of list) if (spotFree(s, def)) return s;
    }
    return null;
  }

  function addItemFromChip(id) {
    if (present.on || ui.busy) return;
    const def = CATALOG[id]; if (!def) return;
    if (state.items.length >= MAX_ITEMS) { toast('빵집이 가득 찼어요! 하나 지우거나 비워 보세요'); sfx('full'); return; }
    const spot = findSpot(def);
    if (!spot) { toast('자리가 가득 찼어요! 하나 지우거나 비워 보세요'); sfx('full'); return; }
    pushUndo();
    const it = { t: id, x: spot.x, z: spot.z, y: spot.y, ry: (Math.random() * 1.4 - 0.7) };
    if (def.toggle) it.on = def.on !== false;
    state.items.push(it);
    const idx = state.items.length - 1;
    ui.selected = null; hideActionBar();
    rebuildItems();
    const ref = itemRefs[idx];
    if (ref) {
      const g = ref.group;
      tween(330, (e) => { const s = 0.45 + 0.55 * e + 0.14 * Math.sin(Math.PI * e); g.scale.setScalar(s); }, { ease: (t) => t }).then(() => { g.scale.setScalar(1); markDirty(); });
      burstSparkle(ref.center, null, 6);
    }
    sfx(def.toggle ? 'click' : 'place');
    commit();
  }

  function hideActionBar() { $('#actionBar').hidden = true; }
  function selectItem(i) {
    if (present.on || !itemRefs[i]) return;
    ui.selected = i;
    updateSelectionRing();
    updateActionBar();
    $('#actionBar').hidden = false;
    positionActionBar();
    sfx('ui');
  }
  function deselect() {
    if (ui.selected == null) return;
    ui.selected = null; selRing.visible = false; hideActionBar(); markDirty();
  }
  function updateActionBar() {
    const i = ui.selected;
    if (i == null || !itemRefs[i]) { hideActionBar(); return; }
    const it = state.items[i], def = CATALOG[it.t];
    $('#abName').textContent = def.full || def.name;
    const act = $('#abAct');
    if (def.toggle) {
      act.hidden = false;
      act.textContent = def.id === 'lamp' ? (it.on !== false ? '💡 끄기' : '💡 켜기') : '🔄 바꾸기';
    } else if (def.act === 'ring') {
      act.hidden = false; act.textContent = '🔔 딩!';
    } else act.hidden = true;
    positionActionBar();
  }
  function positionActionBar() {
    const bar = $('#actionBar');
    if (bar.hidden) return;
    let h;
    if (document.body.classList.contains('present')) h = cssH * 0.2;
    else if (ui.dockOpen) { const r = $('#dock').getBoundingClientRect(); h = cssH - r.top + 10; }
    else { const r = $('#dockMini').getBoundingClientRect(); h = cssH - r.top + 10; }
    bar.style.bottom = Math.round(h) + 'px';
  }
  function rotateSelected(delta) {
    if (present.on || ui.busy) return;
    const i = ui.selected; if (i == null || !itemRefs[i]) return;
    pushUndo();
    const it = state.items[i]; it.ry = (it.ry || 0) + delta;
    itemRefs[i].group.rotation.y = it.ry;
    sfx('rotate');
    renderer.shadowMap.needsUpdate = true;
    markDirty();
    saveState();
    refreshTools();
  }
  function removeSelected() {
    if (present.on || ui.busy) return;
    const i = ui.selected; if (i == null || !state.items[i]) return;
    const def = CATALOG[state.items[i].t];
    const ref = itemRefs[i];
    const center = ref ? ref.center.clone() : null;
    pushUndo();
    state.items.splice(i, 1);
    ui.selected = null; hideActionBar();
    rebuildItems();
    sfx('remove');
    if (center) burstSparkle(center, '#ffd1a4', 5);
    commit();
    toast((def ? def.name : '아이템') + ' 삭제했어요');
  }
  function triggerItemAct(i) {
    if (present.on || i == null) return;
    const it = state.items[i], def = it && CATALOG[it.t], ref = itemRefs[i];
    if (!it || !def || !ref) return;
    const night = state.daylight === 'night';
    if (def.toggle && ref.group.userData.setOn) {
      it.on = !(it.on !== false);
      ref.group.userData.setOn(it.on, night);
      renderer.shadowMap.needsUpdate = true;
      sfx('click');
      burstSparkle(ref.center, null, 4);
      saveState();
      updateActionBar();
      markDirty();
      if (def.id === 'lamp') toast(it.on ? '💡 전구를 켰어요' : '💡 전구를 껐어요');
      else toast(it.on ? '🪧 OPEN으로 바꿨어요' : '🪧 CLOSED로 바꿨어요');
    } else if (def.act === 'ring') {
      sfx('bell');
      const dome = ref.group.userData.dome;
      if (dome) {
        tween(560, (e) => {
          dome.rotation.z = Math.sin(e * Math.PI * 5) * 0.26 * (1 - e);
          dome.position.x = Math.sin(e * Math.PI * 5) * 0.01 * (1 - e);
        }, { ease: (t) => t }).then(() => { dome.rotation.z = 0; dome.position.x = 0; markDirty(); });
      }
      burstSparkle(new T.Vector3(ref.it.x, ref.it.y + 0.08, ref.it.z), '#ffe9a8', 8);
      toast('🛎️ 딩 동 덩!');
    }
  }
  function undo() {
    if (present.on || ui.busy) return;
    if (!undoStack.length) return;
    const snap = undoStack.pop();
    state.items = cloneItems(snap.items);
    ui.selected = null; hideActionBar();
    rebuildItems();
    sfx('undo');
    commit();
    toast('한 단계 되돌렸어요');
  }
  function clearAll() {
    if (present.on || ui.busy) return;
    if (!state.items.length) { toast('이미 가게가 비어 있어요'); return; }
    pushUndo();
    state.items = [];
    ui.selected = null; hideActionBar();
    rebuildItems();
    sfx('remove');
    commit();
    toast('가게를 비웠어요 · ↩ 되돌리기로 살릴 수 있어요');
  }
  function applyPreset(key) {
    if (present.on || ui.busy) return;
    const ps = PRESETS[key]; if (!ps) return;
    pushUndo();
    state.items = cleanItems(ps.items);
    ui.selected = null; hideActionBar();
    rebuildItems();
    sfx('complete');
    commit();
    closePresetPop();
    toast(ps.e + ' ' + ps.name + ' 진열 완성!');
    [0.15, 0.4, 0.65].forEach((t, k) => setTimeout(() => { if (itemRefs.length) { const r = itemRefs[Math.floor(itemRefs.length * t)]; if (r) burstSparkle(r.center, null, 5); } }, 80 + k * 110));
  }

  /* ---------- daylight ---------- */
  function applyDaylight(quiet) {
    const night = state.daylight === 'night';
    hemiLight.intensity = night ? 0.065 : 0.36;
    hemiLight.color.set(night ? '#8ea3dc' : '#fff0dd');
    hemiLight.groundColor.set(night ? '#1c1612' : '#4a3524');
    sunLight.intensity = night ? 0.20 : 2.2;
    sunLight.color.set(night ? '#7e95d8' : '#ffe7c8');
    fillCool.intensity = night ? 0.08 : 0.28;
    winGlow.intensity = night ? 0.07 : 0.50;
    warmSpots.forEach((o) => { o.light.intensity = night ? o.night : o.day; });
    warmPoints.forEach((o) => { o.light.intensity = night ? o.night : o.day; });
    bulbGlowSprites.forEach((gl) => {
      const b = gl.userData.dayScale || 0.44;
      gl.material.opacity = night ? 0.95 : 0.62;
      const sc = b * (night ? 1.3 : 1);
      gl.scale.set(sc, sc, 1);
    });
    filMatBase.color.set(night ? '#ffd894' : '#ffb055');
    viewMat.color.set(night ? '#3d4b7c' : '#ffffff');
    wglow.material.opacity = night ? 0.05 : 0.22;
    scene.background = night ? bgTexNight : bgTexDay;
    renderer.toneMappingExposure = night ? 0.94 : 0.86;
    state.items.forEach((it, i) => {
      const def = CATALOG[it.t], ref = itemRefs[i];
      if (def && def.toggle && ref && ref.group.userData.setOn) ref.group.userData.setOn(it.on !== false, night);
    });
    $$('#daySwitch .mode-btn').forEach((b) => { const on = b.dataset.day === state.daylight; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    renderer.shadowMap.needsUpdate = true;
    markDirty();
  }
  function setDaylight(mode, quiet) {
    if (mode !== 'day' && mode !== 'night') return;
    if (state.daylight === mode) return;
    state.daylight = mode;
    applyDaylight();
    saveState();
    if (!quiet) {
      sfx(mode === 'night' ? 'click' : 'ui');
      toast(mode === 'night' ? '🌙 밤 따뜻한 전구를 켰어요' : '☀️ 낮 햇살이 들어와요');
    }
  }

  /* ---------- 성능 단계 (기기 사정에 맞춰 자동으로 한 단계씩 낮춤) ---------- */
  let perfTier = 0;
  let autoQuality = true;
  function applyPerf(tier) {
    tier = Math.max(0, Math.min(2, tier | 0));
    if (tier < perfTier) return perfTier;
    const first = !window.__PERF_APPLIED;
    if (tier === perfTier && !first) return perfTier;
    window.__PERF_APPLIED = true;
    perfTier = tier;
    const base = window.devicePixelRatio || 1;
    DPR = Math.min(base, tier === 0 ? 2 : tier === 1 ? 1.5 : 1.15);
    try { renderer.setPixelRatio(DPR); renderer.setSize(cssW, cssH, false); } catch (e) { /* noop */ }
    const sm = tier === 0 ? 2048 : (tier === 1 ? 1024 : 512);
    try {
      if (sunLight) { sunLight.shadow.mapSize.set(sm, sm); if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; } }
      // 가벼운 단계에서는 보조 그림자 조명을 끈다 (첫 스포트라이트 1개만 유지)
      let kept = 0;
      warmSpots.forEach((o) => {
        const L = o.light;
        if (!L.castShadow) return;
        const keep = tier < 2 && kept < 1;
        kept += keep ? 1 : 0;
        L.castShadow = keep;
        if (keep && tier === 1) { L.shadow.mapSize.set(512, 512); if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; } }
      });
    } catch (e) { /* noop */ }
    // 유리(transmission)는 가장 가벼운 단계에서만 단순 반투명으로
    try {
      const seen = new Set();
      scene.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m || seen.has(m) || m.transmission == null || m.transmission <= 0) return;
          seen.add(m);
          if (tier === 2) {
            if (m.userData._tr == null) m.userData._tr = m.transmission;
            m.transmission = 0; m.opacity = 0.42; m.transparent = true;
          } else if (m.userData._tr != null) {
            m.transmission = m.userData._tr; m.opacity = 1; m.transparent = false;
          }
          m.needsUpdate = true;
        });
      });
    } catch (e) { /* noop */ }
    renderer.shadowMap.needsUpdate = true;
    markDirty();
    return perfTier;
  }
  function autoQualityCheck() {
    if (!autoQuality) return;
    try {
      const ms = window.__APP && window.__APP.benchMedian ? window.__APP.benchMedian(5) : null;
      if (ms == null) return;
      let tier = perfTier;
      if (ms > 90) tier = 2; else if (ms > 42) tier = 1;
      if (tier > perfTier) applyPerf(tier);
    } catch (e) { /* noop */ }
  }

  /* ---------- slots (3칸 작품 보관) ---------- */
  function renderSlots() {
    const grid = $('#slotGrid'); if (!grid) return;
    let html = '';
    for (let i = 0; i < 3; i++) {
      const s = state.slots[i];
      let preview = '<span class="sempty">비어 있어요</span>';
      if (s && s.items.length) {
        preview = '';
        const maxDots = 14;
        s.items.slice(0, maxDots).forEach((it) => {
          const d = CATALOG[it.t]; if (!d) return;
          preview += `<span class="sdot" style="background:${d.dot || '#f7e6cf'}" title="${d.name}">${d.ico || '✨'}</span>`;
        });
        if (s.items.length > maxDots) preview += `<span class="smore">+${s.items.length - maxDots}</span>`;
      }
      html += `<div class="slot-card" data-slot="${i + 1}">
        <div class="slot-head"><b>${i + 1}번 작품</b><span class="slot-mode">${s ? (s.daylight === 'night' ? '🌙' : '☀️') + ' · ' + s.items.length + '개' : '비어 있음'}</span></div>
        <div class="slot-preview">${preview}</div>
        <div class="slot-btns">
          <button class="btn violet" data-testid="slot-save-${i + 1}" data-slot-act="save" data-slot="${i}">💾 저장</button>
          <button class="btn" data-testid="slot-load-${i + 1}" data-slot-act="load" data-slot="${i}" ${s ? '' : 'disabled'}>📂 불러오기</button>
        </div>
      </div>`;
    }
    grid.innerHTML = html;
  }
  function openSlots() { if (present.on) return; renderSlots(); $('#slotsModal').hidden = false; sfx('ui'); }
  function closeSlots() { $('#slotsModal').hidden = true; }
  function slotAction(act, idx) {
    if (present.on) return;
    if (act === 'save') {
      state.slots[idx] = { daylight: state.daylight, items: cloneItems(state.items) };
      saveState(); renderSlots();
      toast(`${idx + 1}번 작품에 저장했어요! ${state.daylight === 'night' ? '🌙' : '☀️'} ${state.items.length}개`);
      sfx('complete');
    } else if (act === 'load') {
      const s = state.slots[idx];
      if (!s || !s.items.length) { toast(`${idx + 1}번 작품은 비어 있어요`); return; }
      pushUndo();
      state.items = cloneItems(s.items);
      state.daylight = s.daylight === 'night' ? 'night' : 'day';
      ui.selected = null; hideActionBar();
      applyDaylight(true);
      rebuildItems();
      sfx('complete');
      commit();
      closeSlots();
      toast(`${idx + 1}번 작품을 불러왔어요!`);
    }
  }

  /* ---------- present / 완성 보기 · 사진 저장 ---------- */
  function enterPresent() {
    if (present.on || ui.busy) return;
    present.on = true; present.zoom0 = cam.zoom;
    ui.selected = null; hideActionBar(); selRing.visible = false;
    document.body.classList.add('present');
    $('#presentBar').hidden = false;
    closePresetPop();
    invalidateSafe();
    refreshPresentBar();
    const z0 = present.zoom0;
    tween(500, (e) => { cam.zoom = z0 + (z0 * 1.04 - z0) * e; }).then(() => { markDirty(); });
    sfx('complete');
    if (itemRefs.length) {
      const mid = itemRefs[Math.floor(itemRefs.length / 2)];
      setTimeout(() => burstSparkle(mid.center, '#ffe9a8', 8), 140);
    }
    toast('✨ 완성! 마음에 들면 사진 저장을 눌러 보세요');
  }
  function exitPresent() {
    if (!present.on) return;
    present.on = false;
    document.body.classList.remove('present');
    $('#presentBar').hidden = true;
    invalidateSafe();
    const z1 = present.zoom0;
    tween(380, (e) => { cam.zoom = cam.zoom + (z1 - cam.zoom) * e; }, { ease: easeInOut }).then(() => { cam.zoom = z1; markDirty(); });
    sfx('ui');
  }
  function refreshPresentBar() { /* reserved */ }
  function roundRectPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function capturePhoto() {
    let tries = 0;
    const t0 = performance.now();
    const attempt = () => {
      let cv = null, k = 1;
      try {
        renderNow();
        const gl = renderer.getContext();
        const w = renderer.domElement.width, h = renderer.domElement.height;
        if (!gl.isContextLost()) {
          const buf = new Uint8Array(w * h * 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
          let sample = 0;
          for (let i = 0; i < buf.length; i += 4008) sample += buf[i] + buf[i + 1] + buf[i + 2];
          if (sample > 0) {
            cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            const g2 = cv.getContext('2d');
            const img = new ImageData(new Uint8ClampedArray(w * h * 4), w, h);
            const dst = img.data, row = w * 4;
            for (let y = 0; y < h; y++) dst.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
            for (let i = 3; i < dst.length; i += 4) dst[i] = 255;
            g2.putImageData(img, 0, 0);
            k = w / cssW;
          }
        }
      } catch (e) { cv = null; }
      if (!cv) {
        // 폴백: preserveDrawingBuffer 캔버스를 2D 캔버스로 바로 복사
        try {
          renderNow();
          const src = renderer.domElement;
          const c2 = document.createElement('canvas'); c2.width = src.width; c2.height = src.height;
          const g2 = c2.getContext('2d'); g2.drawImage(src, 0, 0);
          const d = g2.getImageData(0, 0, c2.width, c2.height).data;
          let sample = 0;
          for (let i = 0; i < d.length; i += 4012) sample += d[i] + d[i + 1] + d[i + 2];
          if (sample > 0) { cv = c2; k = c2.width / cssW; window.__PHOTO_FALLBACK = (window.__PHOTO_FALLBACK || 0) + 1; }
        } catch (e) { cv = null; }
      }
      if (!cv && performance.now() - t0 < 9000) { tries++; setTimeout(attempt, 110); return; }
      window.__LASTPHOTO = { tries: tries, gotImg: !!cv };
      if (!cv) { toast('화면이 잠시 멈췄어요. 다시 한 번 눌러 주세요'); return; }
      composePhoto(cv, k);
    };
    attempt();
  }
  function composePhoto(srcCanvas, k) {
    const night = state.daylight === 'night';
    const pw = srcCanvas.width, ph = srcCanvas.height;
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const g = c.getContext('2d');
    g.drawImage(srcCanvas, 0, 0);
    g.save();
    g.strokeStyle = 'rgba(255,250,240,0.92)'; g.lineWidth = 7 * k;
    roundRectPath(g, 12 * k, 12 * k, pw - 24 * k, ph - 24 * k, 24 * k); g.stroke();
    // title chip
    const fs1 = Math.max(14, Math.round(19 * k));
    g.font = `400 ${fs1}px "JuaK", "PretendardK", sans-serif`;
    const title = '리얼 3D 미니어처 빵집';
    const tw = g.measureText(title).width;
    const padX = 14 * k, chipH = fs1 * 1.9, chipY = 26 * k, chipX = 26 * k;
    g.fillStyle = 'rgba(255,251,243,0.94)'; g.shadowColor = 'rgba(120,80,50,0.25)'; g.shadowBlur = 12 * k; g.shadowOffsetY = 3 * k;
    roundRectPath(g, chipX, chipY, tw + padX * 2 + fs1 * 1.5, chipH, chipH / 2); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = '#ff9f55'; g.beginPath(); g.arc(chipX + padX + fs1 * 0.45, chipY + chipH / 2, fs1 * 0.42, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(chipX + padX + fs1 * 0.36, chipY + chipH / 2 - fs1 * 0.1, fs1 * 0.13, 0, TAU); g.fill();
    g.fillStyle = '#5b4138'; g.textBaseline = 'middle'; g.fillText(title, chipX + padX + fs1 * 0.95, chipY + chipH / 2 + fs1 * 0.05);
    // bottom badge
    const fs2 = Math.max(11, Math.round(13.5 * k));
    g.font = `800 ${fs2}px "PretendardK", sans-serif`;
    const badge = (night ? '🌙 밤 전구' : '☀️ 낮 햇살') + ' · 아이템 ' + state.items.length + '개';
    const bw = g.measureText(badge).width + 26 * k, bh = fs2 * 2.1, bx = pw - 26 * k - bw, by = ph - 26 * k - bh;
    g.fillStyle = night ? 'rgba(58,44,40,0.92)' : 'rgba(255,251,243,0.94)';
    g.shadowColor = 'rgba(120,80,50,0.25)'; g.shadowBlur = 10 * k; g.shadowOffsetY = 2 * k;
    roundRectPath(g, bx, by, bw, bh, bh / 2); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = night ? '#ffe2b8' : '#6a4a3a'; g.textBaseline = 'middle';
    g.fillText(badge, bx + 13 * k, by + bh / 2 + fs2 * 0.06);
    g.restore();
    const name = 'bakery-3d-' + (night ? 'night' : 'day') + '.png';
    c.toBlob((blob) => {
      if (!blob) { toast('사진 저장에 실패했어요'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) { } }, 2500);
      sfx('shot');
      toast('📷 사진을 저장했어요! (' + name + ')');
    }, 'image/png');
  }

  /* =====================================================================
     E-6. 포인터: 360° 회전 · 줌 · 탭 선택 · 선택 아이템 드래그 이동
     ===================================================================== */
  const pointers = new Map();
  let dragInfo = null, pinchInfo = null, moveDrag = null;
  const raycaster = new T.Raycaster();
  const dragSurfs = [
    { mesh: trayMesh, kind: 'counter', y: TRAYY },
    { mesh: smallPlateMesh, kind: 'counter', y: PLATEY + 0.004 },
    { mesh: counterTopMesh, kind: 'counter', y: CT },
    { mesh: tableTopMesh, kind: 'table', y: TBL.y },
    { mesh: floorMesh, kind: 'floor', y: F }
  ];
  function ndcOf(cx, cy) {
    const rect = canvasEl.getBoundingClientRect();
    return new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  }
  function raycastSurface(cx, cy) {
    raycaster.setFromCamera(ndcOf(cx, cy), camera);
    const meshes = dragSurfs.map((d) => d.mesh).filter(Boolean);
    const hits = raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    const h = hits[0];
    const s = dragSurfs.find((d) => d.mesh === h.object);
    if (!s) return null;
    return { kind: s.kind, x: h.point.x, z: h.point.z, y: s.y };
  }
  function clampToSurface(hit, surfKind) {
    let x = hit.x, z = hit.z;
    if (hit.kind === 'floor') { x = R.clamp(x, -2.28, 2.28); z = R.clamp(z, -1.58, 1.58); }
    else if (hit.kind === 'counter') { x = R.clamp(x, CX - 0.83, CX + 0.83); z = R.clamp(z, CZ - 0.24, CZ + 0.27); }
    else if (hit.kind === 'table') {
      const dx = x - TBL.x, dz = z - TBL.z, d = Math.hypot(dx, dz);
      if (d > 0.44) { x = TBL.x + dx / d * 0.44; z = TBL.z + dz / d * 0.44; }
    }
    return { x, z };
  }
  canvasEl.addEventListener('pointerdown', (e) => {
    ensureAudio();
    try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragInfo = { id: e.pointerId, lx: e.clientX, ly: e.clientY, moved: 0, t: performance.now() };
      pinchInfo = null; moveDrag = null;
      if (!present.on && ui.selected != null) {
        const hit = pickAt(e.clientX, e.clientY);
        if (hit != null && hit === ui.selected) {
          const it = state.items[ui.selected];
          const hs = raycastSurface(e.clientX, e.clientY);
          moveDrag = { id: e.pointerId, idx: ui.selected, snapshot: cloneItems(state.items), moved: false, offX: 0, offZ: 0 };
          if (hs && hs.kind === 'floor' && CATALOG[it.t].surf !== 'floor') moveDrag.offX = 0, moveDrag.offZ = 0;
          else if (hs) { moveDrag.offX = it.x - hs.x; moveDrag.offZ = it.z - hs.z; }
        }
      }
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchInfo = { d: d0, last: d0, zoom: cam.zoom };
      dragInfo = null; moveDrag = null;
    }
  });
  canvasEl.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinchInfo) {
      const pts = Array.from(pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (d > 10) {
        const step = Math.pow(d / (pinchInfo.last || pinchInfo.d), 0.9);
        pinchInfo.last = d;
        cam.zoom = R.clamp(cam.zoom * step, 0.55, 2.6);
        markDirty();
      }
      return;
    }
    if (dragInfo && dragInfo.id === e.pointerId) {
      const dx = e.clientX - dragInfo.lx, dy = e.clientY - dragInfo.ly;
      dragInfo.moved += Math.abs(dx) + Math.abs(dy);
      dragInfo.lx = e.clientX; dragInfo.ly = e.clientY;
      if (moveDrag && moveDrag.id === e.pointerId) {
        if (dragInfo.moved > 5) moveDrag.moved = true;
        if (moveDrag.moved) {
          const i = moveDrag.idx; const it = state.items[i]; const ref = itemRefs[i];
          if (it && ref) {
            const def = CATALOG[it.t];
            const hs = raycastSurface(e.clientX, e.clientY);
            if (hs && (def.surf !== 'floor' || hs.kind === 'floor')) {
              const c = clampToSurface({ kind: hs.kind, x: hs.x + moveDrag.offX, z: hs.z + moveDrag.offZ }, def.surf);
              it.x = c.x; it.z = c.z; it.y = hs.y;
              ref.group.position.set(it.x, it.y, it.z);
              ref.center.set(it.x, it.y + def.h, it.z);
              updateSelectionRing();
              renderer.shadowMap.needsUpdate = true;
              markDirty();
            }
          }
        }
        return;
      }
      if (dragInfo.moved > 6) {
        cam.az -= dx * 0.0062;
        cam.el = R.clamp(cam.el + dy * 0.005, 0.12, 1.35);
        markDirty();
      }
    }
  });
  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    try { canvasEl.releasePointerCapture(e.pointerId); } catch (err) { }
    if (dragInfo && dragInfo.id === e.pointerId) {
      const wasTap = dragInfo.moved <= 7 && (performance.now() - dragInfo.t) < 700;
      const x = e.clientX, y = e.clientY;
      const md = moveDrag && moveDrag.id === e.pointerId ? moveDrag : null;
      dragInfo = null; pinchInfo = null; moveDrag = null;
      if (md && md.moved) {
        pushUndoSnapshot(md.snapshot);
        sfx('place');
        commit();
      } else if (wasTap) {
        handleTap(x, y);
      }
    }
    if (pointers.size < 2) pinchInfo = null;
    if (pointers.size === 1) {
      const [id, p] = Array.from(pointers.entries())[0];
      dragInfo = { id: id, lx: p.x, ly: p.y, moved: 99, t: 0 };
    }
  }
  canvasEl.addEventListener('pointerup', endPointer);
  canvasEl.addEventListener('pointercancel', endPointer);
  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom = R.clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), 0.55, 2.6);
    markDirty();
  }, { passive: false });

  function pickAt(cx, cy) {
    raycaster.setFromCamera(ndcOf(cx, cy), camera);
    const hits = raycaster.intersectObjects(itemsGroup.children, true);
    for (let i = 0; i < hits.length; i++) {
      let o = hits[i].object;
      while (o) {
        if (o.userData && o.userData.idx != null) return o.userData.idx;
        o = o.parent;
      }
    }
    // generous fallback: nearest item on screen
    let best = null, bd = 34;
    for (let i = 0; i < itemRefs.length; i++) {
      const p = projectToScreen(itemRefs[i].center);
      const d = Math.hypot(p.x - cx, p.y - cy);
      const lim = Math.max(24, Math.min(46, projectRadiusPx(itemRefs[i].center, itemRefs[i].def.r) * 1.2));
      if (d < lim && d < bd) { bd = d; best = i; }
    }
    return best;
  }
  const _pv = new T.Vector3();
  function projectToScreen(v) {
    _pv.copy(v).project(camera);
    return { x: (_pv.x * 0.5 + 0.5) * cssW, y: (-_pv.y * 0.5 + 0.5) * cssH, z: _pv.z };
  }
  function projectRadiusPx(v, r) {
    const a = projectToScreen(v);
    const b = projectToScreen(new T.Vector3(v.x + r, v.y, v.z));
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
  function handleTap(cx, cy) {
    if (present.on) return;
    const hit = pickAt(cx, cy);
    if (hit != null) {
      if (ui.selected === hit) { triggerItemAct(hit); return; }
      selectItem(hit); return;
    }
    if (ui.selected != null) deselect();
  }

  /* =====================================================================
     E-7. UI 구성 · 이벤트
     ===================================================================== */
  function buildPalette() {
    const pal = $('#palette');
    pal.innerHTML = '';
    ALL_IDS.forEach((id) => {
      const it = CATALOG[id];
      const b = document.createElement('button');
      b.className = 'chip'; b.dataset.id = id; b.dataset.cat = it.cat; b.dataset.testid = 'chip-' + id;
      b.setAttribute('aria-label', (it.full || it.name) + ' 놓기');
      b.innerHTML = `<span class="swatch ico" style="background:linear-gradient(150deg, #fffdf9, ${it.dot || '#f7e6cf'})"><span>${it.ico || '✨'}</span></span><span class="chip-name">${it.name}</span>`;
      b.hidden = it.cat !== ui.cat;
      b.addEventListener('click', () => addItemFromChip(id));
      pal.appendChild(b);
    });
  }
  function selectCat(cat) {
    if (!CAT_ORDER.includes(cat)) return;
    ui.cat = cat; state.cat = cat;
    $$('.cat-tab').forEach((t) => { const on = t.dataset.cat === cat; t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('#palette .chip').forEach((c) => { c.hidden = c.dataset.cat !== cat; });
    $('#palette').scrollLeft = 0;
    saveState();
    sfx('ui');
  }
  function toast(msg, ms) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), ms || 2300);
  }
  function buildPresets() {
    const grid = $('#presetGrid');
    grid.innerHTML = '';
    Object.values(PRESETS).forEach((ps) => {
      const b = document.createElement('button');
      b.className = 'theme-btn'; b.dataset.preset = ps.key; b.dataset.testid = 'preset-' + ps.key;
      b.innerHTML = `<b>${ps.e} ${ps.name}</b><span>${ps.desc}</span><div class="theme-dots">${ps.items.slice(0, 4).map((it) => `<i style="background:${(CATALOG[it.t] && CATALOG[it.t].dot) || '#f7e6cf'}"></i>`).join('')}</div>`;
      b.addEventListener('click', () => applyPreset(ps.key));
      grid.appendChild(b);
    });
  }
  function openPresetPop() { $('#presetPop').hidden = false; sfx('ui'); }
  function closePresetPop() { $('#presetPop').hidden = true; }
  function setDock(open, quiet) {
    ui.dockOpen = open;
    $('#dock').hidden = !open;
    $('#dockMini').hidden = open;
    $('#btnDock').setAttribute('aria-expanded', open ? 'true' : 'false');
    invalidateSafe();
    positionActionBar();
    if (!quiet) sfx('ui');
  }
  function refreshTools() {
    const b = $('#btnUndo');
    if (b) b.disabled = undoStack.length === 0;
  }
  function toggleSound() {
    state.mute = !state.mute;
    const b = $('#btnSound');
    b.textContent = state.mute ? '🔇' : '🔊';
    b.classList.toggle('off', state.mute);
    b.setAttribute('aria-pressed', state.mute ? 'false' : 'true');
    saveState();
    if (!state.mute) { ensureAudio(); sfx('ui'); toast('소리를 켰어요 🔊'); } else toast('소리를 껐어요 🔇');
  }
  function toggleFullscreen() {
    const doc = document, el = document.documentElement;
    const isFs = doc.fullscreenElement || doc.webkitFullscreenElement;
    try {
      if (!isFs) {
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!req) { toast('이 브라우저는 전체화면을 지원하지 않아요'); return; }
        const p = req.call(el);
        if (p && p.catch) p.catch(() => { toast('전체화면을 켤 수 없어요'); });
      } else {
        const ex = doc.exitFullscreen || doc.webkitExitFullscreen;
        if (ex) ex.call(doc);
      }
    } catch (e) { toast('전체화면을 켤 수 없어요'); }
  }

  function bindUI() {
    document.addEventListener('pointerdown', ensureAudio, { capture: true, passive: true });
    $$('#daySwitch .mode-btn').forEach((b) => b.addEventListener('click', () => setDaylight(b.dataset.day)));
    $$('.cat-tab').forEach((t) => t.addEventListener('click', () => selectCat(t.dataset.cat)));
    $('#btnDock').addEventListener('click', () => setDock(false));
    $('#btnDockOpen').addEventListener('click', () => setDock(true));
    $('#btnUndo').addEventListener('click', undo);
    $('#btnClear').addEventListener('click', clearAll);
    $('#btnPreset').addEventListener('click', () => { if ($('#presetPop').hidden) openPresetPop(); else closePresetPop(); });
    $('#presetClose').addEventListener('click', closePresetPop);
    $('#abRotL').addEventListener('click', () => rotateSelected(-Math.PI / 4));
    $('#abRotR').addEventListener('click', () => rotateSelected(Math.PI / 4));
    $('#abAct').addEventListener('click', () => { if (ui.selected != null) triggerItemAct(ui.selected); });
    $('#abRemove').addEventListener('click', removeSelected);
    $('#abClose').addEventListener('click', deselect);
    $('#btnSlots').addEventListener('click', openSlots);
    $('#slotsClose').addEventListener('click', closeSlots);
    $('#slotsModal').addEventListener('click', (e) => { if (e.target === $('#slotsModal')) closeSlots(); });
    $('#slotGrid').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-slot-act]');
      if (!b || b.disabled) return;
      slotAction(b.dataset.slotAct, parseInt(b.dataset.slot, 10));
    });
    $('#btnDone').addEventListener('click', enterPresent);
    $('#btnPhoto').addEventListener('click', capturePhoto);
    $('#btnBack').addEventListener('click', exitPresent);
    $('#btnSound').addEventListener('click', toggleSound);
    $('#btnFull').addEventListener('click', toggleFullscreen);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeSlots(); closePresetPop(); if (present.on) exitPresent(); else deselect(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (ui.selected != null && !present.on) removeSelected(); }
    });
  }

  function onResize() {
    cssW = window.innerWidth; cssH = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(DPR);
    renderer.setSize(cssW, cssH, false);
    camera.aspect = cssW / cssH;
    invalidateSafe();
    positionActionBar();
    markDirty();
  }
  // WebGL 컨텍스트가 잃었다 돌아오면 환경맵·텍스처를 다시 올려 복구
  function reuploadTextures() {
    const seen = new Set();
    const bump = (t) => { if (t && t.isTexture && !seen.has(t)) { seen.add(t); t.needsUpdate = true; } };
    const walk = (m) => {
      if (!m || seen.has(m)) return;
      seen.add(m);
      ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'alphaMap', 'emissiveMap', 'aoMap', 'envMap', 'specularMap', 'clearcoatMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'iridescenceMap', 'transmissionMap', 'thicknessMap', 'lightMap'].forEach((k) => bump(m[k]));
    };
    scene.traverse((o) => {
      if (!o.isMesh && !o.isSprite) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        walk(m);
        if (m && m.uniforms) Object.keys(m.uniforms).forEach((k) => { const u = m.uniforms[k]; if (u && u.value && u.value.isTexture) bump(u.value); });
        if (m) m.needsUpdate = true;
      });
    });
    if (scene.background && scene.background.isTexture) bump(scene.background);
    if (scene.environment && scene.environment.isTexture) bump(scene.environment);
  }
  function recoverGL() {
    window.__RECOVER_LOG = window.__RECOVER_LOG || [];
    try {
      // three r160: 컨텍스트 복구 시 GL 상태만 새로 만들어지고 텍스처 업로드 캐시가 남아
      // 화면이 검게 나오므로, 텍스처를 전부 다시 올리고 환경맵도 새로 만든다.
      try { if (renderer.properties && renderer.properties.dispose) renderer.properties.dispose(); } catch (e2) { /* noop */ }
      reuploadTextures();
      scene.environment = R.hdrEnv(renderer, bakeryEnv, 512, 256);
      renderer.shadowMap.needsUpdate = true;
      rebuildItems();
      applyDaylight(true);
      invalidateSafe();
      markDirty();
      window.__RECOVER_LOG.push('ok@' + Math.round(performance.now()));
      return true;
    } catch (e) { window.__RECOVER_LOG.push('fail:' + (e && e.message)); console.warn('recoverGL failed', e && e.message); return false; }
  }
  let loseExt = null, restoreTimer = null;
  try { loseExt = renderer.getContext().getExtension('WEBGL_lose_context'); } catch (e) { loseExt = null; }
  canvasEl.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    window.__CTX_LOST = (window.__CTX_LOST || 0) + 1;
    console.warn('bakery ctx lost @' + Math.round(performance.now()));
    try { if ((window.__CTX_LOST || 0) >= 2) applyPerf(perfTier + 1); } catch (e) { /* noop */ }
    clearTimeout(restoreTimer);
    restoreTimer = setTimeout(() => {
      try {
        const gl = renderer.getContext();
        if (!gl.isContextLost()) return;
        let ext = null;
        try { ext = gl.getExtension('WEBGL_lose_context'); } catch (e) { ext = null; }
        if (!ext) ext = loseExt;
        if (ext) ext.restoreContext();
      } catch (e) { /* noop */ }
    }, 1300);
  }, false);
  canvasEl.addEventListener('webglcontextrestored', () => {
    clearTimeout(restoreTimer);
    console.info('bakery ctx restored @' + Math.round(performance.now()));
    // three의 initGLContext() 직후 바로 텍스처를 다시 올린다 (한 프레임 늦으면 검은 화면이 남는다)
    renderer.shadowMap.needsUpdate = true;
    markDirty();
    setTimeout(() => { try { recoverGL(); } catch (e) { /* noop */ } }, 40);
    setTimeout(() => { try { recoverGL(); } catch (e) { /* noop */ } }, 420);
  });
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

  /* =====================================================================
     E-8. 렌더 루프 · 시작
     ===================================================================== */
  function renderNow() {
    updateCamera(0);
    renderer.render(scene, camera);
    needsRender = false;
  }
  let lastT = performance.now();
  let framesRendered = 0;
  let readyFlagged = false;
  let fontsSettled = true;
  let rafTicks = 0;
  function tryFlagReady() {
    if (readyFlagged) return;
    // 첫 화면이 그려지고(rAF 2틱 이상) 폰트가 준비되면 준비 완료로 표시한다
    if (framesRendered >= 1 && rafTicks >= 2 && fontsSettled) { readyFlagged = true; window.__READY = true; document.body.classList.add('ready'); }
  }
  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastT) / 1000);
    const dt = Math.min(0.25, rawDt);
    lastT = now;
    rafTicks++;
    let active = false;
    if (anims.length) { updateAnims(dt); active = true; }
    if (safeDirty) { safeDirty = false; recomputeSafe(); markDirty(); }
    const moving = updateCamera(dt);
    if (needsRender || active || moving) {
      renderer.render(scene, camera);
      needsRender = false;
      framesRendered++;
    }
    tryFlagReady();
    requestAnimationFrame(frame);
  }

  function boot() {
    if (booted) return; booted = true;
    try {
      const q = (location.search.match(/[?&]q=([a-z]+)/) || [])[1];
      if (q === 'high') autoQuality = false;
      if (q === 'low') applyPerf(2);
    } catch (e) { /* noop */ }
    buildPalette();
    buildPresets();
    bindUI();
    selectCat(ui.cat);
    {
      const sb = $('#btnSound'); sb.textContent = state.mute ? '🔇' : '🔊'; sb.classList.toggle('off', state.mute);
      sb.setAttribute('aria-pressed', state.mute ? 'false' : 'true');
    }
    rebuildItems();
    applyDaylight(true);
    setDock(true, true);
    refreshTools();
    renderSlots();
    onResize();
    lastT = performance.now();
    requestAnimationFrame((t) => { lastT = t; frame(t); });
    setTimeout(() => { markDirty(); }, 60);
    setTimeout(() => { if (!readyFlagged) { markDirty(); tryFlagReady(); } }, 1200);
    setTimeout(() => { if (!readyFlagged && framesRendered >= 1) { readyFlagged = true; window.__READY = true; document.body.classList.add('ready'); } }, 4000);
    setTimeout(() => { try { autoQualityCheck(); } catch (e) { /* noop */ } }, 900);
    setTimeout(() => { try { autoQualityCheck(); } catch (e) { /* noop */ } }, 2600);
  }
  boot();

  /* =====================================================================
     E-9. 테스트/디버그 훅
     ===================================================================== */
  window.__APP = {
    version: '1.0',
    get items() { return state.items.map((it) => Object.assign({}, it)); },
    get count() { return state.items.length; },
    get types() { return state.items.map((it) => it.t); },
    get selected() { return ui.selected; },
    get daylight() { return state.daylight; },
    get cat() { return ui.cat; },
    get dockOpen() { return ui.dockOpen; },
    get present() { return present.on; },
    get mute() { return state.mute; },
    get undoDepth() { return undoStack.length; },
    get anims() { return anims.length; },
    get frames() { return framesRendered; },
    get camera() { return { az: cam.az, el: cam.el, zoom: cam.zoom, dist: camDist, target: camDistTarget }; },
    get safe() { return Object.assign({}, safe); },
    get slots() { return state.slots.map((s) => s ? { n: s.items.length, daylight: s.daylight } : null); },
    get storage() { return localStorage.getItem(SAVE_KEY); },
    get catalogSize() { return ALL_IDS.length; },
    get presetSizes() { return Object.keys(PRESETS).map((k) => [k, PRESETS[k].items.length]); },
    get catalog() { return ALL_IDS.map((id) => ({ id, cat: CATALOG[id].cat, name: CATALOG[id].name })); },
    itemScreen(i) {
      if (!itemRefs[i]) return null;
      updateCamera(0);
      const p = projectToScreen(itemRefs[i].center);
      return { x: p.x, y: p.y, name: CATALOG[itemRefs[i].it.t].name, r: itemRefs[i].def.r };
    },
    itemScreens() { updateCamera(0); return itemRefs.map((r, i) => ({ i, t: r.it.t, x: projectToScreen(r.center).x, y: projectToScreen(r.center).y, base: projectToScreen(new T.Vector3(r.it.x, r.it.y, r.it.z)) })); },
    selectIndex(i) { selectItem(i); return ui.selected; },
    deselect() { deselect(); },
    rotate(d) { rotateSelected(d == null ? Math.PI / 4 : d); },
    removeSelected() { removeSelected(); },
    act() { if (ui.selected != null) triggerItemAct(ui.selected); },
    addById(id) { addItemFromChip(id); return state.items.length; },
    applyPreset(k) { applyPreset(k); },
    clearAll() { clearAll(); },
    undo() { undo(); },
    setDaylight(m) { setDaylight(m); },
    enterPresent() { enterPresent(); },
    exitPresent() { exitPresent(); },
    bench() { const t = performance.now(); renderNow(); return performance.now() - t; },
    refresh() { markDirty(); },
    pump(n) { const k = n || 6; return new Promise((res) => { let i = 0; const step = () => { markDirty(); if (++i < k) requestAnimationFrame(step); else res(true); }; requestAnimationFrame(step); }); },
    recoverGL() { return recoverGL(); },
    photoDebug() {
      renderNow();
      const gl = renderer.getContext();
      const w = renderer.domElement.width, h = renderer.domElement.height;
      const buf = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let s = 0; for (let i = 0; i < buf.length; i += 4008) s += buf[i] + buf[i + 1] + buf[i + 2];
      return { w, h, s, err: gl.getError(), lost: gl.isContextLost(), dpr: DPR, frames: framesRendered };
    },
    setDpr(x) { DPR = x; renderer.setPixelRatio(DPR); renderer.setSize(cssW, cssH, false); markDirty(); },
    quality(t) { applyPerf(t); return perfTier; },
    autoQualityOff() { autoQuality = false; return true; },
    benchMedian(n) {
      const a = [];
      for (let i = 0; i < (n || 4); i++) { const t0 = performance.now(); renderNow(); a.push(performance.now() - t0); }
      a.sort((x, y) => x - y);
      return a[Math.floor(a.length / 2)];
    },
    setFast(on) {
      window.__FAST = !!on;
      const sz = on ? 512 : 2048;
      try {
        sunLight.shadow.mapSize.set(sz, sz); if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
        warmSpots.forEach((o) => { if (o.light.castShadow) { const s = on ? 512 : 1024; o.light.shadow.mapSize.set(s, s); if (o.light.shadow.map) { o.light.shadow.map.dispose(); o.light.shadow.map = null; } } });
        const seen = new Set();
        scene.traverse((o) => {
          if (!o.isMesh) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (!m || seen.has(m) || m.transmission == null || m.transmission <= 0) return;
            seen.add(m);
            if (on) { m.userData._tr = m.transmission; m.transmission = 0; m.opacity = 0.42; m.transparent = true; }
            else if (m.userData._tr) { m.transmission = m.userData._tr; m.opacity = 1; m.transparent = false; }
            m.needsUpdate = true;
          });
        });
      } catch (e) { /* noop */ }
      renderer.shadowMap.needsUpdate = true;
      markDirty();
      return true;
    },
    setCam(a) { if (a.az != null) cam.az = a.az; if (a.el != null) cam.el = a.el; if (a.zoom != null) cam.zoom = a.zoom; markDirty(); },
    loseGL() { const ext = renderer.getContext().getExtension('WEBGL_lose_context'); window.__loseExt = ext; if (ext) { ext.loseContext(); return true; } return false; },
    restoreGL() { const ext = window.__loseExt; if (ext) { ext.restoreContext(); return true; } return false; },
    addAt(id, x, z, y, ry) { const d = CATALOG[id]; if (!d) return -1; pushUndo(); const it = { t: id, x, z, y: y == null ? F : y, ry: ry || 0 }; if (d.toggle) it.on = true; state.items.push(it); rebuildItems(); commit(); return state.items.length - 1; },
    diag() {
      const gl = renderer.getContext();
      return {
        dpr: DPR, frames: framesRendered, texMem: renderer.info.memory.textures, geoMem: renderer.info.memory.geometries,
        programs: renderer.info.programs ? renderer.info.programs.length : -1,
        lost: gl.isContextLost(), glErr: gl.getError(),
        autoShadow: renderer.shadowMap.autoUpdate, needShadow: renderer.shadowMap.needsUpdate,
        canvas: [renderer.domElement.width, renderer.domElement.height]
      };
    }
  };
})();
