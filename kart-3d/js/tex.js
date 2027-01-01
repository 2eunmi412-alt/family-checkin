/* ============================================================
   kart-3d-full — tex.js
   캔버스로 그리는 모든 텍스처 (아스팔트·배너·건물·코인·헬멧·바다…)
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = (window.KTX = {});
  const FONT = "'JuaKart','Jua','Pretendard',sans-serif";

  function tex(c, opts) {
    opts = opts || {};
    const t = new T.CanvasTexture(c);
    t.colorSpace = opts.linear ? T.NoColorSpace : T.SRGBColorSpace;
    if (opts.repeat) { t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; }
    if (opts.repeatY) t.wrapT = T.RepeatWrapping;
    if (opts.repeatX) t.wrapS = T.RepeatWrapping;
    t.anisotropy = opts.aniso || 8;
    t.needsUpdate = true;
    return t;
  }
  TX.tex = tex;

  /* ------------------------------------------------------------
     아스팔트 (512 가로 = 트랙 폭, 1024 세로 = 트랙 길이 타일)
     o: base, line, seed, leaves(0..1), frost(0..1), sand(0..1), joints(bool)
  ------------------------------------------------------------ */
  TX.asphalt = function (o) {
    o = o || {};
    const W = 512, H = 1024;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const R = U.mulberry32(o.seed || 77);
    g.fillStyle = o.base || '#585d68';
    g.fillRect(0, 0, W, H);

    // 큰 톤 변화
    for (let i = 0; i < 26; i++) {
      const x = R() * W, w = 40 + R() * 150, a = 0.03 + R() * 0.05;
      const dark = R() < 0.5;
      const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      const col = dark ? '0,0,0' : '255,255,255';
      gr.addColorStop(0, 'rgba(' + col + ',0)');
      gr.addColorStop(0.5, 'rgba(' + col + ',' + a.toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      g.fillRect(x - w / 2, 0, w, H);
    }
    // 보수 흔적
    for (let i = 0; i < 5; i++) {
      const x = R() * W, y = R() * H, w = 60 + R() * 120, h = 50 + R() * 90;
      g.fillStyle = R() < 0.5 ? 'rgba(20,22,28,0.10)' : 'rgba(255,255,255,0.045)';
      g.fillRect(x - w / 2, y - h / 2, w, h);
    }
    // 타이어 닳은 차선
    [0.30, 0.70].forEach(function (fx) {
      const cx = fx * W, w = 86;
      const gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      gr.addColorStop(0, 'rgba(10,12,16,0)');
      gr.addColorStop(0.35, 'rgba(10,12,16,0.16)');
      gr.addColorStop(0.5, 'rgba(10,12,16,0.22)');
      gr.addColorStop(0.65, 'rgba(10,12,16,0.16)');
      gr.addColorStop(1, 'rgba(10,12,16,0)');
      g.fillStyle = gr;
      g.fillRect(cx - w / 2, 0, w, H);
    });
    // 스키드 마크
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x0 = 70 + R() * 380, y0 = R() * H, len = 90 + R() * 240;
      const bend = (R() - 0.5) * 90;
      g.strokeStyle = 'rgba(12,13,17,' + (0.10 + R() * 0.16).toFixed(3) + ')';
      g.lineWidth = 5 + R() * 9;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + bend, y0 + len * 0.5, x0 + bend * 0.35, y0 + len);
      g.stroke();
    }
    // 골재
    for (let i = 0; i < 12000; i++) {
      const x = R() * W, y = R() * H, r = 0.5 + R() * 1.5;
      const light = R() < 0.5;
      g.fillStyle = light
        ? 'rgba(235,238,245,' + (0.04 + R() * 0.11).toFixed(3) + ')'
        : 'rgba(8,10,14,' + (0.05 + R() * 0.13).toFixed(3) + ')';
      g.fillRect(x, y, r, r);
    }
    // 균열
    g.strokeStyle = 'rgba(15,17,22,0.22)';
    for (let i = 0; i < 4; i++) {
      g.lineWidth = 1 + R();
      let x = R() * W, y = R() * H;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (R() - 0.5) * 60; y += 14 + R() * 26; g.lineTo(x, y); }
      g.stroke();
    }
    // ---- 얼음 (빙판) ----
    if (o.frost) {
      g.fillStyle = 'rgba(214,240,255,' + (0.22 * o.frost).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
      // 반짝 얼음 균열
      for (let i = 0; i < 26; i++) {
        let x = R() * W, y = R() * H;
        g.strokeStyle = 'rgba(255,255,255,' + (0.18 + R() * 0.3) * o.frost + ')';
        g.lineWidth = 1 + R() * 1.6;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 90; y += (R() - 0.5) * 90; g.lineTo(x, y); }
        g.stroke();
      }
      for (let i = 0; i < 60; i++) {
        const x = R() * W, y = R() * H, r = 2 + R() * 8;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,' + (0.35 * o.frost).toFixed(2) + ')');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // ---- 단풍잎 흩어짐 ----
    if (o.leaves) {
      const lc = ['#e2632a', '#f08b2c', '#d94a25', '#f2b23a', '#c73b22'];
      const nL = Math.round(46 * o.leaves);
      for (let i = 0; i < nL; i++) {
        const x = 30 + R() * (W - 60), y = R() * H;
        g.save(); g.translate(x, y); g.rotate(R() * 6.28);
        g.fillStyle = lc[Math.floor(R() * lc.length)];
        g.globalAlpha = 0.55 + R() * 0.35;
        const s = 4 + R() * 7;
        g.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + k * Math.PI * 2 / 5;
          g.lineTo(Math.cos(a) * s, Math.sin(a) * s);
          const a2 = a + Math.PI / 5;
          g.lineTo(Math.cos(a2) * s * 0.42, Math.sin(a2) * s * 0.42);
        }
        g.closePath(); g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
    }
    // ---- 모래 ----
    if (o.sand) {
      for (let i = 0; i < 34; i++) {
        const x = R() * W, w = 60 + R() * 180, a = 0.06 + R() * 0.10;
        const gr = g.createLinearGradient(x - w, 0, x + w, 0);
        gr.addColorStop(0, 'rgba(226,186,120,0)');
        gr.addColorStop(0.5, 'rgba(226,186,120,' + (a * o.sand).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(226,186,120,0)');
        g.fillStyle = gr; g.fillRect(x - w, 0, w * 2, H);
      }
      for (let i = 0; i < 400; i++) {
        g.fillStyle = 'rgba(240,210,150,' + (0.06 + R() * 0.16).toFixed(3) + ')';
        g.fillRect(R() * W, R() * H, 1 + R() * 2.4, 1 + R() * 2);
      }
    }
    // ---- 다리 신축 이음매 ----
    if (o.joints) {
      g.fillStyle = 'rgba(10,14,22,0.42)';
      for (let k = 0; k < 4; k++) g.fillRect(0, (k + 0.5) * H / 4 - 5, W, 10);
      g.fillStyle = 'rgba(255,255,255,0.10)';
      for (let k = 0; k < 4; k++) g.fillRect(0, (k + 0.5) * H / 4 + 5, W, 3);
    }

    // ---- 차선 ----
    if (o.noLines !== true) {
      g.fillStyle = o.line || '#f6f3ea';
      const lw = 12, edge = 26;
      g.globalAlpha = 0.96;
      g.fillRect(edge, 0, lw, H);
      g.fillRect(W - edge - lw, 0, lw, H);
      g.globalAlpha = 0.55;
      g.fillRect(edge + lw + 7, 0, 3, H);
      g.fillRect(W - edge - lw - 10, 0, 3, H);
      g.globalAlpha = 0.95;
      const period = H / 5, dash = 104, gw = 13;
      for (let k = 0; k < 5; k++) {
        const y0 = k * period + (period - dash) / 2;
        g.fillRect(W / 2 - gw / 2, y0, gw, dash);
      }
      g.globalAlpha = 1;
    }

    return tex(c, { repeatY: true, aniso: o.aniso || 16 });
  };

  /* 잔디/땅 노이즈 */
  TX.groundNoise = function (seed, opts) {
    opts = opts || {};
    const S = 256;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const R = U.mulberry32(seed || 5);
    g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S, r = 10 + R() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const l = R() < 0.5 ? 0 : 255;
      gr.addColorStop(0, 'rgba(' + l + ',' + l + ',' + l + ',0.10)');
      gr.addColorStop(1, 'rgba(' + l + ',' + l + ',' + l + ',0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < (opts.blades || 2600); i++) {
      const x = R() * S, y = R() * S;
      const l = R() < 0.5 ? 255 : 40;
      g.strokeStyle = 'rgba(' + l + ',' + l + ',' + l + ',' + (0.05 + R() * 0.12).toFixed(3) + ')';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - 2 - R() * 4); g.stroke();
    }
    return tex(c, { repeat: true, aniso: 8 });
  };

  /* 체커 */
  TX.checker = function (cols, rows, a, b) {
    const S = 256;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const cw = S / cols, ch = S / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      g.fillStyle = ((x + y) % 2 === 0) ? (a || '#f8f8f4') : (b || '#16181d');
      g.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
    }
    return tex(c, { aniso: 16 });
  };

  /* 텍스트 배너 (현수막) */
  TX.banner = function (text, o) {
    o = o || {};
    const W = o.w || 1024, H = o.h || 200;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, o.bg1 || '#ff5a4e');
    grad.addColorStop(1, o.bg2 || '#d61f33');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    if (o.check !== false) {
      const cs = H / 10;
      for (let y = 0; y < 10; y++) {
        for (let x = 0; x < 3; x++) {
          g.fillStyle = ((x + y) % 2 === 0) ? '#ffffff' : '#16181d';
          g.fillRect(x * cs, y * cs, cs, cs);
          g.fillRect(W - (x + 1) * cs, y * cs, cs, cs);
        }
      }
    }
    g.strokeStyle = o.border || 'rgba(255,255,255,0.92)';
    g.lineWidth = Math.max(3, H * 0.035);
    const m = H * 0.11;
    const rr = H * 0.12;
    g.beginPath();
    g.moveTo(m + rr, m); g.lineTo(W - m - rr, m); g.quadraticCurveTo(W - m, m, W - m, m + rr);
    g.lineTo(W - m, H - m - rr); g.quadraticCurveTo(W - m, H - m, W - m - rr, H - m);
    g.lineTo(m + rr, H - m); g.quadraticCurveTo(m, H - m, m, H - m - rr);
    g.lineTo(m, m + rr); g.quadraticCurveTo(m, m, m + rr, m);
    g.closePath(); g.stroke();
    g.font = (o.weight || '') + ' ' + Math.round(H * (o.size || 0.5)) + 'px ' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(4, H * 0.085);
    g.strokeStyle = o.stroke || 'rgba(60,16,8,0.9)';
    const ty = H * 0.53;
    g.strokeText(text, W / 2, ty);
    if (o.shadow) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillText(text, W / 2, ty + H * 0.035); }
    g.fillStyle = o.fg || '#ffffff';
    g.fillText(text, W / 2, ty);
    return tex(c, { aniso: 16 });
  };

  /* 스폰서 보드 아틀라스: 4열 × 2행 (512×128 셀) → 보드 전체가 드로우콜 1개 */
  TX.bannerAtlas = function (defs) {
    const CW = 512, CH = 128, COLS = 4, ROWS = 2;
    const c = U.canvas(CW * COLS, CH * ROWS), g = c.getContext('2d');
    g.fillStyle = '#222a3a'; g.fillRect(0, 0, c.width, c.height);
    defs.slice(0, COLS * ROWS).forEach(function (d, i) {
      const ox = (i % COLS) * CW, oy = Math.floor(i / COLS) * CH;
      g.save();
      g.beginPath(); g.rect(ox, oy, CW, CH); g.clip();
      g.translate(ox, oy);
      const grad = g.createLinearGradient(0, 0, 0, CH);
      grad.addColorStop(0, d.bg1 || '#ffcf3a');
      grad.addColorStop(1, d.bg2 || '#ff9a1f');
      g.fillStyle = grad; g.fillRect(0, 0, CW, CH);
      // 사선 줄무늬 장식
      g.globalAlpha = 0.12; g.fillStyle = '#ffffff';
      for (let k = -2; k < 12; k++) { g.beginPath(); g.moveTo(k * 60, CH); g.lineTo(k * 60 + 30, CH); g.lineTo(k * 60 + 90, 0); g.lineTo(k * 60 + 60, 0); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
      // 테두리
      g.strokeStyle = d.border || 'rgba(255,255,255,0.85)'; g.lineWidth = 6;
      g.strokeRect(6, 6, CW - 12, CH - 12);
      // 글자
      g.font = Math.round(CH * (d.size || 0.56)) + 'px ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = 10;
      g.strokeStyle = d.stroke || 'rgba(40,16,0,0.9)';
      g.strokeText(d.text, CW / 2, CH * 0.54);
      g.fillStyle = d.fg || '#ffffff';
      g.fillText(d.text, CW / 2, CH * 0.54);
      g.restore();
    });
    const t = tex(c, { aniso: 16 });
    t.userData = { cols: COLS, rows: ROWS, cw: CW, ch: CH, count: Math.min(defs.length, COLS * ROWS) };
    return t;
  };
  TX.atlasCellUV = function (atlas, i) {
    const d = atlas.userData;
    const col = i % d.cols, row = Math.floor(i / d.cols) % d.rows;
    // UV(0,0)=왼쪽 아래 → 캔버스 위가 v=1
    const u0 = col / d.cols, u1 = (col + 1) / d.cols;
    const v1 = 1 - row / d.rows, v0 = 1 - (row + 1) / d.rows;
    return [u0, v0, u1, v1];
  };

  /* 네온 사인 (투명 배경 + 발광 글자) */
  TX.neonSign = function (text, color, o) {
    o = o || {};
    const W = o.w || 512, H = o.h || 192;
    const c = U.canvas(W, H), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    const fs = Math.round(H * (o.size || 0.62));
    g.font = fs + 'px ' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color;
    g.fillStyle = color;
    [42, 22, 10].forEach(function (blur) {
      g.shadowBlur = blur;
      g.globalAlpha = blur > 30 ? 0.85 : 1;
      g.fillText(text, W / 2, H * 0.52);
    });
    g.shadowBlur = 0;
    g.fillStyle = o.core || '#ffffff';
    g.globalAlpha = 0.96;
    g.font = Math.round(fs * 0.94) + 'px ' + FONT;
    g.fillText(text, W / 2, H * 0.52);
    g.globalAlpha = 1;
    if (o.frame !== false) {
      g.strokeStyle = color; g.lineWidth = Math.max(3, H * 0.03);
      g.shadowColor = color; g.shadowBlur = 18;
      const m = H * 0.09;
      g.strokeRect(m, m, W - 2 * m, H - 2 * m);
      g.shadowBlur = 0;
    }
    return tex(c, { aniso: 8 });
  };

  /* 네온 사인 아틀라스 (2열 × 4행, 512×176셀) → 사인 전체 드로우콜 1개 */
  TX.signAtlas = function (defs) {
    const CW = 512, CH = 176, COLS = 2, ROWS = 4;
    const c = U.canvas(CW * COLS, CH * ROWS), g = c.getContext('2d');
    defs.slice(0, COLS * ROWS).forEach(function (d, i) {
      const ox = (i % COLS) * CW, oy = Math.floor(i / COLS) * CH;
      g.save(); g.beginPath(); g.rect(ox, oy, CW, CH); g.clip(); g.translate(ox, oy);
      const color = d[1];
      const fs = Math.round(CH * 0.62);
      g.font = fs + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = color; g.fillStyle = color;
      [36, 18, 8].forEach(function (blur) { g.shadowBlur = blur; g.fillText(d[0], CW / 2, CH * 0.52); });
      g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.font = Math.round(fs * 0.94) + 'px ' + FONT;
      g.fillText(d[0], CW / 2, CH * 0.52);
      g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 16;
      g.strokeRect(CH * 0.09, CH * 0.09, CW - CH * 0.18, CH - CH * 0.18);
      g.shadowBlur = 0;
      g.restore();
    });
    const t = tex(c, { aniso: 8 });
    t.userData = { cols: COLS, rows: ROWS, count: Math.min(defs.length, COLS * ROWS) };
    return t;
  };
  TX.signCellUV = function (atlas, i) {
    const d = atlas.userData;
    const col = i % d.cols, row = Math.floor(i / d.cols) % d.rows;
    return [col / d.cols, 1 - (row + 1) / d.rows, (col + 1) / d.cols, 1 - row / d.rows];
  };

  /* 빌딩 외벽 + 불 켜진 창문 (공용 4종) */
  TX.facade = function (seed, o) {
    o = o || {};
    const W = 256, H = 512;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const R = U.mulberry32(seed || 3);
    const base = o.base || ['#0d1230', '#12102c', '#0a1730', '#181233', '#0f0c24'][Math.floor(R() * 5)];
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const vg = g.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(0,0,0,0.35)'); vg.addColorStop(0.5, 'rgba(255,255,255,0.05)'); vg.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    const cols = o.cols || 8, rows = o.rows || 16;
    const mx = 14, my = 12;
    const cw = (W - 2 * mx) / cols, ch = (H - 2 * my) / rows;
    const palette = o.palette || ['#ffd45c', '#ffb84d', '#4fdcff', '#ff6fc8', '#ff9a4d', '#66d8ff', '#ffe08a', '#9b82ff'];
    const litP = o.litP == null ? 0.5 : o.litP;
    for (let r = 0; r < rows; r++) {
      const floorDark = R() < 0.13;
      for (let q = 0; q < cols; q++) {
        const x = mx + q * cw + cw * 0.14, y = my + r * ch + ch * 0.16;
        const ww = cw * 0.72, wh = ch * 0.62;
        const lit = floorDark ? R() < 0.08 : R() < litP;
        if (lit) {
          const col = palette[Math.floor(R() * palette.length)];
          g.globalAlpha = 0.42 + R() * 0.42;
          g.fillStyle = col; g.fillRect(x, y, ww, wh);
          g.globalAlpha = 0.22; g.fillStyle = '#ffffff';
          g.fillRect(x + ww * 0.14, y + wh * 0.14, ww * 0.44, wh * 0.34);
          g.globalAlpha = 0.55; g.fillStyle = base;
          g.fillRect(x + ww * 0.47, y, ww * 0.08, wh);
        } else {
          g.globalAlpha = 1;
          g.fillStyle = 'rgba(24,34,72,' + (0.5 + R() * 0.35).toFixed(2) + ')';
          g.fillRect(x, y, ww, wh);
        }
      }
    }
    g.globalAlpha = 1;
    return tex(c, { repeat: true, aniso: 8 });
  };

  /* 젖은 노면 반사 스트릭 */
  TX.streak = function () {
    const W = 128, H = 512;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const ty = y / (H - 1);
      const fadeY = Math.pow(1 - ty, 1.25) * Math.min(1, ty * 14);
      for (let x = 0; x < W; x++) {
        const tx = (x + 0.5) / W * 2 - 1;
        const a = Math.exp(-tx * tx * 5.2) * fadeY;
        const i = (y * W + x) * 4;
        img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    g.putImageData(img, 0, 0);
    return tex(c);
  };

  /* 비/눈/모래/꽃잎/단풍잎 파티클 텍스처 */
  TX.rainDrop = function () {
    const W = 32, H = 96;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(220,240,255,0.9)');
    gr.addColorStop(0.9, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(W * 0.42, 0, W * 0.16, H);
    g.globalCompositeOperation = 'destination-in';
    const gx = g.createLinearGradient(0, 0, W, 0);
    gx.addColorStop(0, 'rgba(255,255,255,0)');
    gx.addColorStop(0.5, 'rgba(255,255,255,1)');
    gx.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gx; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    return tex(c);
  };
  TX.snowFlake = function () {
    const S = 64;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.4)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return tex(c);
  };
  TX.leafShape = function (kind) {
    const S = 64;
    const c = U.canvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.fillStyle = '#ffffff';
    if (kind === 'maple') {
      // 5갈래 단풍잎 실루엣
      const pts = [];
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + k * Math.PI * 2 / 5;
        pts.push([Math.cos(a) * 26, Math.sin(a) * 26]);
        const a2 = a + Math.PI / 5;
        pts.push([Math.cos(a2) * 10, Math.sin(a2) * 10]);
      }
      g.beginPath();
      pts.forEach(function (p, i) { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
      g.closePath(); g.fill();
      g.fillRect(-2.5, 6, 5, 20);
    } else {
      // 부드러운 꽃잎
      g.beginPath(); g.ellipse(0, 0, 13, 22, 0.5, 0, Math.PI * 2); g.fill();
    }
    return tex(c);
  };
  TX.grainShape = function () {
    const S = 32;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return tex(c);
  };

  /* 코인 앞면 (단일 머티리얼 인스턴스용) */
  TX.coinFace = function () {
    const S = 128;
    const c = U.canvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    let gr = g.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, '#ffd24a'); gr.addColorStop(0.5, '#ffb300'); gr.addColorStop(1, '#e08600');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    gr = g.createRadialGradient(48, 40, 4, 64, 64, 56);
    gr.addColorStop(0, '#fff2a8'); gr.addColorStop(0.55, '#ffc41e'); gr.addColorStop(1, '#e28a00');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 47, 0, Math.PI * 2); g.fill();
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? 30 : 13;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = 64 + Math.cos(a) * rr, y = 66 + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fillStyle = '#fffbe0'; g.fill();
    g.lineWidth = 3; g.strokeStyle = '#b46500'; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 64, 52, -2.5, -1.6); g.stroke();
    return tex(c, { aniso: 8 });
  };

  /* ? 아이템 박스 면 */
  TX.itemFace = function (phase) {
    const S = 128;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, S, S);
    const sets = [
      ['#ff3fb8', '#ffb02e', '#22c8ff'],
      ['#25d8ff', '#6a5cff', '#ff4fb8'],
      ['#ffb400', '#ff5a2e', '#ff3f8e'],
    ];
    const p = sets[(phase || 0) % sets.length];
    gr.addColorStop(0, p[0]); gr.addColorStop(0.5, p[1]); gr.addColorStop(1, p[2]);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(S * 0.5, 0); g.lineTo(0, S * 0.62); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 9; g.strokeRect(4.5, 4.5, S - 9, S - 9);
    g.font = '86px ' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = 'rgba(70,40,120,0.85)'; g.lineJoin = 'round';
    g.strokeText('?', 64, 68);
    g.fillStyle = '#ffffff'; g.fillText('?', 64, 68);
    return tex(c, { aniso: 8 });
  };

  /* 드라이버 헬멧 */
  TX.helmet = function (o) {
    o = o || {};
    const W = 512, H = 256;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const base = o.base || '#f6f7fb';
    const stripe = o.stripe || '#e8251f';
    const trim = o.trim || '#ffc531';
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    [128, 384].forEach(function (cx) {
      g.fillStyle = trim;
      g.fillRect(cx - 34, 34, 68, H - 34);
      g.fillRect(cx - 40, 96, 10, H - 96);
      g.fillRect(cx + 30, 96, 10, H - 96);
      g.fillStyle = stripe;
      g.fillRect(cx - 22, 20, 44, H - 20);
      g.fillStyle = base;
      g.fillRect(cx - 4, 20, 8, H - 20);
      g.fillStyle = stripe;
    });
    g.beginPath(); g.arc(128, 150, 46, 0, Math.PI * 2);
    g.fillStyle = '#13235a'; g.fill();
    g.lineWidth = 7; g.strokeStyle = '#ffcf3a'; g.stroke();
    const numStr = String(o.number == null ? '7' : o.number);
    g.font = (numStr.length > 1 ? (numStr.length > 2 ? 30 : 40) : 58) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.fillText(numStr, 128, 154);
    [0, 512, 256].forEach(function (cx) {
      g.beginPath(); g.ellipse(cx, 168, 26, 36, 0, 0, Math.PI * 2);
      g.fillStyle = trim; g.fill();
      g.beginPath(); g.ellipse(cx, 168, 12, 18, 0, 0, Math.PI * 2);
      g.fillStyle = '#ffffff'; g.fill();
    });
    const vx0 = 384 - 64, vx1 = 384 + 64, vy0 = 92, vy1 = 166;    const vg = g.createLinearGradient(vx0, vy0, vx1, vy1);
    vg.addColorStop(0, '#0a1524'); vg.addColorStop(0.45, '#15506e'); vg.addColorStop(0.6, '#8fe6ff'); vg.addColorStop(0.72, '#123247'); vg.addColorStop(1, '#060c16');
    g.beginPath();
    const rr = 26;
    g.moveTo(vx0 + rr, vy0); g.lineTo(vx1 - rr, vy0); g.quadraticCurveTo(vx1, vy0, vx1, vy0 + rr);
    g.lineTo(vx1, vy1 - rr); g.quadraticCurveTo(vx1, vy1, vx1 - rr, vy1);
    g.lineTo(vx0 + rr, vy1); g.quadraticCurveTo(vx0, vy1, vx0, vy1 - rr);
    g.lineTo(vx0, vy0 + rr); g.quadraticCurveTo(vx0, vy0, vx0 + rr, vy0);
    g.closePath();
    g.fillStyle = vg; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#0c1626'; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(vx0 + 26, vy0 + 22); g.quadraticCurveTo(vx0 + 54, vy0 + 12, vx0 + 86, vy0 + 16); g.stroke();
    // 레이서 이니셜 데칼 (뒤통수 엠블럼 아래 작은 리본)
    if (o.decal) {
      const tx = 128, ty = 212;
      g.fillStyle = '#13235a';
      g.beginPath();
      if (g.roundRect) g.roundRect(tx - 48, ty - 15, 96, 30, 12); else g.rect(tx - 48, ty - 15, 96, 30);
      g.fill();
      g.lineWidth = 4; g.strokeStyle = trim; g.stroke();
      g.font = '26px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff'; g.fillText(o.decal, tx, ty + 1);
    }
    return tex(c, { aniso: 8 });
  };

  /* ============================================================
     ⚽🏀 20270101n — 'twinball' 축구·농구 볼 카트 전용 헬멧 텍스처
     반은 ⚽ 축구공(흰 바탕 + 검정 오각형 패치) / 반은 🏀 농구공(주황 + 검정 골)
     구 UV: u=0 → -X(왼쪽) · u=0.25(px128) → +Z(뒤통수) · u=0.5 → +X(오른쪽) · u=0.75(px384) → -Z(얼굴)
     → 뒤에서 보면 뒤통수 한가운데(px128)를 경계로 왼쪽 흰 축구공 · 오른쪽 주황 농구공!
  ============================================================ */
  TX.helmetTwin = function (o) {
    o = o || {};
    const W = 512, H = 256;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const trim = o.trim || '#ffcc33';
    const A = 128, B = 384;                    // px 128..384 = +X 쪽 반 = 🏀 농구공

    /* ---------- ⚽ 왼쪽 반 (px 0..128 · 384..512): 흰 바탕 + 검정 오각형 ---------- */
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, '#dde3ee'); wg.addColorStop(0.34, '#f6f8fc'); wg.addColorStop(0.72, '#ffffff'); wg.addColorStop(1, '#d5dce9');
    g.fillStyle = wg;
    g.fillRect(0, 0, A, H); g.fillRect(B, 0, W - B, H);
    // 흰 패널 이음선(옅은 회색)
    g.strokeStyle = 'rgba(138,150,172,0.55)'; g.lineWidth = 3; g.lineCap = 'round';
    [[0, 82, 128, 82], [0, 178, 128, 178], [64, 0, 64, 256], [448, 0, 448, 256], [384, 116, 512, 116], [384, 198, 512, 198]].forEach(function (s) {
      g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke();
    });
    function pent(cx, cy, r, rot) {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + i * Math.PI * 2 / 5;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    }
    // 검정 오각형 패치 — 좌우 UV 경계(px 0/512)에서 잘리지 않게 ±W 복사
    [[62, 34, 25, -0.3, 0.82], [66, 216, 23, 0.4, 0.72], [452, 50, 26, 0.2, 0.84], [432, 182, 23, -0.45, 0.76], [506, 132, 21, 0.1, 0.80], [402, 24, 17, 0.5, 0.7]].forEach(function (p) {
      [-W, 0, W].forEach(function (ox) {
        g.save(); g.translate(p[0] + ox, p[1]); g.scale(1, p[4]);
        pent(0, 0, p[2], p[3]);
        g.fillStyle = '#15171d'; g.fill();
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.62)'; g.stroke();
        g.restore();
      });
    });

    /* ---------- 🏀 오른쪽 반 (px 128..384): 주황 가죽 + 검정 골 ---------- */
    g.save();
    g.beginPath(); g.rect(A, 0, B - A, H); g.clip();
    const og = g.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#b64f0d'); og.addColorStop(0.2, '#e06c18'); og.addColorStop(0.52, '#f48a26'); og.addColorStop(0.84, '#dd6a16'); og.addColorStop(1, '#b64f0d');
    g.fillStyle = og; g.fillRect(A, 0, B - A, H);
    const R0 = U.mulberry32(8812);
    for (let i = 0; i < 2600; i++) {
      const x = A + R0() * (B - A), y = R0() * H, rr = 0.7 + R0() * 1.1;
      g.fillStyle = R0() < 0.55 ? 'rgba(110,44,6,' + (0.05 + R0() * 0.1).toFixed(3) + ')' : 'rgba(255,206,140,' + (0.05 + R0() * 0.1).toFixed(3) + ')';
      g.beginPath(); g.ellipse(x, y, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#1a0d05'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(A, 116); g.quadraticCurveTo(256, 90, B, 116); g.stroke();          // 가로 골
    g.beginPath(); g.moveTo(196, -6); g.quadraticCurveTo(172, 128, 196, H + 6); g.stroke();     // 세로 골 1
    g.beginPath(); g.moveTo(316, -6); g.quadraticCurveTo(340, 128, 316, H + 6); g.stroke();     // 세로 골 2
    g.beginPath(); g.moveTo(A, 206); g.quadraticCurveTo(256, 228, B, 206); g.stroke();          // 아래 호
    g.strokeStyle = 'rgba(255,184,116,0.34)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(A, 110); g.quadraticCurveTo(256, 84, B, 110); g.stroke();
    g.restore();

    /* ---------- 반반 경계 파이핑(금색) — 뒤통수 한가운데 + 얼굴 한가운데 ---------- */
    [A, B].forEach(function (x) {
      g.fillStyle = trim; g.fillRect(x - 5, 0, 10, H);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 1.5, 0, 3, H);
    });

    /* ---------- 귀 패드 (양옆 ±X) ---------- */
    [0, 512, 256].forEach(function (cx) {
      g.beginPath(); g.ellipse(cx, 168, 26, 36, 0, 0, Math.PI * 2);
      g.fillStyle = trim; g.fill();
      g.beginPath(); g.ellipse(cx, 168, 12, 18, 0, 0, Math.PI * 2);
      g.fillStyle = '#ffffff'; g.fill();
    });

    /* ---------- 뒤통수 번호 원판 (88) — 반반 경계 위에 콕 ---------- */
    g.beginPath(); g.arc(128, 146, 48, 0, Math.PI * 2);
    g.fillStyle = '#13235a'; g.fill();
    g.lineWidth = 8; g.strokeStyle = '#ffcf3a'; g.stroke();
    const numStr = String(o.number == null ? '88' : o.number);
    g.font = (numStr.length > 1 ? (numStr.length > 2 ? 30 : 40) : 58) + 'px ' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.fillText(numStr, 128, 150);

    /* ---------- 얼굴 앞 바이저 ---------- */
    const vx0 = 384 - 64, vx1 = 384 + 64, vy0 = 92, vy1 = 166;
    const vg = g.createLinearGradient(vx0, vy0, vx1, vy1);
    vg.addColorStop(0, '#0a1524'); vg.addColorStop(0.45, '#15506e'); vg.addColorStop(0.6, '#8fe6ff'); vg.addColorStop(0.72, '#123247'); vg.addColorStop(1, '#060c16');
    g.beginPath();
    const rr = 26;
    g.moveTo(vx0 + rr, vy0); g.lineTo(vx1 - rr, vy0); g.quadraticCurveTo(vx1, vy0, vx1, vy0 + rr);
    g.lineTo(vx1, vy1 - rr); g.quadraticCurveTo(vx1, vy1, vx1 - rr, vy1);
    g.lineTo(vx0 + rr, vy1); g.quadraticCurveTo(vx0, vy1, vx0, vy1 - rr);
    g.lineTo(vx0, vy0 + rr); g.quadraticCurveTo(vx0, vy0, vx0 + rr, vy0);
    g.closePath();
    g.fillStyle = vg; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#0c1626'; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(vx0 + 26, vy0 + 22); g.quadraticCurveTo(vx0 + 54, vy0 + 12, vx0 + 86, vy0 + 16); g.stroke();
    return tex(c, { aniso: 8 });
  };

  /* 레이서 데칼 번호판 (리어 범퍼용) */
  TX.decalPlate = function (text) {
    const W = 512, H = 128;
    const c = U.canvas(W, H), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#101b4a'); gr.addColorStop(0.5, '#1b2f7a'); gr.addColorStop(1, '#0c153c');
    g.fillStyle = gr;
    g.beginPath();
    if (g.roundRect) g.roundRect(6, 8, W - 12, H - 16, 30); else g.rect(6, 8, W - 12, H - 16);
    g.fill();
    g.lineWidth = 8; g.strokeStyle = '#ffd23f'; g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    if (g.roundRect) g.roundRect(18, 20, W - 36, H - 40, 22); else g.rect(18, 20, W - 36, H - 40);
    g.stroke();
    g.font = 'italic 900 74px ' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = 'rgba(120, 30, 0, 0.85)';
    g.strokeText(text, W / 2, H * 0.54);
    const fg = g.createLinearGradient(0, 30, 0, H - 30);
    fg.addColorStop(0, '#fff6c9'); fg.addColorStop(0.55, '#ffd23f'); fg.addColorStop(1, '#ff9f1c');
    g.fillStyle = fg;
    g.fillText(text, W / 2, H * 0.54);
    return tex(c, { aniso: 8 });
  };

  /* 카트 번호 원형 라운델 */
  TX.roundel = function (text, ring, bg, fg) {
    const S = 128;
    const c = U.canvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fillStyle = bg || '#ffffff'; g.fill();
    g.lineWidth = 9; g.strokeStyle = ring || '#e5261e'; g.stroke();
    const txt = String(text == null ? '' : text);
    g.font = (txt.length > 1 ? (txt.length > 2 ? 34 : 46) : 72) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = fg || '#13235a'; g.fillText(txt, 64, 70);
    return tex(c, { aniso: 8 });
  };

  /* 하늘 그라데이션 돔 */
  TX.skyGradient = function (stops, o) {
    o = o || {};
    const W = 64, H = 512;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (o.sun) {
      const sx = W * (o.sunX == null ? 0.5 : o.sunX), sy = H * (o.sunY == null ? 0.42 : o.sunY);
      const rg = g.createRadialGradient(sx, sy, 0, sx, sy, H * 0.3);
      rg.addColorStop(0, o.sun); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    const t = tex(c, { aniso: 4 });
    t.wrapS = T.RepeatWrapping;
    return t;
  };

  TX.softBlob = function () {
    const S = 128;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.8, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return tex(c);
  };

  /* 바다 물결 (타일) */
  TX.water = function () {
    const S = 512;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const R = U.mulberry32(8821);
    const gr = g.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, '#2f86d6'); gr.addColorStop(0.5, '#2473c4'); gr.addColorStop(1, '#2d82d2');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    // 잔물결 하이라이트/음영 (타일 이음새 없이)
    for (let i = 0; i < 260; i++) {
      const x = R() * S, y = R() * S, w = 20 + R() * 70, h = 3 + R() * 6;
      const light = R() < 0.62;
      g.strokeStyle = light ? 'rgba(210,240,255,' + (0.10 + R() * 0.25).toFixed(3) + ')' : 'rgba(10,50,110,' + (0.08 + R() * 0.18).toFixed(3) + ')';
      g.lineWidth = 1.5 + R() * 2.2; g.lineCap = 'round';
      for (let tx = -1; tx <= 1; tx++) for (let ty = -1; ty <= 1; ty++) {
        g.beginPath();
        g.moveTo(x + tx * S, y + ty * S);
        g.quadraticCurveTo(x + tx * S + w * 0.5, y + ty * S - h, x + tx * S + w, y + ty * S);
        g.stroke();
      }
    }
    // 반짝이
    for (let i = 0; i < 90; i++) {
      const x = R() * S, y = R() * S, r = 1 + R() * 2.5;
      g.fillStyle = 'rgba(255,255,255,' + (0.2 + R() * 0.5).toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
    return tex(c, { repeat: true, aniso: 8 });
  };

  /* ------------------------------------------------------------
     스포츠 볼 텍스처 (구면 등장방형 투영 1024×512) — 신규 카트 2027-01-01e
       'soccer' : 정이십면체 꼭짓점 12(검정 오각형) + 면 중심 20(흰 육각형) 의 보로노이 무늬
       'basket' : 오렌지 가죽 질감 + 검은 골(서로 직교하는 대원 2개 + 테니스 공 곡선)
     캔버스 맨 윗줄 = 구의 북극(+Y), 왼쪽 = 경도 +180°
  ------------------------------------------------------------ */
  function _unit3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  TX.ballTexture = function (kind) {
    const W = 1024, H = 512;
    const c = U.canvas(W, H), g = c.getContext('2d');
    if (kind === 'basket') {
      /* ---- 바탕: 오렌지 가죽 ---- */
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#c65a12'); gr.addColorStop(0.16, '#e06c18'); gr.addColorStop(0.5, '#f08424');
      gr.addColorStop(0.84, '#e06c18'); gr.addColorStop(1, '#c65a12');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const R = U.mulberry32(4242);
      // 큰 톤 얼룩(가죽 결)
      for (let i = 0; i < 22; i++) {
        const x = R() * W, y = R() * H, r0 = 50 + R() * 130, dark = R() < 0.5;
        const rg = g.createRadialGradient(x, y, 0, x, y, r0);
        rg.addColorStop(0, dark ? 'rgba(110,44,6,0.10)' : 'rgba(255,206,140,0.10)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r0, 0, Math.PI * 2); g.fill();
      }
      // 가죽 돌기(페블) 질감 — 등장방형 가로/세로 비율 보정
      for (let i = 0; i < 30000; i++) {
        const x = R() * W, y = R() * H, rr = 0.7 + R() * 1.2;
        g.fillStyle = R() < 0.55 ? 'rgba(118,48,8,' + (0.05 + R() * 0.11).toFixed(3) + ')' : 'rgba(255,196,120,' + (0.05 + R() * 0.11).toFixed(3) + ')';
        g.beginPath(); g.ellipse(x, y, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill();
      }
      /* ---- 검은 골 ---- */
      function seam(points, lw) {
        // 구 위 좌표 → 등장방형. 경도 ±180° 경계에서 끊어 그리고 좌우로 복사
        const subs = []; let cur = [];
        let prevX = null;
        for (let i = 0; i < points.length; i++) {
          const p = points[i];
          const l = Math.hypot(p[0], p[1], p[2]) || 1;
          const lat = Math.asin(Math.max(-1, Math.min(1, p[2] / l)));
          const lon = Math.atan2(p[1], p[0]);
          const x = (Math.PI - lon) / (Math.PI * 2) * W, y = (Math.PI / 2 - lat) / Math.PI * H;
          if (prevX != null && Math.abs(x - prevX) > W * 0.5) { if (cur.length > 1) subs.push(cur); cur = []; }
          cur.push([x, y]); prevX = x;
        }
        if (cur.length > 1) subs.push(cur);
        g.lineCap = 'round'; g.lineJoin = 'round';
        [-W, 0, W].forEach(function (ox) {
          // 골 가장자리 살짝 밝은 테두리 + 진한 골
          [[lw + 3, 'rgba(255,170,90,0.35)'], [lw, '#1d0e05']].forEach(function (st) {
            g.lineWidth = st[0]; g.strokeStyle = st[1];
            subs.forEach(function (s) {
              g.beginPath();
              for (let i = 0; i < s.length; i++) { const x = s[i][0] + ox, y = s[i][1]; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
              g.stroke();
            });
          });
        });
      }
      function greatCircle(n, nPts) {
        const nn = _unit3(n);
        let u = [nn[1], -nn[0], 0];
        if (Math.hypot(u[0], u[1], u[2]) < 1e-4) u = [1, 0, 0];
        u = _unit3(u);
        const v = [nn[1] * u[2] - nn[2] * u[1], nn[2] * u[0] - nn[0] * u[2], nn[0] * u[1] - nn[1] * u[0]];
        const pts = [];
        for (let i = 0; i <= nPts; i++) {
          const a = i / nPts * Math.PI * 2;
          pts.push([u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)]);
        }
        return pts;
      }
      // 테니스 공/농구공 곡선 (닫힌 곡선, A = 0.44)
      function tennisCurve(A, nPts, rotZ, rotX) {
        const pts = [];
        for (let i = 0; i <= nPts; i++) {
          const T = i / nPts * Math.PI * 4;
          const rr = Math.PI / 2 - (Math.PI / 2 - A) * Math.cos(T);
          const ang = T / 2 + A * Math.sin(2 * T);
          let p = [Math.sin(rr) * Math.cos(ang), Math.sin(rr) * Math.sin(ang), Math.cos(rr)];
          if (rotZ) { const cs = Math.cos(rotZ), sn = Math.sin(rotZ); p = [p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2]]; }
          if (rotX) { const cs = Math.cos(rotX), sn = Math.sin(rotX); p = [p[0], p[1] * cs - p[2] * sn, p[1] * sn + p[2] * cs]; }
          pts.push(p);
        }
        return pts;
      }
      // 두 개의 직교 대원(적도 + 자오선) + 물결 곡선 1개
      seam(greatCircle([0, 0, 1], 160), 9);
      seam(greatCircle([0, 1, 0], 160), 9);
      seam(tennisCurve(0.44, 320, Math.PI / 4, Math.PI / 2), 9);
    } else {
      /* ---- ⚽ 축구공: 보로노이 패널 ---- */
      const ph = (1 + Math.sqrt(5)) / 2, inv = 1 / ph;
      const cells = [];
      // 정이십면체 꼭짓점 12개 → 검정 오각형
      [[0, 1, ph], [0, -1, ph], [0, 1, -ph], [0, -1, -ph], [1, ph, 0], [-1, ph, 0], [1, -ph, 0], [-1, -ph, 0], [ph, 0, 1], [-ph, 0, 1], [ph, 0, -1], [-ph, 0, -1]]
        .forEach(function (v) { const p = _unit3(v); cells.push({ x: p[0], y: p[1], z: p[2], pent: true }); });
      // 정십이면체 꼭짓점 20개(= 정이십면체 면 중심) → 흰 육각형
      [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1],
        [0, inv, ph], [0, inv, -ph], [0, -inv, ph], [0, -inv, -ph], [inv, ph, 0], [inv, -ph, 0], [-inv, ph, 0], [-inv, -ph, 0],
        [ph, 0, inv], [ph, 0, -inv], [-ph, 0, inv], [-ph, 0, -inv]]
        .forEach(function (v) { const p = _unit3(v); cells.push({ x: p[0], y: p[1], z: p[2], pent: false }); });
      const img = g.createImageData(W, H), d = img.data, N = cells.length;
      for (let py = 0; py < H; py++) {
        const lat = Math.PI / 2 - (py + 0.5) / H * Math.PI;
        const cl = Math.cos(lat), sl = Math.sin(lat);
        for (let px = 0; px < W; px++) {
          const lon = Math.PI - (px + 0.5) / W * Math.PI * 2;
          const dx = cl * Math.cos(lon), dy = sl, dz = cl * Math.sin(lon);
          let b1 = -9, b2 = -9, i1 = 0, i2 = 0;
          for (let k = 0; k < N; k++) {
            const cc = cells[k];
            const dot = dx * cc.x + dy * cc.y + dz * cc.z;
            if (dot > b1) { b2 = b1; i2 = i1; b1 = dot; i1 = k; }
            else if (dot > b2) { b2 = dot; i2 = k; }
          }
          const A = cells[i1], B = cells[i2];
          const nx = B.x - A.x, ny = B.y - A.y, nz = B.z - A.z;
          const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          const seam = Math.abs((dx * nx + dy * ny + dz * nz) / nl);   // 골 경계까지 각거리(rad)
          const t = Math.max(0, Math.min(1, (seam - 0.009) / 0.013));  // 0 = 골(검정), 1 = 패널
          let r0, g0, b0;
          if (A.pent) { r0 = 30; g0 = 31; b0 = 38; }
          else {
            const shade = 0.80 + 0.20 * Math.max(0, Math.min(1, (seam - 0.014) / 0.07));
            r0 = 248 * shade; g0 = 249 * shade; b0 = 252 * shade;
          }
          const o = (py * W + px) * 4;
          d[o] = 11 + (r0 - 11) * t; d[o + 1] = 12 + (g0 - 12) * t; d[o + 2] = 15 + (b0 - 15) * t; d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    }
    const t = tex(c, { aniso: 8 });
    t.wrapS = T.RepeatWrapping;
    return t;
  };

  /* 공용 Jua 폰트 로더 */
  TX.loadFonts = function () {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('64px JuaKart', '서킷 파크'),
      document.fonts.load('32px JuaKart', '1위'),
      document.fonts.load('20px JuaKart', '110'),
      document.fonts.load('20px JuaKart', '가나다라마바사'),
    ]).then(function () { return document.fonts.ready; }).catch(function () {});
  };
})();
