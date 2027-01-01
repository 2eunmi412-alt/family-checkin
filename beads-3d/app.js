/* =====================================================================
   💎 리얼 3D 비즈 팔찌 & 키링 공방
   - 로컬 three.global.js + common.js + real-helpers.js 만 사용 (외부 요청 0)
   - 실제 플레이: 꿰기 / 빼기 / 앞뒤 이동 / 되돌리기 / 랜덤 3테마 / 3칸 저장
     / 완성 보기 · 선물 포장 · 사진 저장 / 보관함 뚜껑 / 360° 회전·줌
   ===================================================================== */
(function () {
  'use strict';
  const T = THREE, TAU = Math.PI * 2;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const UP = new T.Vector3(0, 1, 0);
  const rnd = R.rng(20270102);

  /* =====================================================================
     1. 카탈로그 (총 29종)
     ===================================================================== */
  const CATALOG = {};
  const CAT_ORDER = ['pearl', 'crystal', 'stone', 'goldcharm'];
  function reg(o) { CATALOG[o.id] = o; return o; }

  /* --- 진주 4 --- */
  reg({ id: 'pearl-cream', cat: 'pearl', kind: 'pearl', name: '크림 진주', full: '크림 진주', r: 0.186, pearl: 'cream', sw: ['#fff7ea', '#ecd8ba', '#b79774'], dot: '#f0dcbd' });
  reg({ id: 'pearl-pink', cat: 'pearl', kind: 'pearl', name: '핑크 진주', full: '핑크 진주', r: 0.184, pearl: 'pink', sw: ['#fff0f4', '#f2c6cf', '#c28f9c'], dot: '#efc3ce' });
  reg({ id: 'pearl-champagne', cat: 'pearl', kind: 'pearl', name: '샴페인 진주', full: '샴페인 진주', r: 0.184, pearl: 'champagne', sw: ['#fff3df', '#e6cba0', '#b3915f'], dot: '#e2c596' });
  reg({ id: 'pearl-black', cat: 'pearl', kind: 'pearl', name: '블랙 펄', full: '블랙 펄', r: 0.188, pearl: 'black', sw: ['#9a95b4', '#4b475c', '#1d1b25'], dot: '#54506a' });

  /* --- 다각 커팅 크리스탈 8 --- */
  reg({ id: 'cr-clear', cat: 'crystal', kind: 'crystal', g: 'round', name: '클리어', full: '클리어 크리스탈', r: 0.194, att: '#ffffff', tint: '#f2f9ff', dist: 1.8, sw: ['#ffffff', '#d9edff', '#9fb8d8'], dot: '#d8e9fb' });
  reg({ id: 'cr-rose', cat: 'crystal', kind: 'crystal', g: 'bicone', name: '로즈', full: '로즈 크리스탈', r: 0.196, att: '#ff4f9e', tint: '#ffd0e4', dist: 0.28, sw: ['#ffe3f1', '#ff7fbb', '#d63a86'], dot: '#ff8cc0' });
  reg({ id: 'cr-aqua', cat: 'crystal', kind: 'crystal', g: 'round', name: '아쿠아', full: '아쿠아 크리스탈', r: 0.194, att: '#25a8ff', tint: '#c9e8ff', dist: 0.32, sw: ['#e0f5ff', '#58c4ff', '#1f78c8'], dot: '#69c8ff' });
  reg({ id: 'cr-lavender', cat: 'crystal', kind: 'crystal', g: 'bicone', name: '라벤더', full: '라벤더 크리스탈', r: 0.196, att: '#7c5cff', tint: '#ddd0ff', dist: 0.32, sw: ['#efe7ff', '#a78cff', '#6a4bd6'], dot: '#a48bff' });
  reg({ id: 'cr-champagne', cat: 'crystal', kind: 'crystal', g: 'bicone', name: '샴페인', full: '샴페인 크리스탈', r: 0.194, att: '#ff9d3a', tint: '#ffe3be', dist: 0.32, sw: ['#fff0da', '#ffc07a', '#d68432'], dot: '#ffc482' });
  reg({ id: 'cr-mint', cat: 'crystal', kind: 'crystal', g: 'round', name: '민트', full: '민트 크리스탈', r: 0.194, att: '#1fd6a4', tint: '#ccfff0', dist: 0.32, sw: ['#e0fff6', '#5fe7c0', '#1ba888'], dot: '#67e6c2' });
  reg({ id: 'cr-ruby', cat: 'crystal', kind: 'crystal', g: 'round', name: '루비', full: '루비 크리스탈', r: 0.192, att: '#ff1f4f', tint: '#ffc7d2', dist: 0.24, sw: ['#ffe0e6', '#ff4f72', '#b8143a'], dot: '#ff597b' });
  reg({ id: 'cr-sapphire', cat: 'crystal', kind: 'crystal', g: 'bicone', name: '사파이어', full: '사파이어 크리스탈', r: 0.196, att: '#1f4fff', tint: '#c6d6ff', dist: 0.28, sw: ['#e0e9ff', '#4f78ff', '#1a3bc0'], dot: '#5d82ff' });

  /* --- 천연 원석 느낌 6 --- */
  reg({ id: 'stone-rosequartz', cat: 'stone', kind: 'stone', stone: 'rosequartz', name: '로즈쿼츠', full: '로즈쿼츠 원석', r: 0.186, sw: ['#ffe6ec', '#eea9bd', '#c2748e'], dot: '#eba7ba' });
  reg({ id: 'stone-amethyst', cat: 'stone', kind: 'stone', stone: 'amethyst', name: '자수정', full: '자수정 원석', r: 0.186, sw: ['#e6d8ff', '#8a62cc', '#4f2f8c'], dot: '#8a63cc' });
  reg({ id: 'stone-aventurine', cat: 'stone', kind: 'stone', stone: 'aventurine', name: '아벤츄린', full: '아벤츄린 원석', r: 0.186, sw: ['#d6f2e2', '#58a882', '#2c6e54'], dot: '#58a882' });
  reg({ id: 'stone-moonstone', cat: 'stone', kind: 'stone', stone: 'moonstone', name: '문스톤', full: '문스톤 원석', r: 0.186, sw: ['#f6f5ff', '#d4d2e8', '#9ea3c8'], dot: '#dcdaf0' });
  reg({ id: 'stone-tigereye', cat: 'stone', kind: 'stone', stone: 'tigereye', name: '타이거아이', full: '타이거아이 원석', r: 0.186, sw: ['#ffe0a8', '#b5772b', '#4d2c0e'], dot: '#b5772b' });
  reg({ id: 'stone-sodalite', cat: 'stone', kind: 'stone', stone: 'sodalite', name: '소달라이트', full: '소달라이트 원석', r: 0.186, sw: ['#b9ccff', '#3455b4', '#162a6c'], dot: '#3455b4' });

  /* --- 18K 골드 / 로즈골드 스페이서 4 --- */
  reg({ id: 'gold-rondelle', cat: 'goldcharm', kind: 'rondelle', mat: 'gold', name: '골드 론델', full: '18K 골드 론델', r: 0.058, sw: ['#fff3d8', '#f6cf8a', '#b47a2c'], dot: '#f2c774', swatch: 'gold' });
  reg({ id: 'rose-rondelle', cat: 'goldcharm', kind: 'rondelle', mat: 'rose', name: '로즈 론델', full: '18K 로즈골드 론델', r: 0.058, sw: ['#fff0e7', '#f4c6a8', '#b97a5c'], dot: '#f0be9f', swatch: 'rosegold' });
  reg({ id: 'gold-ball', cat: 'goldcharm', kind: 'ball', mat: 'gold', name: '골드 볼', full: '18K 골드 볼', r: 0.074, sw: ['#fff3d8', '#f6cf8a', '#b47a2c'], dot: '#f2c774', swatch: 'gold' });
  reg({ id: 'rose-ball', cat: 'goldcharm', kind: 'ball', mat: 'rose', name: '로즈 볼', full: '18K 로즈골드 볼', r: 0.074, sw: ['#fff0e7', '#f4c6a8', '#b97a5c'], dot: '#f0be9f', swatch: 'rosegold' });

  /* --- 18K 골드 / 로즈골드 참 7 --- */
  reg({ id: 'rose-heart', cat: 'goldcharm', kind: 'charm', charm: 'heart', mat: 'rose', ico: '💗', name: '하트 참', full: '18K 로즈골드 하트 참', r: 0.15, sw: ['#fff0e7', '#f4c6a8', '#b97a5c'], dot: '#f0be9f', swatch: 'charm' });
  reg({ id: 'gold-star', cat: 'goldcharm', kind: 'charm', charm: 'star', mat: 'gold', ico: '⭐', name: '별 참', full: '18K 골드 별 참', r: 0.145, sw: ['#fff3d8', '#f6cf8a', '#b47a2c'], dot: '#f2c774', swatch: 'charm' });
  reg({ id: 'gold-moon', cat: 'goldcharm', kind: 'charm', charm: 'moon', mat: 'gold', ico: '🌙', name: '달 참', full: '18K 골드 달 참', r: 0.145, sw: ['#fff3d8', '#f6cf8a', '#b47a2c'], dot: '#f2c774', swatch: 'charm' });
  reg({ id: 'rose-flower', cat: 'goldcharm', kind: 'charm', charm: 'flower', mat: 'rose', ico: '🌸', name: '꽃 참', full: '18K 로즈골드 꽃 참', r: 0.155, sw: ['#fff0e7', '#f4c6a8', '#b97a5c'], dot: '#f0be9f', swatch: 'charm' });
  reg({ id: 'gold-key', cat: 'goldcharm', kind: 'charm', charm: 'key', mat: 'deep', ico: '🗝️', name: '열쇠 참', full: '18K 골드 열쇠 참', r: 0.145, sw: ['#fff3d8', '#f6cf8a', '#b47a2c'], dot: '#f2c774', swatch: 'charm' });
  reg({ id: 'rose-butterfly', cat: 'goldcharm', kind: 'charm', charm: 'butterfly', mat: 'rose', ico: '🦋', name: '나비 참', full: '18K 로즈골드 나비 참', r: 0.155, sw: ['#fff0e7', '#f4c6a8', '#b97a5c'], dot: '#f0be9f', swatch: 'charm' });
  reg({ id: 'gold-crown', cat: 'goldcharm', kind: 'charm', charm: 'crown', mat: 'gold', ico: '👑', name: '크라운 참', full: '18K 골드 크라운 참', r: 0.145, sw: ['#fff3d8', '#f6cf8a', '#b47a2c'], dot: '#f2c774', swatch: 'charm' });
  const ALL_IDS = Object.keys(CATALOG);

  /* =====================================================================
     2. 기본 작품 & 저장
     ===================================================================== */
  const DEFAULT_BRACELET = [
    'cr-clear', 'gold-rondelle', 'pearl-cream', 'gold-rondelle', 'cr-rose', 'gold-rondelle',
    'pearl-pink', 'gold-rondelle', 'cr-aqua', 'rose-rondelle', 'pearl-cream', 'rose-rondelle',
    'cr-lavender', 'gold-rondelle', 'pearl-champagne', 'gold-rondelle', 'gold-ball', 'rose-rondelle',
    'pearl-pink', 'gold-rondelle', 'cr-clear', 'gold-rondelle', 'pearl-cream', 'gold-rondelle',
    'cr-champagne', 'rose-rondelle', 'pearl-pink', 'gold-rondelle', 'cr-mint', 'rose-heart'
  ];
  const DEFAULT_KEYRING = [
    'cr-rose', 'gold-rondelle', 'pearl-pink', 'gold-rondelle', 'cr-aqua', 'rose-rondelle',
    'pearl-cream', 'rose-rondelle', 'cr-clear', 'gold-rondelle', 'pearl-champagne', 'gold-rondelle', 'gold-star'
  ];
  const SAVE_KEY = 'beads3d.v1';

  function sanitizeSeq(a) {
    if (!Array.isArray(a)) return [];
    return a.filter((id) => typeof id === 'string' && CATALOG[id]).slice(0, 80);
  }
  function defaultState() {
    return {
      v: 1, mode: 'bracelet',
      bracelet: DEFAULT_BRACELET.slice(), keyring: DEFAULT_KEYRING.slice(),
      slots: [null, null, null], mute: false
    };
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || o.v !== 1) return null;
      const st = defaultState();
      st.mode = (o.mode === 'keyring') ? 'keyring' : 'bracelet';
      if (Array.isArray(o.bracelet)) st.bracelet = sanitizeSeq(o.bracelet);
      if (Array.isArray(o.keyring)) st.keyring = sanitizeSeq(o.keyring);
      st.mute = !!o.mute;
      if (Array.isArray(o.slots)) {
        for (let i = 0; i < 3; i++) {
          const s = o.slots[i];
          if (s && typeof s === 'object' && (s.mode === 'bracelet' || s.mode === 'keyring')) {
            st.slots[i] = { mode: s.mode, seq: sanitizeSeq(s.seq) };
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
        v: 1, mode: state.mode, bracelet: state.bracelet, keyring: state.keyring, slots: state.slots, mute: state.mute
      }));
    } catch (e) { /* storage full / private mode: 조용히 무시 */ }
  }
  window.addEventListener('pagehide', saveState);
  window.addEventListener('beforeunload', saveState);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveState(); });

  /* =====================================================================
     3. Three.js 무대 (승인 시안의 리얼 PBR 비주얼 계승)
     ===================================================================== */
  function studioEnv(u, v, amb) {
    const A = amb == null ? 1 : amb;
    const up = 1 - v;
    let r = (0.040 + 0.125 * up * up) * A, g = (0.030 + 0.100 * up * up) * A, b = (0.022 + 0.078 * up * up) * A;
    { const wm = R.envRect(u, v, 0.46, 0.50, 0.50, 0.40, 0.30); r += wm * 0.26 * A; g += wm * 0.22 * A; b += wm * 0.17 * A; }
    const fl = R.smooth(0.58, 0.98, v);
    r = R.lerp(r, 0.075 * A, fl); g = R.lerp(g, 0.042 * A, fl); b = R.lerp(b, 0.022 * A, fl);
    {
      const m = R.envRect(u, v, 0.06, 0.62, 0.16, 0.2, 0.12);
      r += m * 0.52 * A; g += m * 0.40 * A; b += m * 0.30 * A;
    }
    {
      const cx = 0.17, cy = 0.40, hw = 0.095, hh = 0.235;
      let m = R.envRect(u, v, cx, cy, hw, hh, 0.012);
      if (m > 0) {
        const lx = (u - cx) / hw, ly = (v - cy) / hh;
        const gl = Math.abs(((lx * 0.5 + 0.5) * 2) % 1 - 0.5) < 0.05 ? 0 : 1;
        const gv = Math.abs(((ly * 0.5 + 0.5) * 3) % 1 - 0.5) < 0.045 ? 0 : 1;
        m *= (gl * 0.94 + 0.06) * (gv * 0.94 + 0.06);
        const halo = R.envRect(u, v, cx, cy, hw * 1.8, hh * 1.5, 0.08) * 0.55;
        const I = (17.0 * m + halo);
        r += I * 1.00; g += I * 0.915; b += I * 0.80;
      }
    }
    { const m = R.envRect(u, v, 0.795, 0.37, 0.05, 0.155, 0.012); const I = 6.5 * m; r += I * 0.86; g += I * 0.93; b += I * 1.0; }
    { const m = R.envRect(u, v, 0.48, 0.085, 0.17, 0.06, 0.035); const I = 7.5 * m; r += I * 1.0; g += I * 0.965; b += I * 0.90; }
    { const m = R.envRect(u, v, 0.365, 0.255, 0.115, 0.016, 0.012); const I = 14.0 * m; r += I * 1.0; g += I * 0.94; b += I * 0.86; }
    { const m = R.envRect(u, v, 0.66, 0.22, 0.09, 0.014, 0.012); const I = 9.0 * m; r += I * 0.96; g += I * 0.97; b += I * 1.0; }
    { const m = R.envRect(u, v, 0.585, 0.45, 0.028, 0.10, 0.012); const I = 5.5 * m; r += I * 0.9; g += I * 0.95; b += I * 1.0; }
    for (let i = 0; i < 4; i++) {
      const cx = 0.30 + i * 0.125;
      const m = R.envRect(u, v, cx, 0.165, 0.010, 0.020, 0.005);
      r += m * 15.0; g += m * 14.0; b += m * 12.4;
    }
    return [r, g, b];
  }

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
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = T.SRGBColorSpace;

  const scene = new T.Scene();
  const bgTex = R.tex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ecd9c2'); gr.addColorStop(0.55, '#b98f68'); gr.addColorStop(1, '#5e3f28');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.background = bgTex;
  scene.environment = R.hdrEnv(renderer, studioEnv, 768, 384);
  let envContrast = R.hdrEnv(renderer, function (u, v) { return studioEnv(u, v, 0.16); }, 512, 256);

  const camera = new T.PerspectiveCamera(30, cssW / cssH, 0.1, 140);
  camera.position.set(1.95, 5.55, 7.6);

  /* ---------- lights ---------- */
  scene.add(new T.HemisphereLight(0xfff1e2, 0x6e4a30, 0.28));
  R.sun(scene, { color: 0xfff0dc, intensity: 2.1, pos: [-5.6, 8.8, 4.4], target: [0.1, 0, 0.15], size: 5.6, mapSize: 2048, normalBias: 0.014, bias: -0.00022 });
  const fill = new T.DirectionalLight(0xdbe8ff, 0.3); fill.position.set(6.4, 4.2, 3.6); scene.add(fill);
  const rim = new T.DirectionalLight(0xffe0bd, 0.55); rim.position.set(1.0, 4.6, -7.0); scene.add(rim);

  /* ---------- walnut workbench ---------- */
  const wt = R.woodTex({ w: 1024, h: 512, seed: 11, base: [96, 58, 33], dark: [42, 23, 11], light: [152, 100, 58], lines: 225, knots: 2 }, [3.0, 2.1]);
  wt.map.repeat.set(3.0, 2.1); wt.bump.repeat.set(3.0, 2.1); wt.rough.repeat.set(3.0, 2.1);
  const tableMat = new T.MeshPhysicalMaterial({
    map: wt.map, bumpMap: wt.bump, bumpScale: 0.55, roughnessMap: wt.rough, roughness: 1.0,
    metalness: 0.0, clearcoat: 0.36, clearcoatRoughness: 0.24, envMapIntensity: 0.75
  });
  const table = R.add(scene, new T.BoxGeometry(20, 0.6, 15), tableMat, [0, -0.3, -1.5], { cast: false });
  table.receiveShadow = true;

  /* ---------- linen cloth ---------- */
  function weaveCanvas(px, mode) {
    return R.canvas(px, px, (g, w, h) => {
      const img = g.createImageData(w, h), d = img.data;
      const P = 5;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const tx = Math.floor(x / P), ty = Math.floor(y / P);
          const fx = (x % P) / P, fy = (y % P) / P;
          const warpOn = ((tx + ty) & 1) === 0;
          const across = warpOn ? fx : fy;
          const hgt = 0.5 + 0.5 * Math.sin(Math.PI * across);
          const thread = warpOn ? R.hash(tx * 7 + 3, 11, 9) : R.hash(23, ty * 5 + 7, 9);
          const slub = (R.vnoise(warpOn ? x * 0.06 : x * 1.1 + ty * 13, warpOn ? y * 1.1 + tx * 11 : y * 0.06, 4) - 0.5);
          const f = 0.89 + 0.11 * hgt + (thread - 0.5) * 0.05 + slub * 0.045;
          const i = (y * w + x) * 4;
          if (mode === 'bump') {
            const v = R.clamp((0.35 + 0.65 * hgt) * 255, 0, 255);
            d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
          } else {
            d[i] = R.clamp(230 * f, 0, 255); d[i + 1] = R.clamp(217 * f, 0, 255); d[i + 2] = R.clamp(194 * f, 0, 255); d[i + 3] = 255;
          }
        }
      }
      g.putImageData(img, 0, 0);
    });
  }
  const weaveMapC = weaveCanvas(128, 'map'), weaveBumpC = weaveCanvas(128, 'bump');
  const CW = 1024, CH = 700;
  const clothMapC = R.canvas(CW, CH, (g, w, h) => {
    const pat = g.createPattern(weaveMapC, 'repeat');
    g.fillStyle = pat; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,126,94,0.34)'; g.lineWidth = 30; g.strokeRect(15, 15, w - 30, h - 30);
    g.strokeStyle = 'rgba(255,250,240,0.18)'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.setLineDash([8, 6]); g.strokeStyle = 'rgba(104,82,58,0.5)'; g.lineWidth = 2.2;
    g.strokeRect(31, 31, w - 62, h - 62); g.setLineDash([]);
    const rndc = R.rng(77);
    for (let i = 0; i < 6; i++) {
      const x0 = rndc() * w, y0 = rndc() * h, dir = rndc() < 0.5 ? 1 : -1;
      const lg = g.createLinearGradient(x0, y0, x0 + 250 * dir, y0 + 80);
      lg.addColorStop(0, 'rgba(255,250,240,0)'); lg.addColorStop(0.5, 'rgba(255,248,236,0.13)'); lg.addColorStop(1, 'rgba(90,68,44,0)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
    }
  });
  const clothBumpC = R.canvas(CW, CH, (g, w, h) => {
    const pat = g.createPattern(weaveBumpC, 'repeat');
    g.fillStyle = pat; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 30; g.strokeRect(15, 15, w - 30, h - 30);
  });
  const clothMat = new T.MeshStandardMaterial({ map: R.texture(clothMapC, {}), bumpMap: R.texture(clothBumpC, { linear: true }), bumpScale: 0.42, roughness: 0.93, metalness: 0.0, envMapIntensity: 0.3 });
  const clothShape = M3.roundRectShape(6.6, 4.5, 0.28);
  const clothGeo = R.normUV(new T.ShapeGeometry(clothShape, 12));
  clothGeo.rotateX(-Math.PI / 2);
  const cloth = R.add(scene, clothGeo, clothMat, [0.05, 0.03, 0.3], { cast: false });
  cloth.receiveShadow = true;

  /* ---------- materials ---------- */
  const gold = new T.MeshStandardMaterial({ color: new T.Color('#f8d08a'), metalness: 0.96, roughness: 0.13, envMapIntensity: 2.6 });
  const goldDeep = new T.MeshStandardMaterial({ color: new T.Color('#e3b271'), metalness: 0.96, roughness: 0.17, envMapIntensity: 2.5 });
  const roseGold = new T.MeshStandardMaterial({ color: new T.Color('#f2cbb0'), metalness: 0.96, roughness: 0.12, envMapIntensity: 2.6 });
  const goldMats = { gold: gold, rose: roseGold, deep: goldDeep };

  function makePearlMat(o) {
    return new T.MeshPhysicalMaterial({
      color: new T.Color(o.color), roughness: o.rough == null ? 0.065 : o.rough, metalness: 0.0,
      clearcoat: 1.0, clearcoatRoughness: 0.02,
      iridescence: o.irid, iridescenceIOR: 1.4, iridescenceThicknessRange: [230, 540],
      sheen: 0.35, sheenColor: new T.Color(o.sheen), sheenRoughness: 0.2,
      envMapIntensity: o.env || 1.3, specularIntensity: 1.0
    });
  }
  const pearlMats = [
    makePearlMat({ color: '#d3b494', sheen: '#ffe6cf', irid: 0.80, env: 1.25 }),               // cream
    makePearlMat({ color: '#dfbcb9', sheen: '#ffd9e6', irid: 0.92, env: 1.25 }),               // pink
    makePearlMat({ color: '#d2ba97', sheen: '#ffe7c1', irid: 0.82, env: 1.3 }),                // champagne
    makePearlMat({ color: '#383543', sheen: '#b7a2ff', irid: 1.0, env: 1.9, rough: 0.05 })     // black pearl
  ];
  const PEARL_IDX = { cream: 0, pink: 1, champagne: 2, black: 3 };

  const crystalCache = {};
  function crystalMat(attHex, tintHex, dist) {
    const key = attHex + '|' + tintHex + '|' + dist;
    if (crystalCache[key]) return crystalCache[key];
    const m = new T.MeshPhysicalMaterial({
      color: new T.Color(tintHex || '#ffffff'), metalness: 0.0, roughness: 0.0,
      transmission: 0.92, thickness: 0.5, ior: 1.52, specularIntensity: 1.0, specularColor: new T.Color('#ffffff'),
      clearcoat: 1.0, clearcoatRoughness: 0.012, envMapIntensity: 3.8, envMap: envContrast,
      attenuationColor: new T.Color(attHex), attenuationDistance: dist == null ? 0.3 : dist,
      flatShading: true, transparent: false
    });
    crystalCache[key] = m; return m;
  }

  /* ---------- geometries ---------- */
  const sphereHi = new T.SphereGeometry(1, 36, 26);
  const sphereLo = new T.SphereGeometry(1, 14, 10);
  const roundFacetGeo = new T.SphereGeometry(1, 10, 7);
  const biconeGeo = R.flutedLathe([[0.0001, -1], [0.58, -0.52], [0.97, -0.16], [1.0, 0.0], [0.97, 0.16], [0.58, 0.52], [0.0001, 1]], 10, null);
  const rondelleGeo = R.flutedLathe([[0.0001, -0.5], [0.8, -0.3], [1.0, 0.0], [0.8, 0.3], [0.0001, 0.5]], 14, null);
  const loopGeo = new T.TorusGeometry(0.05, 0.016, 10, 26);
  const cordMat = new T.MeshPhysicalMaterial({ color: new T.Color('#f2ebdc'), roughness: 0.32, metalness: 0, transparent: true, opacity: 0.86, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.9 });

  /* ---------- natural stone textures ---------- */
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function stoneTex(kind) {
    const seed = { rosequartz: 31, amethyst: 47, aventurine: 53, moonstone: 61, tigereye: 71, sodalite: 83 }[kind] || 11;
    return R.pixTex(128, 128, (x, y) => {
      const u = x / 128, v = y / 128;
      let c;
      if (kind === 'rosequartz') {
        const n = R.fbm(x * 0.028, y * 0.028, seed, 4);
        const n2 = R.fbm(x * 0.075 + 9, y * 0.075, seed + 3, 3);
        c = mix3([226, 150, 174], [252, 220, 228], R.smooth(0.32, 0.72, n));
        c = mix3(c, [206, 128, 152], R.smooth(0.55, 0.9, n2) * 0.32);
      } else if (kind === 'amethyst') {
        const band = 0.5 + 0.5 * Math.sin((x * 0.055 + y * 0.03) + R.fbm(x * 0.04, y * 0.04, seed, 3) * 7.5);
        c = mix3([70, 40, 132], [132, 86, 206], R.smooth(0.15, 0.8, band));
        c = mix3(c, [206, 174, 250], Math.pow(band, 3) * 0.55);
      } else if (kind === 'aventurine') {
        const n = R.fbm(x * 0.05, y * 0.05, seed, 3);
        c = mix3([34, 92, 70], [86, 166, 122], R.smooth(0.25, 0.8, n));
        const sp = R.hash(x, y, seed + 5);
        if (sp > 0.978) c = mix3(c, [228, 255, 226], 0.85);
      } else if (kind === 'moonstone') {
        const n = R.fbm(x * 0.035, y * 0.035, seed, 4);
        const flash = Math.pow(0.5 + 0.5 * Math.sin((x - y) * 0.035 + n * 4.5), 2.2);
        c = mix3([178, 186, 216], [247, 245, 255], R.smooth(0.25, 0.75, n));
        c = mix3(c, [150, 190, 255], flash * 0.55);
      } else if (kind === 'tigereye') {
        const warp = R.fbm(x * 0.03, y * 0.03, seed, 3) * 9;
        const band = 0.5 + 0.5 * Math.sin(x * 0.085 + warp * 1.7 + y * 0.02);
        const band2 = 0.5 + 0.5 * Math.sin(x * 0.17 + warp * 2.3);
        c = mix3([52, 28, 9], [178, 112, 38], R.smooth(0.1, 0.75, band));
        c = mix3(c, [250, 200, 104], Math.pow(band2, 2.4) * 0.72);
      } else { // sodalite
        const n = R.fbm(x * 0.045, y * 0.045, seed, 3);
        c = mix3([18, 34, 92], [74, 106, 196], R.smooth(0.2, 0.8, n));
        const vein = Math.abs(R.fbm(x * 0.06 + 31, y * 0.05, seed + 9, 2) - 0.5);
        c = mix3(c, [222, 230, 246], (1 - R.smooth(0.0, 0.035, vein)) * 0.78);
      }
      const vv = 235 + R.hash(x, y, seed + 2) * 20;
      return [R.clamp(c[0] * vv / 255, 0, 255), R.clamp(c[1] * vv / 255, 0, 255), R.clamp(c[2] * vv / 255, 0, 255)];
    }, {});
  }
  const stoneMats = {};
  function stoneMat(kind) {
    if (stoneMats[kind]) return stoneMats[kind];
    const o = { map: stoneTex(kind), roughness: 0.17, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.35 };
    if (kind === 'moonstone') { o.iridescence = 0.75; o.iridescenceIOR = 1.35; o.iridescenceThicknessRange = [260, 560]; o.sheen = 0.4; o.sheenColor = new T.Color('#cfe0ff'); }
    if (kind === 'aventurine') { o.roughness = 0.2; o.clearcoatRoughness = 0.08; }
    stoneMats[kind] = new T.MeshPhysicalMaterial(o);
    return stoneMats[kind];
  }

  /* ---------- charm shape builders (XY 평면, +Y 가 위/연결 쪽) ---------- */
  function extrudeShape(shape, depth, bevel, curveSeg) {
    const g = new T.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 3, curveSegments: curveSeg || 14 });
    g.translate(0, 0, -(depth - bevel * 2) / 2); g.computeVertexNormals(); return g;
  }
  function crescentGeo() {
    const Rr = 0.225, r = 0.195, d = 0.078;
    const x = (Rr * Rr - r * r + d * d) / (2 * d), y = Math.sqrt(Math.max(0, Rr * Rr - x * x));
    const a = Math.atan2(y, x), bi = Math.atan2(y, x - d);
    const s = new T.Shape();
    s.moveTo(Math.cos(a) * Rr, Math.sin(a) * Rr);
    s.absarc(0, 0, Rr, a, Math.PI * 2 - a, false);
    s.absarc(d, 0, r, -bi, bi, true);
    s.closePath();
    return extrudeShape(s, 0.075, 0.02, 20);
  }
  function flowerGeo() {
    const s = new T.Shape(); const N = 140, outer = 0.245, inner = 0.15, petals = 5;
    for (let i = 0; i < N; i++) {
      const th = i / N * TAU - Math.PI / 2;
      const rad = inner + (outer - inner) * Math.pow(Math.abs(Math.cos(petals * th / 2)), 0.72);
      const px = Math.cos(th) * rad, py = Math.sin(th) * rad;
      if (i === 0) s.moveTo(px, py); else s.lineTo(px, py);
    }
    s.closePath();
    return extrudeShape(s, 0.07, 0.022, 16);
  }
  function crownGeo() {
    const pts = [[-0.2, -0.115], [0.2, -0.115], [0.2, 0.075], [0.135, 0.015], [0.07, 0.155], [0, 0.055], [-0.07, 0.155], [-0.135, 0.015], [-0.2, 0.075]];
    const s = new T.Shape(); pts.forEach((p, i) => { if (i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]); }); s.closePath();
    return extrudeShape(s, 0.07, 0.02, 4);
  }
  const charmTemplates = {};
  function charmTemplate(type) {
    if (charmTemplates[type]) return charmTemplates[type];
    const g = new T.Group();
    if (type === 'heart') {
      g.add(new T.Mesh(M3.heartGeo(0.33, 0.095, 0.03), gold));
    } else if (type === 'star') {
      g.add(new T.Mesh(M3.starGeo(0.245, 0.108, 0.08, 0.024), gold));
    } else if (type === 'moon') {
      g.add(new T.Mesh(crescentGeo(), gold));
    } else if (type === 'flower') {
      g.add(new T.Mesh(flowerGeo(), gold));
      const ctr = new T.Mesh(sphereHi, roseGold); ctr.scale.setScalar(0.05); ctr.position.set(0, 0, 0.036); g.add(ctr);
    } else if (type === 'key') {
      const bow = new T.Mesh(new T.TorusGeometry(0.072, 0.026, 14, 36), gold); bow.position.set(0, 0.112, 0); g.add(bow);
      g.add(new T.Mesh(M3.rboxGeo(0.052, 0.31, 0.062, 0.02, 0.014), gold)).position.set(0, -0.062, 0);
      g.add(new T.Mesh(M3.rboxGeo(0.092, 0.042, 0.058, 0.014, 0.012), gold)).position.set(0.045, -0.158, 0);
      g.add(new T.Mesh(M3.rboxGeo(0.076, 0.048, 0.058, 0.014, 0.012), gold)).position.set(0.037, -0.222, 0);
    } else if (type === 'butterfly') {
      const body = new T.Mesh(new T.CapsuleGeometry(0.03, 0.13, 6, 12), gold); body.position.set(0, -0.01, 0); g.add(body);
      const wings = [[-0.098, 0.06, 0.118, 0.085, 0.5], [0.098, 0.06, 0.118, 0.085, -0.5], [-0.078, -0.072, 0.088, 0.068, -0.42], [0.078, -0.072, 0.088, 0.068, 0.42]];
      wings.forEach((w) => {
        const m = new T.Mesh(sphereHi, gold); m.scale.set(w[2], w[3], 0.03); m.position.set(w[0], w[1], 0); m.rotation.z = w[4]; g.add(m);
      });
    } else if (type === 'crown') {
      g.add(new T.Mesh(crownGeo(), gold));
      [[-0.19, 0.075], [-0.07, 0.155], [0.07, 0.155], [0.19, 0.075]].forEach((p) => {
        const s = new T.Mesh(sphereHi, roseGold); s.scale.setScalar(0.028); s.position.set(p[0], p[1], 0); g.add(s);
      });
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    charmTemplates[type] = g;
    return g;
  }
  function charmClone(type, matKey) {
    const tmpl = charmTemplate(type);
    const mat = goldMats[matKey] || gold;
    const g = new T.Group();
    tmpl.children.forEach((m) => {
      const c = m.clone(true);
      c.material = (m.material === roseGold && type === 'flower') ? roseGold : mat;
      g.add(c);
    });
    return g;
  }

  /* =====================================================================
     4. 정적 소품: 진주 접시 · 6칸 아크릴 정리함 · 흩뿌린 비즈 · 햇살
     ===================================================================== */
  const staticRnd = R.rng(5151);
  function addStaticBead(item, pos, scale) {
    const grp = makeBeadObj(item, scale || 1);
    grp.position.set(pos[0], pos[1], pos[2]);
    grp.rotation.set(staticRnd() * 3, staticRnd() * 3, staticRnd() * 3);
    scene.add(grp);
    return grp;
  }
  /* ceramic dish */
  const dishProf = [[0.02, 0.0], [0.34, 0.0], [0.47, 0.03], [0.62, 0.14], [0.7, 0.24], [0.722, 0.275], [0.7, 0.285], [0.655, 0.19], [0.53, 0.075], [0.34, 0.045], [0.02, 0.045]];
  const dishMat = new T.MeshPhysicalMaterial({ color: new T.Color('#ece5d8'), roughness: 0.14, metalness: 0, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
  const dish = new T.Mesh(R.flutedLathe(dishProf, 64, null), dishMat);
  dish.position.set(-2.62, 0.03, -1.12); dish.castShadow = true; dish.receiveShadow = true; scene.add(dish);
  {
    const dRnd = R.rng(5151);
    for (let i = 0; i < 30; i++) {
      const ang = dRnd() * TAU, rad = Math.sqrt(dRnd()) * 0.46;
      const r = 0.098 + dRnd() * 0.035;
      const layer = rad < 0.3 ? (i % 3 === 0 ? 2 : 1) : (i % 4 === 0 ? 1 : 0);
      const y = 0.03 + 0.06 + r + layer * 0.112 + (dRnd() - 0.5) * 0.02;
      const m = new T.Mesh(sphereHi, pearlMats[i % 3]); m.scale.setScalar(r);
      m.position.set(-2.62 + Math.cos(ang) * rad, y, -1.12 + Math.sin(ang) * rad);
      m.rotation.set(dRnd() * 3, dRnd() * 3, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    }
    [[0.67, 0.315, 0.1, 1], [-0.15, 0.3, -0.63, 0]].forEach((p) => {
      const m = new T.Mesh(sphereHi, pearlMats[p[3]]); m.scale.setScalar(p[0] > 0.6 ? 0.112 : 0.104);
      m.position.set(-2.62 + p[0], 0.03 + p[1], -1.12 + p[2]); m.rotation.set(1, 2, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    });
  }

  /* acrylic organizer (6 cells) */
  const BOX = new T.Group();
  BOX.position.set(2.0, 0.03, -1.45); BOX.rotation.y = -0.26;
  scene.add(BOX);
  const acrylic = new T.MeshPhysicalMaterial({
    color: new T.Color('#ffffff'), metalness: 0, roughness: 0.028, transmission: 0.97, thickness: 0.1, ior: 1.49,
    specularIntensity: 1.0, clearcoat: 1.0, clearcoatRoughness: 0.015, envMapIntensity: 2.4,
    attenuationColor: new T.Color('#dff2ff'), attenuationDistance: 2.2, transparent: false
  });
  const edgeMat = new T.MeshBasicMaterial({ color: new T.Color('#e9f6ff'), transparent: true, opacity: 0.72 });
  const BW = 2.52, BD = 1.66, BH = 0.44, WT = 0.042;
  function acrBox(w, h, d, pos) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), acrylic); m.position.set(pos[0], pos[1], pos[2]); BOX.add(m); return m; }
  function edgeBar(w, h, d, pos) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), edgeMat); m.position.set(pos[0], pos[1], pos[2]); BOX.add(m); return m; }
  acrBox(BW, 0.055, BD, [0, 0.0275, 0]);
  acrBox(BW, BH, WT, [0, 0.055 + BH / 2, BD / 2 - WT / 2]);
  acrBox(BW, BH, WT, [0, 0.055 + BH / 2, -BD / 2 + WT / 2]);
  acrBox(WT, BH, BD - WT * 2, [BW / 2 - WT / 2, 0.055 + BH / 2, 0]);
  acrBox(WT, BH, BD - WT * 2, [-BW / 2 + WT / 2, 0.055 + BH / 2, 0]);
  const innerW = BW - WT * 2, innerD = BD - WT * 2, cw = innerW / 3, chD = innerD / 2;
  const divT = 0.03, divH = BH - 0.045;
  acrBox(divT, divH, innerD, [-innerW / 2 + cw, 0.055 + divH / 2, 0]);
  acrBox(divT, divH, innerD, [innerW / 2 - cw, 0.055 + divH / 2, 0]);
  acrBox(innerW, divH, divT, [0, 0.055 + divH / 2, 0]);
  const topY = 0.055 + BH;
  edgeBar(BW, 0.016, 0.016, [0, topY, BD / 2 - 0.01]);
  edgeBar(BW, 0.016, 0.016, [0, topY, -BD / 2 + 0.01]);
  edgeBar(0.016, 0.016, BD, [BW / 2 - 0.01, topY, 0]);
  edgeBar(0.016, 0.016, BD, [-BW / 2 + 0.01, topY, 0]);
  [-innerW / 2 + cw, innerW / 2 - cw].forEach((dx) => edgeBar(0.014, 0.014, innerD, [dx, 0.055 + divH, 0]));
  edgeBar(innerW, 0.014, 0.014, [0, 0.055 + divH, 0]);
  /* lid (hinged, animated) */
  const lidPivot = new T.Group();
  lidPivot.position.set(0, topY, -BD / 2);
  lidPivot.rotation.x = -1.93;
  lidPivot.userData.action = 'lid';
  BOX.add(lidPivot);
  const lidPlate = new T.Mesh(new T.BoxGeometry(BW + 0.04, 0.028, BD + 0.04), acrylic);
  lidPlate.position.set(0, 0, BD / 2); lidPivot.add(lidPlate);
  [[0, BD / 2 + 0.015, BW + 0.04, 0], [0, 0.015, BW + 0.04, 0], [-BW / 2 - 0.015, BD / 2, 0.014, 1], [BW / 2 + 0.015, BD / 2, 0.014, 1]].forEach((e) => {
    const m = new T.Mesh(e[3] ? new T.BoxGeometry(0.014, 0.014, BD + 0.04) : new T.BoxGeometry(e[2], 0.014, 0.014), edgeMat);
    m.position.set(e[0], 0.012, e[1]); lidPivot.add(m);
  });
  [-0.62, 0.62].forEach((hx) => {
    const h = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.22, 16), goldDeep);
    h.rotation.z = Math.PI / 2; h.position.set(hx, topY + 0.014, -BD / 2 - 0.014); h.castShadow = true; BOX.add(h);
    const pl = new T.Mesh(new T.BoxGeometry(0.24, 0.012, 0.1), goldDeep);
    pl.position.set(hx, topY - 0.07, -BD / 2 - 0.004); pl.castShadow = true; BOX.add(pl);
  });
  const latch = new T.Mesh(new T.BoxGeometry(0.2, 0.07, 0.025), goldDeep);
  latch.position.set(0, topY - 0.06, BD / 2 + 0.014); latch.castShadow = true; BOX.add(latch);
  const latchKnob = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.06, 14), goldDeep);
  latchKnob.rotation.x = Math.PI / 2; latchKnob.position.set(0, topY - 0.06, BD / 2 + 0.042); BOX.add(latchKnob);
  const LID_OPEN = -1.93, LID_CLOSED = 0.0;
  let lidOpen = true, lidAnim = null;

  /* beads inside the box */
  {
    const stoneMap = R.pixTex(64, 64, (x, y) => {
      const n = R.fbm(x * 0.08, y * 0.08, 21, 3);
      const v = 172 + n * 83;
      return [v, v * 0.98, v * 0.95];
    }, { wrap: true });
    const instMat = new T.MeshPhysicalMaterial({ color: 0xffffff, map: stoneMap, roughness: 0.2, metalness: 0.0, clearcoat: 0.95, clearcoatRoughness: 0.1, envMapIntensity: 1.35 });
    const cellCols = [['#6a3fa6', '#a77ed6'], ['#e097ac', '#f3c3d0'], ['#3d8265', '#7bb99b'], ['#9a5b22', '#cf9550'], ['#25408c', '#5c79c4'], ['#e2d6c0', '#b8ab92']];
    const MAXI = 6 * 120;
    const inst = new T.InstancedMesh(sphereLo, instMat, MAXI);
    inst.castShadow = true; inst.receiveShadow = true; BOX.add(inst);
    const dummy = new T.Object3D(); const colTmp = new T.Color(); let ii = 0;
    const boxRnd = R.rng(4242);
    for (let cz = 0; cz < 2; cz++) {
      for (let cx = 0; cx < 3; cx++) {
        const x0 = -innerW / 2 + cw * cx + cw / 2 + (cx === 1 ? 0 : (cx === 0 ? divT * 0.25 : -divT * 0.25));
        const z0 = -innerD / 2 + chD * cz + chD / 2 + (cz === 0 ? divT * 0.25 : -divT * 0.25);
        const cols = cellCols[(cz * 3 + cx) % 6];
        const colsA = new T.Color(cols[0]), colsB = new T.Color(cols[1]);
        const cellW = cw - 0.045, cellD = chD - 0.045;
        const layers = [
          { n: 6, y: 0.055 + 0.064, rmin: 0.05, rmax: 0.072, keep: 1.0 },
          { n: 6, y: 0.055 + 0.165, rmin: 0.048, rmax: 0.07, keep: 0.9, off: 0.5 },
          { n: 5, y: 0.055 + 0.262, rmin: 0.046, rmax: 0.066, keep: 0.62, off: 0.25 }
        ];
        layers.forEach((ly) => {
          for (let iz = 0; iz < ly.n; iz++) {
            for (let ix = 0; ix < ly.n; ix++) {
              if (ly.keep < 1 && boxRnd() > ly.keep) continue;
              const cellX = cellW / ly.n, cellZ = cellD / ly.n;
              const px = x0 + (ix - (ly.n - 1) / 2) * cellX + (ly.off || 0) * cellX + (boxRnd() - 0.5) * 0.034;
              const pz = z0 + (iz - (ly.n - 1) / 2) * cellZ + (ly.off || 0) * cellZ + (boxRnd() - 0.5) * 0.034;
              if (Math.abs(px - x0) > cellW / 2 - 0.028 || Math.abs(pz - z0) > cellD / 2 - 0.028) continue;
              const rr = ly.rmin + boxRnd() * (ly.rmax - ly.rmin);
              dummy.position.set(px, ly.y + (boxRnd() - 0.5) * 0.022, pz);
              dummy.rotation.set(boxRnd() * 3, boxRnd() * 3, boxRnd() * 3);
              dummy.scale.setScalar(rr); dummy.scale.y *= 0.92 + boxRnd() * 0.14;
              dummy.updateMatrix(); inst.setMatrixAt(ii, dummy.matrix);
              const mixT = boxRnd() < 0.3 ? 0.45 + boxRnd() * 0.5 : boxRnd() * 0.22;
              colTmp.copy(colsA).lerp(colsB, mixT); const vv = 0.84 + boxRnd() * 0.32; colTmp.multiplyScalar(vv);
              inst.setColorAt(ii, colTmp); ii++;
              if (ii >= MAXI) break;
            }
            if (ii >= MAXI) break;
          }
        });
      }
    }
    inst.count = ii; inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }

  /* loose beads & gold flecks (장식) */
  const looseDefs = [
    ['pearl-cream', -2.9, 1.4], ['cr-aqua', -1.74, 2.28], ['pearl-pink', -0.14, 2.32], ['cr-mint', 0.84, 2.34],
    ['rose-ball', 2.06, 2.2], ['pearl-champagne', 2.58, 1.32], ['cr-lavender', -3.02, 0.06]
  ];
  looseDefs.forEach((d) => {
    const it = CATALOG[d[0]];
    addStaticBead(it, [d[1], 0.03 + it.r, d[2]], 1);
  });
  [[-2.18, 1.86], [1.52, 1.98], [-3.04, 0.98], [1.34, 2.12], [-1.2, 2.42]].forEach((p) => {
    const m = new T.Mesh(sphereHi, gold); m.scale.setScalar(0.05);
    m.position.set(p[0], 0.03 + 0.05, p[1]); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  });

  /* soft sunlight wash */
  const washTex = R.tex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.5); g.translate(-w / 2, -h / 2);
    for (let i = 0; i < 3; i++) {
      const x = w * (0.24 + i * 0.23);
      const lg = g.createLinearGradient(x - 60, 0, x + 60, 0);
      lg.addColorStop(0, 'rgba(255,232,196,0)'); lg.addColorStop(0.5, 'rgba(255,236,204,0.42)'); lg.addColorStop(1, 'rgba(255,232,196,0)');
      g.fillStyle = lg; g.fillRect(x - 70, -h, 140, h * 3);
    }
    g.restore();
  });
  const wash = new T.Mesh(new T.PlaneGeometry(8.6, 6.2), new T.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0.26, blending: T.AdditiveBlending, depthWrite: false }));
  wash.rotation.x = -Math.PI / 2; wash.rotation.z = 0.35; wash.position.set(-0.5, 0.044, 0.2); wash.renderOrder = 1;
  scene.add(wash);

  /* dynamic groups */
  const pieceGroup = new T.Group(); scene.add(pieceGroup);
  const fxGroup = new T.Group(); scene.add(fxGroup);

  /* =====================================================================
     5. 작품 배치 계산 (팔찌: 원형 코드 / 키링: 골드 링 + 코드)
     ===================================================================== */
  const R1 = 1.4, GAP_ANG = 0.46, PHI_C = Math.PI / 2 - 0.1, PHI0 = PHI_C + GAP_ANG / 2;
  const C1 = new T.Vector3(-0.86, 0, 0.36);
  const YC = 0.214;
  const CLOTH_TOP = 0.03;
  const KEY_SCALE = 0.78;
  const K_RING = new T.Vector3(-1.32, 0.0, 0.10);
  const kcurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.86, 0.165, 0.10), new T.Vector3(-0.52, 0.165, 0.055), new T.Vector3(-0.12, 0.165, 0.045),
    new T.Vector3(0.32, 0.165, 0.06), new T.Vector3(0.78, 0.165, 0.115), new T.Vector3(1.24, 0.165, 0.21),
    new T.Vector3(1.68, 0.165, 0.32), new T.Vector3(2.04, 0.165, 0.44)
  ], false, 'catmullrom', 0.5);
  const KLEN = kcurve.getLength();
  const B_AVAIL = R1 * (TAU - GAP_ANG);

  function modeAvail(mode) { return mode === 'bracelet' ? B_AVAIL : KLEN; }
  function modeScale(mode) { return mode === 'bracelet' ? 1 : KEY_SCALE; }
  function seqLength(mode, seq) { const s = modeScale(mode); let t = 0; for (let i = 0; i < seq.length; i++) t += 2 * CATALOG[seq[i]].r * s; return t; }

  function computeLayout(mode, seq) {
    const scale = modeScale(mode);
    const avail = modeAvail(mode);
    const items = [];
    let total = 0;
    for (let i = 0; i < seq.length; i++) total += 2 * CATALOG[seq[i]].r * scale;
    const fits = total <= avail + 1e-6;
    const kk = Math.min(1, avail / Math.max(total, 1e-9));
    const startArc = Math.max(0, (avail - total * kk) / 2);
    let cum = 0;
    for (let i = 0; i < seq.length; i++) {
      const item = CATALOG[seq[i]];
      const r = item.r * scale;
      const centerArc = startArc + cum + r * kk;
      let x, z, phi = 0, yaw = 0, ox = 0, oz = 0;
      let tangent;
      if (mode === 'bracelet') {
        phi = PHI0 + centerArc / R1;
        x = C1.x + Math.cos(phi) * R1; z = C1.z + Math.sin(phi) * R1;
        tangent = new T.Vector3(-Math.sin(phi), 0, Math.cos(phi));
        yaw = Math.PI / 2 - phi;
        ox = Math.cos(phi); oz = Math.sin(phi);
      } else {
        const u = R.clamp(centerArc / KLEN, 0, 1);
        const p = kcurve.getPointAt(u); tangent = kcurve.getTangentAt(u).normalize();
        x = p.x; z = p.z;
        yaw = Math.atan2(-tangent.z, tangent.x);
        ox = -tangent.z; oz = tangent.x;
      }
      const cordY = mode === 'bracelet' ? YC : 0.16;
      let y, pos;
      if (item.kind === 'charm') {
        y = CLOTH_TOP;
        pos = new T.Vector3(x + ox * 0.245 * scale, CLOTH_TOP + 0.05 * scale, z + oz * 0.245 * scale);
      } else if (item.kind === 'rondelle' || item.kind === 'ball') {
        y = CLOTH_TOP + r + Math.max(0, cordY - CLOTH_TOP - r) * 0.86;
        pos = new T.Vector3(x, y, z);
      } else {
        y = CLOTH_TOP + r + 0.004;
        pos = new T.Vector3(x, y, z);
      }
      items.push({ id: seq[i], item, x, y, z, phi, tangent, yaw, r, ox, oz, pos, pickPos: pos.clone() });
      cum += 2 * r * kk;
    }
    return { items, fits, total, avail, scale, kk, startArc };
  }

  /* ---------- visuals ---------- */
  function makeBeadObj(item, scale) {
    const g = new T.Group();
    const r = item.r * scale;
    if (item.kind === 'pearl') {
      const m = new T.Mesh(sphereHi, pearlMats[PEARL_IDX[item.pearl] || 0]);
      m.scale.setScalar(r); g.add(m);
    } else if (item.kind === 'crystal') {
      const m = new T.Mesh(item.g === 'bicone' ? biconeGeo : roundFacetGeo, crystalMat(item.att, item.tint, item.dist));
      m.scale.setScalar(r); g.add(m);
    } else if (item.kind === 'stone') {
      const m = new T.Mesh(sphereHi, stoneMat(item.stone));
      m.scale.setScalar(r); g.add(m);
    } else if (item.kind === 'rondelle') {
      const m = new T.Mesh(rondelleGeo, goldMats[item.mat]);
      m.scale.set(r, r * 0.9, r); g.add(m);
    } else if (item.kind === 'ball') {
      const m = new T.Mesh(sphereHi, goldMats[item.mat]);
      m.scale.setScalar(r); g.add(m);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  /* static base geometries for bracelet & keyring */
  const cordTorus = new T.Mesh(new T.TorusGeometry(R1, 0.025, 10, 220), cordMat);
  cordTorus.rotation.x = Math.PI / 2; cordTorus.position.set(C1.x, YC, C1.z); cordTorus.castShadow = true;
  const claspGroup = new T.Group();
  {
    const bPhi = PHI_C + GAP_ANG / 2, aPhi = PHI_C - GAP_ANG / 2;
    const pA = [C1.x + Math.cos(bPhi) * R1, C1.z + Math.sin(bPhi) * R1];
    const pB = [C1.x + Math.cos(aPhi) * R1, C1.z + Math.sin(aPhi) * R1];
    function mkRing(r, tube, mat, x, y, z) { const m = new T.Mesh(new T.TorusGeometry(r, tube, 12, 32), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; claspGroup.add(m); return m; }
    mkRing(0.083, 0.023, roseGold, pA[0] + 0.02, 0.06, pA[1] + 0.04);
    mkRing(0.06, 0.021, roseGold, pB[0] - 0.01, 0.06, pB[1] + 0.045);
    const gcx = C1.x + Math.cos(PHI_C) * (R1 + 0.01), gcz = C1.z + Math.sin(PHI_C) * (R1 + 0.06);
    const clasp = new T.Group(); clasp.position.set(gcx, 0.055, gcz); clasp.rotation.y = -(Math.PI / 2 + PHI_C); claspGroup.add(clasp);
    const cbody = new T.Mesh(new T.TorusGeometry(0.095, 0.026, 12, 30), roseGold);
    cbody.rotation.x = Math.PI / 2; cbody.scale.set(1.35, 1, 1); cbody.position.set(0.02, 0, 0); cbody.castShadow = true; clasp.add(cbody);
    const lever = new T.Mesh(new T.CapsuleGeometry(0.018, 0.095, 6, 10), roseGold);
    lever.rotation.z = Math.PI / 2; lever.position.set(0.03, 0.012, 0.064); lever.castShadow = true; clasp.add(lever);
    const eye = new T.Mesh(new T.TorusGeometry(0.048, 0.017, 10, 24), goldDeep);
    eye.rotation.x = Math.PI / 2; eye.position.set(-0.165, 0, 0); eye.castShadow = true; clasp.add(eye);
  }

  /* keyring static base */
  const keyBase = new T.Group();
  {
    const kring = new T.Mesh(new T.TorusGeometry(0.35, 0.05, 18, 72), gold);
    kring.rotation.x = Math.PI / 2; kring.position.set(K_RING.x, 0.065, K_RING.z); kring.castShadow = true; kring.receiveShadow = true; keyBase.add(kring);
    const kring2 = new T.Mesh(new T.TorusGeometry(0.35, 0.025, 10, 72), goldDeep);
    kring2.rotation.x = Math.PI / 2; kring2.position.set(K_RING.x, 0.102, K_RING.z); kring2.castShadow = true; keyBase.add(kring2);
    const jr = new T.Mesh(new T.TorusGeometry(0.085, 0.026, 12, 28), roseGold);
    jr.rotation.x = Math.PI / 2; jr.position.set(K_RING.x + 0.43, 0.06, K_RING.z + 0.02); jr.castShadow = true; keyBase.add(jr);
    const kclasp = new T.Mesh(new T.TorusGeometry(0.07, 0.024, 12, 26), gold);
    kclasp.rotation.set(Math.PI / 2, 0, 0.5); kclasp.scale.set(1.3, 1, 1); kclasp.position.set(K_RING.x + 0.52, 0.062, K_RING.z + 0.05); kclasp.castShadow = true; keyBase.add(kclasp);
    const strand = new T.Mesh(R.sweep(kcurve, 0.022, { segments: 72, radial: 8 }), cordMat);
    strand.castShadow = true; keyBase.add(strand);
    const pe = kcurve.getPointAt(1);
    const endRing = new T.Mesh(new T.TorusGeometry(0.07, 0.021, 10, 26), gold);
    endRing.rotation.x = Math.PI / 2; endRing.position.set(pe.x + 0.07, 0.05, pe.z + 0.05); endRing.castShadow = true; keyBase.add(endRing);
  }

  /* ---------- wrap (선물 포장) bow ---------- */
  const wrapGroup = new T.Group();
  {
    const satin = new T.MeshPhysicalMaterial({ color: new T.Color('#ff7fb2'), roughness: 0.3, metalness: 0.0, sheen: 1.0, sheenColor: new T.Color('#ffd9e8'), sheenRoughness: 0.28, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 1.15 });
    const satin2 = new T.MeshPhysicalMaterial({ color: new T.Color('#ffa6ca'), roughness: 0.28, metalness: 0.0, sheen: 1.0, sheenColor: new T.Color('#fff0f6'), sheenRoughness: 0.24, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 1.15 });
    const b = new T.Group();
    // 두 개의 리본 고리 (나비 날개 모양)
    const l1 = new T.Mesh(sphereHi, satin); l1.scale.set(0.185, 0.105, 0.055); l1.position.set(-0.155, 0.13, 0.0); l1.rotation.set(0, 0.2, 0.42); l1.castShadow = true; b.add(l1);
    const l2 = new T.Mesh(sphereHi, satin2); l2.scale.set(0.185, 0.105, 0.055); l2.position.set(0.155, 0.13, 0.0); l2.rotation.set(0, -0.2, -0.42); l2.castShadow = true; b.add(l2);
    const k1 = new T.Mesh(sphereHi, satin); k1.scale.set(0.062, 0.07, 0.06); k1.position.set(0, 0.108, 0.015); k1.castShadow = true; b.add(k1);
    // 아래로 흘러내리는 리본 꼬리 두 가닥
    const t1 = new T.Mesh(M3.rboxGeo(0.32, 0.085, 0.032, 0.03, 0.012), satin2); t1.position.set(-0.15, 0.058, 0.005); t1.rotation.set(0, 0.15, 0.52); t1.castShadow = true; b.add(t1);
    const t2 = new T.Mesh(M3.rboxGeo(0.32, 0.085, 0.032, 0.03, 0.012), satin); t2.position.set(0.15, 0.058, 0.005); t2.rotation.set(0, -0.15, -0.52); t2.castShadow = true; b.add(t2);
    // 가운데 금박 띠
    const band = new T.Mesh(new T.TorusGeometry(0.058, 0.014, 10, 24), gold); band.rotation.x = Math.PI / 2; band.position.set(0, 0.118, 0.016); b.add(band);
    wrapGroup.add(b);
    /* little gift tag */
    const tag = new T.Group();
    const paper = new T.MeshPhysicalMaterial({ color: new T.Color('#fff6e8'), roughness: 0.7, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.6 });
    const t = new T.Mesh(M3.rboxGeo(0.3, 0.19, 0.018, 0.05, 0.012), paper); t.position.set(0, 0.039, 0); t.rotation.x = -Math.PI / 2; t.castShadow = true; t.receiveShadow = true; tag.add(t);
    const eyelet = new T.Mesh(new T.TorusGeometry(0.028, 0.011, 8, 20), roseGold); eyelet.position.set(-0.1, 0.052, -0.05); eyelet.rotation.x = Math.PI / 2; tag.add(eyelet);
    const heartDeco = new T.Mesh(M3.heartGeo(0.1, 0.022, 0.008), roseGold); heartDeco.position.set(0.025, 0.052, -0.005); heartDeco.rotation.x = -Math.PI / 2; heartDeco.rotation.z = Math.PI; tag.add(heartDeco);
    tag.position.set(0.46, 0, 0.16); tag.rotation.y = -0.32; wrapGroup.add(tag);
    wrapGroup.visible = false; wrapGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  }
  pieceGroup.add(wrapGroup);

  /* selection ring */
  const selRing = new T.Mesh(new T.RingGeometry(0.82, 1.0, 48), new T.MeshBasicMaterial({ color: 0xffcf6a, transparent: true, opacity: 0.95, side: T.DoubleSide, toneMapped: false, depthWrite: false }));
  selRing.rotation.x = -Math.PI / 2; selRing.visible = false; selRing.renderOrder = 3;
  fxGroup.add(selRing);

  /* =====================================================================
     6. 상태 & 작품 다시 그리기
     ===================================================================== */
  const ui = { cat: 'pearl', selected: null, dockOpen: true, flyBusy: false };
  const present = { on: false, wrap: false };
  const undoStack = [];
  let itemRefs = [];

  function markDirty() { needsRender = true; }

  function rebuildPiece(opts) {
    opts = opts || {};
    renderer.shadowMap.needsUpdate = true;
    for (let i = pieceGroup.children.length - 1; i >= 0; i--) pieceGroup.remove(pieceGroup.children[i]);
    pieceGroup.add(wrapGroup);
    wrapGroup.visible = false;
    itemRefs = [];
    selRing.visible = false;
    const mode = state.mode, seq = state[mode], scale = modeScale(mode);
    const lay = computeLayout(mode, seq);
    if (mode === 'bracelet') { pieceGroup.add(cordTorus); pieceGroup.add(claspGroup); }
    else { pieceGroup.add(keyBase); }
    lay.items.forEach((it, i) => {
      const item = it.item;
      if (item.kind === 'charm') {
        const grp = new T.Group();
        grp.position.set(it.x, 0, it.z);
        grp.rotation.y = it.yaw;
        const loop = new T.Mesh(loopGeo, goldMats[item.mat] || gold);
        loop.scale.setScalar(scale); loop.rotation.x = Math.PI / 2;
        loop.position.set(0, CLOTH_TOP + 0.026 * scale, 0.075 * scale); loop.castShadow = true; grp.add(loop);
        const pend = charmClone(item.charm, item.mat);
        pend.scale.setScalar(scale);
        pend.rotation.x = -Math.PI / 2;
        pend.position.set(0, CLOTH_TOP + 0.048 * scale, 0.245 * scale);
        grp.add(pend);
        grp.userData.pick = { type: 'piece', index: i };
        pieceGroup.add(grp);
        const wp = new T.Vector3(it.ox * 0.245 * scale, 0.0, it.oz * 0.245 * scale).applyAxisAngle(UP, it.yaw).add(grp.position);
        wp.y = CLOTH_TOP + 0.075 * scale;
        itemRefs.push({ obj: grp, pickPos: wp.clone(), center: wp.clone(), name: item.name, r: it.r * 0.9, kind: item.kind, item: item });
      } else {
        const g = makeBeadObj(item, scale);
        g.position.copy(it.pos);
        if (item.kind === 'crystal') {
          if (item.g === 'bicone') { g.quaternion.setFromUnitVectors(UP, it.tangent); g.rotateY(rnd() * TAU); }
          else g.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        } else if (item.kind === 'rondelle') {
          g.quaternion.setFromUnitVectors(UP, it.tangent); g.rotateY(rnd() * TAU);
        } else {
          g.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        }
        g.userData.pick = { type: 'piece', index: i };
        pieceGroup.add(g);
        itemRefs.push({ obj: g, pickPos: it.pos.clone(), center: it.pos.clone(), name: item.name, r: it.r, kind: item.kind, item: item });
      }
    });
    if (present.wrap) {
      wrapGroup.visible = true;
      if (mode === 'bracelet') {
        wrapGroup.position.set(C1.x + Math.cos(PHI_C) * (R1 + 0.17), 0.025, C1.z + Math.sin(PHI_C) * (R1 + 0.17));
        wrapGroup.rotation.set(0, 0.22, 0);
        wrapGroup.scale.setScalar(1.18);
      } else {
        wrapGroup.position.set(K_RING.x + 0.58, 0.02, K_RING.z + 0.2);
        wrapGroup.rotation.set(0, 0.3, 0);
        wrapGroup.scale.setScalar(1.0);
      }
      wrapGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    }
    if (typeof opts.bounceIndex === 'number' && itemRefs[opts.bounceIndex]) {
      const obj = itemRefs[opts.bounceIndex].obj;
      tween(360, (e) => { const s = 1 + 0.32 * Math.sin(Math.PI * e) * (1 - e * 0.5); obj.scale.setScalar(s); }, { ease: (t) => t }).then(() => { obj.scale.setScalar(1); markDirty(); });
    }
    updateSelectionRing();
    invalidateSafe();
    markDirty();
  }

  function updateSelectionRing() {
    const i = ui.selected;
    if (i == null || !itemRefs[i]) { selRing.visible = false; return; }
    const ref = itemRefs[i];
    const rr = ref.kind === 'charm' ? Math.max(0.3, ref.r * 1.55) : Math.max(0.235, ref.r * 1.3);
    selRing.position.set(ref.center.x, 0.05, ref.center.z);
    selRing.scale.set(rr, rr, 1);
    selRing.visible = true;
    markDirty();
  }

  /* =====================================================================
     7. Tween · 애니메이션 · 반짝이
     ===================================================================== */
  const anims = [];
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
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

  /* sparkle burst (shared texture, pooled sprites) */
  const sparkTex = M3.canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 60);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.moveTo(64, 6); g.quadraticCurveTo(70, 58, 122, 64); g.quadraticCurveTo(70, 70, 64, 122);
    g.quadraticCurveTo(58, 70, 6, 64); g.quadraticCurveTo(58, 58, 64, 6); g.fill();
  });
  const sparkSprites = [];
  for (let i = 0; i < 10; i++) {
    const mat = new T.SpriteMaterial({ map: sparkTex, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false });
    const s = new T.Sprite(mat); s.visible = false; s.renderOrder = 6; fxGroup.add(s); sparkSprites.push(s);
  }
  function burstSparkle(center, colorHex, count) {
    const n = count || 7;
    const cols = [colorHex || '#fff2c2', '#ffd1e4', '#d7f1ff', '#ffe6a6'];
    const parts = [];
    for (let i = 0; i < n; i++) {
      const s = sparkSprites[i % sparkSprites.length];
      s.visible = true; s.position.copy(center); s.material.color.set(cols[i % cols.length]); s.material.opacity = 1;
      const ang = (i / n) * TAU + rnd() * 0.6; const sp = 0.45 + rnd() * 0.5;
      parts.push({ s, vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, vy: 0.6 + rnd() * 0.5, size: 0.16 + rnd() * 0.12, spin: (rnd() - 0.5) * 4 });
    }
    tween(560, (e) => {
      parts.forEach((p) => {
        p.s.position.set(center.x + p.vx * e, center.y + p.vy * e * (1 - e * 0.35), center.z + p.vz * e);
        const sc = p.size * (0.45 + 0.9 * Math.sin(Math.min(1, e * 1.35) * Math.PI));
        p.s.scale.set(sc, sc, 1); p.s.material.opacity = Math.max(0, 1 - e * e); p.s.material.rotation = p.spin * e;
      });
    }, { ease: easeOutCubic }).then(() => { parts.forEach((p) => { p.s.visible = false; p.s.material.opacity = 0; }); markDirty(); });
  }

  /* =====================================================================
     8. 사운드 (Web Audio · 외부 파일 0)
     ===================================================================== */
  let actx = null, master = null;
  function ensureAudio() {
    if (state.mute) return;
    try {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC(); master = actx.createGain(); master.gain.value = 0.22; master.connect(actx.destination);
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
    const d = 0.96 + Math.random() * 0.08;
    switch (name) {
      case 'pick': mTone(1320 * d, 0.05, 'sine', 0.22); break;
      case 'pearl':
        mTone(720 * d, 0.11, 'sine', 0.55); mTone(1440 * d, 0.07, 'sine', 0.26, 0.004); mTone(360 * d, 0.07, 'triangle', 0.2);
        break;
      case 'crystal':
        mTone(2150 * d, 0.16, 'sine', 0.34); mTone(3220 * d, 0.12, 'sine', 0.22, 0.006); mTone(4830 * d, 0.09, 'triangle', 0.13, 0.012); mTone(1080 * d, 0.06, 'sine', 0.2);
        break;
      case 'stone':
        mTone(980 * d, 0.1, 'triangle', 0.45); mTone(1510 * d, 0.06, 'sine', 0.22, 0.004);
        break;
      case 'rondelle': case 'ball':
        mTone(1640 * d, 0.1, 'triangle', 0.32); mTone(2730 * d, 0.09, 'sine', 0.2, 0.004); mTone(4090 * d, 0.07, 'sine', 0.12, 0.008);
        break;
      case 'charm':
        mTone(2340 * d, 0.13, 'sine', 0.28); mTone(3520 * d, 0.12, 'sine', 0.2, 0.05); mTone(1180 * d, 0.07, 'triangle', 0.22);
        break;
      case 'remove': mTone(880, 0.13, 'triangle', 0.36, 0, 420); break;
      case 'move': mTone(1280 * d, 0.05, 'sine', 0.3); mTone(1640 * d, 0.04, 'sine', 0.16, 0.03); break;
      case 'undo': mTone(980, 0.09, 'sine', 0.3, 0, 1400); break;
      case 'lid': mTone(170, 0.13, 'sine', 0.6, 0, 90); mTone(1300, 0.04, 'triangle', 0.14); break;
      case 'full': mTone(300, 0.1, 'square', 0.14, 0, 220); mTone(240, 0.12, 'square', 0.12, 0.09, 180); break;
      case 'complete':
        [523, 659, 784, 1047, 1319].forEach((f, i) => mTone(f, 0.28, 'sine', 0.3, i * 0.085)); mTone(1568, 0.4, 'triangle', 0.14, 0.42);
        break;
      case 'wrap': mTone(820, 0.08, 'sine', 0.3); mTone(1230, 0.08, 'sine', 0.26, 0.07); mTone(1650, 0.14, 'sine', 0.24, 0.14); break;
      case 'shot': mTone(1900, 0.05, 'square', 0.12); mTone(2400, 0.06, 'square', 0.1, 0.06); break;
      case 'ui': mTone(900 * d, 0.04, 'sine', 0.22); break;
      default: break;
    }
  }
  function sfxForItem(item) {
    if (item.kind === 'pearl') sfx('pearl');
    else if (item.kind === 'crystal') sfx('crystal');
    else if (item.kind === 'stone') sfx('stone');
    else if (item.kind === 'charm') sfx('charm');
    else sfx('rondelle');
  }

  /* =====================================================================
     9. 카메라 · 안전 영역 · 렌더 루프
     ===================================================================== */
  const cam = { az: 0.24, el: 0.6, zoom: 1 };
  let camDist = null, camDistTarget = null, needsRender = true;
  let safe = { x: 0, y: 0, w: 1, h: 1 }, safeDirty = true;
  const ANC = { bracelet: new T.Vector3(C1.x, 0.21, C1.z), keyring: new T.Vector3(0.22, 0.21, 0.30) };
  const FOOT = {
    bracelet: (() => { const e = 1.9; const x0 = C1.x - e, x1 = C1.x + e, z0 = C1.z - e, z1 = C1.z + e, y0 = 0.03, y1 = 0.48; return [[x0, y0, z0], [x1, y0, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z0], [x1, y1, z0], [x0, y1, z1], [x1, y1, z1]]; })(),
    keyring: (() => { const x0 = -1.8, x1 = 2.24, z0 = -0.38, z1 = 0.98, y0 = 0.03, y1 = 0.44; return [[x0, y0, z0], [x1, y0, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z0], [x1, y1, z0], [x0, y1, z1], [x1, y1, z1]]; })()
  };
  function invalidateSafe() { safeDirty = true; markDirty(); }
  function recomputeSafe() {
    const W = cssW, H = cssH;
    let top = 0, bottom = H;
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
    safe = { x: 0, y: top, w: W, h: h };
    safeDirty = false;
  }

  function getDefaultView(mode) {
    const portrait = cssW / cssH < 0.8;
    const land = cssH <= 500 && cssW > cssH;
    if (mode === 'bracelet') return { az: 0.22, el: portrait ? 0.86 : 0.62, zoom: 1.0 };
    return { az: 0.1, el: portrait ? 0.96 : (land ? 0.74 : 0.74), zoom: 1.0 };
  }

  const _dir = new T.Vector3(), _right = new T.Vector3(), _up = new T.Vector3(), _rel = new T.Vector3();
  function computeFitD(dir) {
    const mode = state.mode;
    const tanV = Math.tan(camera.fov * Math.PI / 360);
    const aspect = cssW / cssH;
    _right.crossVectors(UP, dir).normalize();
    _up.crossVectors(dir, _right).normalize();
    const halfWFrac = Math.max(0.05, (safe.w * 0.95) / cssW);
    const halfHFrac = Math.max(0.05, (safe.h * 0.95) / cssH);
    const F = ANC[mode];
    let d = 3.5;
    const corners = FOOT[mode];
    for (let i = 0; i < corners.length; i++) {
      const c = corners[i];
      _rel.set(c[0] - F.x, c[1] - F.y, c[2] - F.z);
      const u = _rel.dot(_right), v = _rel.dot(_up), zc = _rel.dot(dir);
      d = Math.max(d, zc + Math.abs(u) / (tanV * aspect * halfWFrac), zc + Math.abs(v) / (tanV * halfHFrac));
    }
    // 너무 가까이 붙어 배경(책상·천)이 사라지지 않도록 최소 거리
    if (aspect >= 1) d = Math.max(d, mode === 'keyring' ? 8.6 : 7.8);
    return d;
  }

  function updateCamera(dt) {
    if (safeDirty) recomputeSafe();
    const el = R.clamp(cam.el, 0.22, 1.38);
    const az = cam.az;
    _dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camDistTarget = computeFitD(_dir) / R.clamp(cam.zoom, 0.55, 2.4);
    if (camDist == null) camDist = camDistTarget;
    let moving = false;
    if (Math.abs(camDist - camDistTarget) > 0.002) {
      const k = dt > 0 ? 1 - Math.exp(-dt * 13) : 1;
      camDist += (camDistTarget - camDist) * k;
      if (Math.abs(camDist - camDistTarget) <= 0.002) camDist = camDistTarget;
      moving = true;
    }
    const F = ANC[state.mode];
    camera.position.set(F.x + _dir.x * camDist, F.y + _dir.y * camDist, F.z + _dir.z * camDist);
    camera.up.set(0, 1, 0);
    camera.lookAt(F);
    const sx = safe.x + safe.w / 2, sy = safe.y + safe.h / 2;
    const dx = sx - cssW / 2, dy = sy - cssH / 2;
    camera.setViewOffset(cssW, cssH, -dx, -dy, cssW, cssH);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return moving;
  }

  function renderNow() {
    updateCamera(0);
    renderer.render(scene, camera);
    needsRender = false;
  }

  let lastT = performance.now();
  let framesRendered = 0;
  let readyFlagged = false;
  let animFrameCount = 0, animFrameTime = 0, dprAdjusted = false;
  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastT) / 1000);
    const dt = Math.min(0.25, rawDt);
    lastT = now;
    let active = false;
    if (anims.length || lidAnim) {
      // 저사양 기기에서 애니메이션이 버벅이면 해상도를 한 단계 낮춰 부드럽게
      animFrameCount++; animFrameTime += rawDt;
      if (animFrameCount >= 8) {
        if (!dprAdjusted && DPR > 1.01 && animFrameTime / animFrameCount > 0.055) {
          dprAdjusted = true;
          DPR = Math.max(1, Math.round(DPR * 0.72 * 100) / 100);
          renderer.setPixelRatio(DPR); renderer.setSize(cssW, cssH, false);
        }
        animFrameCount = 0; animFrameTime = 0;
      }
    }
    if (anims.length) { updateAnims(dt); active = true; }
    if (safeDirty) { safeDirty = false; recomputeSafe(); markDirty(); }
    if (lidAnim) {
      lidAnim.t += dt;
      const k = Math.min(1, lidAnim.t / lidAnim.dur);
      const e = easeInOut(k);
      lidPivot.rotation.x = lidAnim.from + (lidAnim.to - lidAnim.from) * e;
      renderer.shadowMap.needsUpdate = true;
      active = true;
      if (k >= 1) { lidPivot.rotation.x = lidAnim.to; lidAnim = null; }
    }
    const moving = updateCamera(dt);
    if (needsRender || active || moving) {
      renderer.render(scene, camera);
      needsRender = false;
      framesRendered++;
      if (!readyFlagged && framesRendered >= 2 && fontsSettled) { readyFlagged = true; window.__READY = true; document.body.classList.add('ready'); }
      if (framesRendered >= 2 && !readyFlagged) tryFlagReady();
    }
    requestAnimationFrame(frame);
  }
  let fontsSettled = false;
  function tryFlagReady() {
    if (readyFlagged) return;
    if (framesRendered >= 2 && fontsSettled) { readyFlagged = true; window.__READY = true; document.body.classList.add('ready'); }
  }

  /* =====================================================================
     10. 상태 변경 동작
     ===================================================================== */
  function seqOf(mode) { return state[mode === undefined ? state.mode : mode]; }
  function pushUndo() {
    undoStack.push({ mode: state.mode, seq: seqOf().slice() });
    if (undoStack.length > 60) undoStack.shift();
    refreshTools();
  }
  function commit() { saveState(); refreshTools(); renderSlots(); refreshPresentBar(); }

  function canAdd(id) {
    const mode = state.mode;
    return seqLength(mode, seqOf()) + 2 * CATALOG[id].r * modeScale(mode) <= modeAvail(mode) + 1e-6;
  }

  function addItemDirect(id, sfxPlay) {
    const mode = state.mode;
    pushUndo();
    state[mode].push(id);
    rebuildPiece({ bounceIndex: state[mode].length - 1 });
    if (sfxPlay !== false) sfxForItem(CATALOG[id]);
    burstSparkle(itemRefs[state[mode].length - 1].center, null, 6);
    commit();
  }
  function addItemFromChip(id, chipEl) {
    if (present.on || ui.flyBusy) return;
    const mode = state.mode;
    const seq = seqOf();
    const layNext = computeLayout(mode, seq.concat([id]));
    if (!layNext.fits) {
      toast('구슬이 가득 찼어요! 하나 빼거나 비워 보세요');
      sfx('full');
      wobblePiece();
      return;
    }
    const item = CATALOG[id];
    const target = layNext.items[layNext.items.length - 1].pickPos.clone();
    let start;
    if (chipEl) {
      const r = chipEl.getBoundingClientRect();
      start = screenToWorldOnPlane(r.left + r.width / 2, r.top + r.height / 2, 0.55);
    } else start = new T.Vector3(C1.x, 1.2, C1.z + 1.2);
    const flyObj = makeFlyVisual(item, modeScale(mode));
    flyObj.position.copy(start);
    fxGroup.add(flyObj);
    ui.flyBusy = true; ui.selected = null; hideActionBar(); selRing.visible = false;
    sfx('pick');
    markDirty();
    pushUndo();
    const ctrl = start.clone().lerp(target, 0.5); ctrl.y = Math.max(start.y, target.y) + 0.9 + start.distanceTo(target) * 0.12;
    const spin = (Math.random() < 0.5 ? 1 : -1) * TAU * (0.9 + Math.random() * 0.5);
    tween(470, (e) => {
      const a = start.clone().lerp(ctrl, e), b = ctrl.clone().lerp(target, e);
      flyObj.position.copy(a.lerp(b, e));
      flyObj.rotation.y = spin * e; flyObj.rotation.x = Math.sin(e * Math.PI) * 0.7;
      const sc = 1 - 0.18 * Math.sin(e * Math.PI);
      flyObj.scale.setScalar(sc);
    }, { ease: easeInOut }).then(() => {
      fxGroup.remove(flyObj);
      ui.flyBusy = false;
      state[mode].push(id);
      rebuildPiece({ bounceIndex: state[mode].length - 1 });
      sfxForItem(item);
      burstSparkle(target, null, 7);
      commit();
    });
  }
  function makeFlyVisual(item, scale) {
    const g = new T.Group();
    if (item.kind === 'charm') {
      const pend = charmClone(item.charm, item.mat); pend.scale.setScalar(scale * 1.05); g.add(pend);
      const loop = new T.Mesh(loopGeo, goldMats[item.mat] || gold); loop.scale.setScalar(scale); loop.position.set(0, 0.16 * scale, 0); g.add(loop);
    } else {
      const b = makeBeadObj(item, scale * 1.06); g.add(b);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
    return g;
  }
  function wobblePiece() {
    const base = pieceGroup.rotation.z;
    tween(300, (e) => { pieceGroup.rotation.z = Math.sin(e * Math.PI * 4) * 0.02 * (1 - e); }, { ease: (t) => t }).then(() => { pieceGroup.rotation.z = base; markDirty(); });
  }
  function screenToWorldOnPlane(cx, cy, planeY) {
    const rect = canvasEl.getBoundingClientRect();
    const nx = ((cx - rect.left) / rect.width) * 2 - 1, ny = -((cy - rect.top) / rect.height) * 2 + 1;
    const rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(nx, ny), camera);
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -planeY);
    const hit = new T.Vector3();
    if (rc.ray.intersectPlane(plane, hit)) return hit;
    return new T.Vector3(C1.x, 1.4, C1.z + 1.2);
  }

  function removeAt(i) {
    if (present.on || ui.flyBusy) return;
    const seq = seqOf();
    if (i < 0 || i >= seq.length) return;
    const ref = itemRefs[i];
    const center = ref ? ref.center.clone() : null;
    pushUndo();
    seq.splice(i, 1);
    ui.selected = null; hideActionBar();
    rebuildPiece();
    sfx('remove');
    if (center) burstSparkle(center, '#ffd1e4', 5);
    commit();
  }
  function moveAt(i, dir) {
    if (present.on || ui.flyBusy) return;
    const seq = seqOf();
    const j = i + dir;
    if (i < 0 || i >= seq.length || j < 0 || j >= seq.length) return;
    pushUndo();
    const tmp = seq[i]; seq[i] = seq[j]; seq[j] = tmp;
    ui.selected = j;
    rebuildPiece();
    sfx('move');
    updateActionBar();
    commit();
  }
  function undo() {
    if (present.on || ui.flyBusy) return;
    if (!undoStack.length) return;
    const snap = undoStack.pop();
    state.mode = snap.mode;
    state[state.mode] = snap.seq.slice();
    ui.selected = null; hideActionBar();
    updateModeUI();
    rebuildPiece();
    sfx('undo');
    commit();
    toast('한 단계 되돌렸어요');
  }
  function clearSeq() {
    if (present.on || ui.flyBusy) return;
    const seq = seqOf();
    if (!seq.length) { toast('이미 줄이 비어 있어요'); return; }
    pushUndo();
    state[state.mode] = [];
    ui.selected = null; hideActionBar();
    rebuildPiece();
    sfx('remove');
    commit();
    toast('줄을 비웠어요 · ↩ 되돌리기로 살릴 수 있어요');
  }
  function selectBead(i) {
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
  function hideActionBar() { $('#actionBar').hidden = true; }
  function updateActionBar() {
    const i = ui.selected;
    if (i == null || !itemRefs[i]) { hideActionBar(); return; }
    const item = itemRefs[i].item;
    const seq = seqOf();
    $('#abName').textContent = (i + 1) + '번째 · ' + (item.full || item.name);
    $('#abPrev').disabled = i <= 0;
    $('#abNext').disabled = i >= seq.length - 1;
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
  function setMode(mode, opts) {
    opts = opts || {};
    if (mode !== 'bracelet' && mode !== 'keyring') return;
    if (state.mode === mode && !opts.force) return;
    state.mode = mode;
    ui.selected = null; hideActionBar();
    updateModeUI();
    if (!opts.keepCamera) {
      const v = getDefaultView(mode);
      cam.az = v.az; cam.el = v.el; cam.zoom = v.zoom;
    }
    rebuildPiece();
    commit();
    if (!opts.quiet) { sfx('ui'); toast(mode === 'bracelet' ? '📿 팔찌 만들기' : '🔑 키링 만들기'); }
  }

  /* ---------- random themes ---------- */
  const THEMES = {
    moon: {
      key: 'moon', e: '🌙', name: '달빛 진주', desc: '진주 + 클리어 크리스탈로 은은하게',
      big: ['cr-clear', 'cr-clear', 'cr-lavender', 'pearl-cream', 'pearl-cream', 'pearl-champagne', 'pearl-pink', 'pearl-black'],
      spacer: ['gold-rondelle', 'gold-rondelle', 'rose-rondelle'], charms: ['gold-moon', 'gold-star'],
      dots: ['#f0dcbd', '#cfe6ff', '#b7a4ff', '#f2c774']
    },
    rose: {
      key: 'rose', e: '🌷', name: '로즈 가든', desc: '로즈쿼츠 + 로즈골드로 사랑스럽게',
      big: ['stone-rosequartz', 'stone-rosequartz', 'pearl-pink', 'pearl-cream', 'pearl-champagne', 'cr-rose', 'cr-rose', 'cr-ruby'],
      spacer: ['rose-rondelle', 'rose-rondelle', 'gold-rondelle'], charms: ['rose-heart', 'rose-flower', 'rose-butterfly'],
      dots: ['#eba7ba', '#ff8cc0', '#f0be9f', '#fff0dc']
    },
    aqua: {
      key: 'aqua', e: '💙', name: '아쿠아 스타', desc: '아쿠아·사파이어로 반짝이게',
      big: ['cr-aqua', 'cr-aqua', 'cr-sapphire', 'cr-mint', 'cr-clear', 'cr-lavender', 'stone-moonstone', 'stone-sodalite'],
      spacer: ['gold-rondelle', 'rose-rondelle'], charms: ['gold-star', 'gold-crown', 'gold-key', 'gold-moon'],
      dots: ['#69c8ff', '#5d82ff', '#67e6c2', '#f2c774']
    }
  };
  function pickOne(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function makeRandomSeq(mode, key) {
    const th = THEMES[key];
    const scale = modeScale(mode);
    const avail = modeAvail(mode) * 0.965;
    const target = avail * (0.86 + Math.random() * 0.08);
    const seq = [];
    let sum = 0, lastSpacer = true, bigCount = 0;
    const wantCharm = Math.random() < 0.88;
    const charmAt = 4 + Math.floor(Math.random() * 5);
    let charmDone = !wantCharm;
    let guard = 0;
    while (guard++ < 80) {
      const prevSpacer = lastSpacer;
      let preferSpacer = !prevSpacer && seq.length > 0 && Math.random() < 0.66;
      let id = null;
      if (preferSpacer) {
        const sid = pickOne(th.spacer);
        if (sum + 2 * CATALOG[sid].r * scale <= target) id = sid;
      }
      if (!id) {
        bigCount++;
        if (!charmDone && bigCount >= charmAt) { id = pickOne(th.charms); charmDone = true; }
        else id = pickOne(th.big);
        const d = 2 * CATALOG[id].r * scale;
        if (sum + d > avail) {
          // try a smaller big bead to use remaining space
          const alt = th.big.filter((x) => sum + 2 * CATALOG[x].r * scale <= avail).sort((a, b) => CATALOG[b].r - CATALOG[a].r)[0];
          if (alt && sum + 2 * CATALOG[alt].r * scale <= avail) { id = alt; } else break;
        }
      }
      const d = 2 * CATALOG[id].r * scale;
      if (sum + d > avail) break;
      seq.push(id); sum += d; lastSpacer = (CATALOG[id].kind === 'rondelle');
      if (sum >= target) break;
    }
    while (seq.length && CATALOG[seq[seq.length - 1]].kind === 'rondelle') seq.pop();
    if (!seq.length) seq.push(th.big[0]);
    return seq;
  }
  function applyRandom(key) {
    if (present.on || ui.flyBusy) return;
    const th = THEMES[key];
    if (!th) return;
    pushUndo();
    state[state.mode] = makeRandomSeq(state.mode, key);
    ui.selected = null; hideActionBar();
    rebuildPiece();
    sfx('complete');
    commit();
    closeRandomPop();
    toast(th.e + ' ' + th.name + ' 조합 완성!');
  }

  /* ---------- slots (3칸 작품 저장) ---------- */
  function slotLabel(s) { return s.mode === 'keyring' ? '🔑 키링' : '📿 팔찌'; }
  function renderSlots() {
    const grid = $('#slotGrid');
    if (!grid || $('#slotsModal').hidden) { /* build lazily when open */ }
    if (!grid) return;
    let html = '';
    for (let i = 0; i < 3; i++) {
      const s = state.slots[i];
      let preview = '<span class="sempty">비어 있어요</span>';
      if (s && s.seq.length) {
        preview = '';
        const maxDots = 18;
        s.seq.slice(0, maxDots).forEach((id) => {
          const it = CATALOG[id];
          if (!it) return;
          if (it.kind === 'charm') preview += `<span class="sdot" style="background:#fff3e0">${it.ico || '✨'}</span>`;
          else preview += `<span class="sdot" style="background:radial-gradient(circle at 34% 30%, ${it.sw[0]}, ${it.sw[1]} 55%, ${it.sw[2]})"></span>`;
        });
        if (s.seq.length > maxDots) preview += `<span class="smore">+${s.seq.length - maxDots}</span>`;
      }
      html += `<div class="slot-card${false ? ' on' : ''}" data-slot="${i + 1}">
        <div class="slot-head"><b>${i + 1}번 작품</b><span class="slot-mode">${s ? slotLabel(s) + ' · ' + s.seq.length + '개' : '비어 있음'}</span></div>
        <div class="slot-preview">${preview}</div>
        <div class="slot-btns">
          <button class="btn violet" data-testid="slot-save-${i + 1}" data-slot-act="save" data-slot="${i}">💾 저장</button>
          <button class="btn" data-testid="slot-load-${i + 1}" data-slot-act="load" data-slot="${i}" ${s ? '' : 'disabled'}>📂 불러오기</button>
        </div>
      </div>`;
    }
    grid.innerHTML = html;
  }
  function openSlots() {
    renderSlots();
    $('#slotsModal').hidden = false;
    sfx('ui');
  }
  function closeSlots() { $('#slotsModal').hidden = true; }
  function slotAction(act, idx) {
    if (present.on) return;
    if (act === 'save') {
      state.slots[idx] = { mode: state.mode, seq: seqOf().slice() };
      saveState(); renderSlots();
      toast(`${idx + 1}번 작품에 저장했어요! ${state.mode === 'keyring' ? '🔑' : '📿'} ${seqOf().length}개`);
      sfx('complete');
    } else if (act === 'load') {
      const s = state.slots[idx];
      if (!s || !s.seq.length) { toast(`${idx + 1}번 작품은 비어 있어요`); return; }
      pushUndoForMode(state.mode, seqOf());
      state.mode = s.mode; state[s.mode] = s.seq.slice();
      ui.selected = null; hideActionBar();
      updateModeUI();
      const v = getDefaultView(state.mode); cam.az = v.az; cam.el = v.el; cam.zoom = v.zoom;
      rebuildPiece();
      sfx('complete');
      commit();
      closeSlots();
      toast(`${idx + 1}번 작품을 불러왔어요!`);
    }
  }
  function pushUndoForMode(mode, seq) {
    undoStack.push({ mode: mode, seq: seq.slice() });
    if (undoStack.length > 60) undoStack.shift();
    refreshTools();
  }

  /* ---------- present / 완성 보기 · 선물 포장 · 사진 저장 ---------- */
  function enterPresent() {
    if (present.on || ui.flyBusy) return;
    present.on = true; present.wrap = false;
    ui.selected = null; hideActionBar(); selRing.visible = false;
    document.body.classList.add('present');
    $('#presentBar').hidden = false;
    closeRandomPop();
    rebuildPiece();
    invalidateSafe();
    refreshPresentBar();
    const v = getDefaultView(state.mode);
    tween(520, (e) => {
      cam.az = cam.az + (v.az - cam.az) * 0.98 * e + 0.0;
      cam.el = cam.el + ((state.mode === 'bracelet' ? 0.58 : 0.78) - cam.el) * e;
      cam.zoom = cam.zoom + (1.16 - cam.zoom) * e;
    }, { ease: easeInOut }).then(() => { markDirty(); });
    sfx('complete');
    const seq = seqOf();
    if (seq.length) {
      const mid = itemRefs[Math.floor(seq.length / 2)];
      if (mid) setTimeout(() => burstSparkle(mid.center, '#ffe9a8', 9), 120);
    }
    toast('✨ 완성! 마음에 들면 선물 포장이나 사진 저장을 눌러 보세요');
  }
  function exitPresent() {
    if (!present.on) return;
    present.on = false; present.wrap = false;
    document.body.classList.remove('present');
    $('#presentBar').hidden = true;
    rebuildPiece();
    invalidateSafe();
    const v = getDefaultView(state.mode);
    tween(420, (e) => {
      cam.az += (v.az - cam.az) * e * 0.98; cam.el += (v.el - cam.el) * e; cam.zoom += (v.zoom - cam.zoom) * e;
    }, { ease: easeInOut }).then(() => { cam.az = v.az; cam.el = v.el; cam.zoom = v.zoom; markDirty(); });
    sfx('ui');
  }
  function refreshPresentBar() {
    const b = $('#btnWrap');
    if (!b) return;
    b.classList.toggle('violet', present.wrap);
    b.classList.toggle('accent', !present.wrap);
    b.querySelector('.p-lbl-long').textContent = present.wrap ? '포장 풀기' : '선물 포장';
    b.querySelector('.p-lbl-short').textContent = present.wrap ? '풀기' : '포장';
  }
  function toggleWrap() {
    if (!present.on) return;
    present.wrap = !present.wrap;
    rebuildPiece();
    refreshPresentBar();
    sfx('wrap');
    if (present.wrap) {
      const ref = itemRefs[Math.floor(itemRefs.length / 2)];
      if (ref) burstSparkle(ref.center, '#ffd1e4', 8);
      toast('🎁 리본과 선물 태그를 달았어요');
    } else toast('포장을 풀었어요');
  }
  function roundRectPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function capturePhoto() {
    // WebGL 백버퍼를 gl.readPixels 로 직접 읽어(컴포지터 타이밍과 무관하게) 사진을 만든다.
    // 컨텍스트가 잠깐 끊긴 순간이면 다음 프레임에 다시 시도한다.
    let tries = 0;
    const t0 = performance.now();
    const attempt = () => {
      let img = null;
      try {
        renderNow();
        const gl = renderer.getContext();
        const w = renderer.domElement.width, h = renderer.domElement.height;
        const buf = new Uint8Array(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        let sample = 0;
        for (let i = 0; i < buf.length; i += 4008) sample += buf[i] + buf[i + 1] + buf[i + 2];
        if (sample > 0) {
          img = new ImageData(new Uint8ClampedArray(w * h * 4), w, h);
          const dst = img.data, row = w * 4;
          for (let y = 0; y < h; y++) dst.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
          for (let i = 3; i < dst.length; i += 4) dst[i] = 255;
        }
      } catch (e) { img = null; }
      if (!img && performance.now() - t0 < 8000) { tries++; setTimeout(attempt, 90); return; }
      window.__LASTPHOTO = { tries: tries, gotImg: !!img };
      composePhoto(img);
    };
    attempt();
  }
  function composePhoto(glImage) {
    const src = renderer.domElement;
    const pw = glImage ? glImage.width : src.width, ph = glImage ? glImage.height : src.height, k = pw / cssW;
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const g = c.getContext('2d');
    if (glImage) g.putImageData(glImage, 0, 0); else g.drawImage(src, 0, 0, pw, ph);
    // soft frame
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 7 * k;
    roundRectPath(g, 12 * k, 12 * k, pw - 24 * k, ph - 24 * k, 24 * k); g.stroke();
    if (present.wrap) {
      g.strokeStyle = 'rgba(255,143,184,0.9)'; g.lineWidth = 4 * k;
      roundRectPath(g, 21 * k, 21 * k, pw - 42 * k, ph - 42 * k, 18 * k); g.stroke();
    }
    // title chip
    const fs1 = Math.max(14, Math.round(19 * k));
    g.font = `400 ${fs1}px "JuaK", "PretendardK", sans-serif`;
    const title = '리얼 3D 비즈 팔찌 & 키링 공방';
    const tw = g.measureText(title).width;
    const padX = 14 * k, chipH = fs1 * 1.9, chipY = 26 * k, chipX = 26 * k;
    g.fillStyle = 'rgba(255,252,246,0.94)'; g.shadowColor = 'rgba(140,90,75,0.25)'; g.shadowBlur = 12 * k; g.shadowOffsetY = 3 * k;
    roundRectPath(g, chipX, chipY, tw + padX * 2 + fs1 * 1.5, chipH, chipH / 2); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = '#c3a6ff'; g.beginPath(); g.arc(chipX + padX + fs1 * 0.45, chipY + chipH / 2, fs1 * 0.42, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(chipX + padX + fs1 * 0.36, chipY + chipH / 2 - fs1 * 0.1, fs1 * 0.13, 0, TAU); g.fill();
    g.fillStyle = '#5b4138'; g.textBaseline = 'middle'; g.fillText(title, chipX + padX + fs1 * 0.95, chipY + chipH / 2 + fs1 * 0.05);
    // bottom badges
    const fs2 = Math.max(11, Math.round(13.5 * k));
    g.font = `800 ${fs2}px "PretendardK", sans-serif`;
    const badge = (present.wrap ? '🎁 선물 포장 완료' : '') + (present.wrap ? '   ' : '') + (state.mode === 'keyring' ? '🔑 키링' : '📿 팔찌') + ' · 비즈 ' + seqOf().length + '개';
    const bw = g.measureText(badge).width + 26 * k, bh = fs2 * 2.1, bx = pw - 26 * k - bw, by = ph - 26 * k - bh;
    g.fillStyle = present.wrap ? 'rgba(255,179,209,0.96)' : 'rgba(255,252,246,0.94)';
    g.shadowColor = 'rgba(140,90,75,0.25)'; g.shadowBlur = 10 * k; g.shadowOffsetY = 2 * k;
    roundRectPath(g, bx, by, bw, bh, bh / 2); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = present.wrap ? '#fff' : '#6a4d6a'; g.textBaseline = 'middle';
    g.fillText(badge, bx + 13 * k, by + bh / 2 + fs2 * 0.06);
    g.restore();
    const name = 'beads-3d-' + (state.mode === 'bracelet' ? 'bracelet' : 'keyring') + (present.wrap ? '-gift' : '') + '.png';
    c.toBlob((blob) => {
      if (!blob) { toast('사진 저장에 실패했어요'); return; }
      if (!glImage && window.__LASTPHOTO && !window.__LASTPHOTO.gotImg) { toast('화면이 잠시 멈췄어요. 다시 한 번 눌러 주세요'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) { } }, 2500);
      sfx('shot');
      toast('📷 사진을 저장했어요! (' + name + ')');
    }, 'image/png');
  }

  /* ---------- organizer lid ---------- */
  function toggleLid() {
    lidOpen = !lidOpen;
    const to = lidOpen ? LID_OPEN : LID_CLOSED;
    lidAnim = { from: lidPivot.rotation.x, to: to, t: 0, dur: 0.42 };
    $('#btnLid').classList.toggle('off', !lidOpen);
    $('#btnLid').setAttribute('aria-pressed', lidOpen ? 'true' : 'false');
    sfx('lid');
    markDirty();
  }

  /* =====================================================================
     11. 포인터: 360° 회전 · 줌 · 탭 판정
     ===================================================================== */
  const pointers = new Map();
  let dragInfo = null, pinchInfo = null;
  const raycaster = new T.Raycaster();
  function pointerPos(e) { return { x: e.clientX, y: e.clientY }; }

  canvasEl.addEventListener('pointerdown', (e) => {
    ensureAudio();
    try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { }
    pointers.set(e.pointerId, pointerPos(e));
    if (pointers.size === 1) {
      dragInfo = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0, t: performance.now() };
      pinchInfo = null;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      pinchInfo = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: cam.zoom };
      dragInfo = null;
    }
  });
  canvasEl.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, pointerPos(e));
    if (pointers.size === 2 && pinchInfo) {
      const pts = Array.from(pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (d > 10) { cam.zoom = R.clamp(pinchInfo.zoom * (d / pinchInfo.d), 0.55, 2.4); markDirty(); }
      return;
    }
    if (dragInfo && dragInfo.id === e.pointerId) {
      const dx = e.clientX - dragInfo.lx, dy = e.clientY - dragInfo.ly;
      dragInfo.moved += Math.abs(dx) + Math.abs(dy);
      dragInfo.lx = e.clientX; dragInfo.ly = e.clientY;
      if (dragInfo.moved > 6) {
        cam.az -= dx * 0.0065;
        cam.el = R.clamp(cam.el + dy * 0.0052, 0.24, 1.36);
        markDirty();
      }
    }
  });
  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    try { canvasEl.releasePointerCapture(e.pointerId); } catch (err) { }
    if (dragInfo && dragInfo.id === e.pointerId) {
      const wasTap = dragInfo.moved <= 7 && (performance.now() - dragInfo.t) < 600;
      const x = e.clientX, y = e.clientY;
      dragInfo = null; pinchInfo = null;
      if (wasTap) handleTap(x, y);
    }
    if (pointers.size < 2) pinchInfo = null;
    if (pointers.size === 1) {
      const [id, p] = Array.from(pointers.entries())[0];
      dragInfo = { id: id, sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: 99, t: 0 };
    }
  }
  canvasEl.addEventListener('pointerup', endPointer);
  canvasEl.addEventListener('pointercancel', endPointer);
  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom = R.clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), 0.55, 2.4);
    markDirty();
  }, { passive: false });

  function pickAt(cx, cy) {
    const rect = canvasEl.getBoundingClientRect();
    const nx = ((cx - rect.left) / rect.width) * 2 - 1, ny = -((cy - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new T.Vector2(nx, ny), camera);
    const hits = raycaster.intersectObjects([pieceGroup, lidPivot], true);
    for (let i = 0; i < hits.length; i++) {
      let o = hits[i].object;
      while (o) {
        if (o.userData) {
          if (o.userData.pick && o.userData.pick.type === 'piece') return { type: 'piece', index: o.userData.pick.index };
          if (o.userData.action === 'lid') return { type: 'lid' };
        }
        o = o.parent;
      }
    }
    // generous fallback: nearest bead on screen
    let best = null, bd = 30;
    for (let i = 0; i < itemRefs.length; i++) {
      const p = projectToScreen(itemRefs[i].center);
      const d = Math.hypot(p.x - cx, p.y - cy);
      const lim = Math.max(26, Math.min(44, projectRadiusPx(itemRefs[i].center, itemRefs[i].r) * 1.25));
      if (d < lim && d < bd) { bd = d; best = i; }
    }
    if (best != null) return { type: 'piece', index: best };
    return null;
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
    if (hit && hit.type === 'lid') { toggleLid(); return; }
    if (hit && hit.type === 'piece') { selectBead(hit.index); return; }
    if (ui.selected != null) deselect();
  }

  /* =====================================================================
     12. UI 구성 · 갱신
     ===================================================================== */
  function swatchClass(item) {
    if (item.swatch) return item.swatch;
    return item.cat === 'pearl' ? 'pearl' : item.cat === 'crystal' ? 'crystal' : 'stone';
  }
  function buildPalette() {
    const pal = $('#palette');
    pal.innerHTML = '';
    CAT_ORDER.forEach((cat) => {
      ALL_IDS.filter((id) => CATALOG[id].cat === cat).forEach((id) => {
        const it = CATALOG[id];
        const b = document.createElement('button');
        b.className = 'chip'; b.dataset.id = id; b.dataset.cat = cat; b.dataset.testid = 'chip-' + id;
        b.setAttribute('aria-label', (it.full || it.name) + ' 꿰기');
        const cls = swatchClass(it);
        let swInner = '';
        if (it.kind === 'charm') swInner = `<span>${it.ico || '✨'}</span>`;
        b.innerHTML = `<span class="swatch ${cls}" style="--a:${it.sw[0]};--b:${it.sw[1]};--c:${it.sw[2]}">${swInner}</span><span class="chip-name">${it.name}</span>`;
        b.hidden = cat !== ui.cat;
        b.addEventListener('click', (ev) => { addItemFromChip(id, b); });
        pal.appendChild(b);
      });
    });
  }
  function selectCat(cat) {
    if (!CAT_ORDER.includes(cat)) return;
    ui.cat = cat;
    $$('.cat-tab').forEach((t) => t.classList.toggle('on', t.dataset.cat === cat));
    $$('#palette .chip').forEach((c) => { c.hidden = c.dataset.cat !== cat; });
    const first = $('#palette .chip[data-cat="' + cat + '"]');
    if (first) $('#palette').scrollLeft = 0;
    sfx('ui');
  }
  function updateModeUI() {
    $$('.mode-btn').forEach((b) => {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function refreshTools() {
    const b = $('#btnUndo');
    if (b) b.disabled = undoStack.length === 0;
  }
  function toast(msg, ms) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), ms || 2100);
  }
  function buildThemes() {
    const grid = $('#themeGrid');
    grid.innerHTML = '';
    Object.values(THEMES).forEach((th) => {
      const b = document.createElement('button');
      b.className = 'theme-btn'; b.dataset.theme = th.key; b.dataset.testid = 'theme-' + th.key;
      b.innerHTML = `<b>${th.e} ${th.name}</b><span>${th.desc}</span><div class="theme-dots">${th.dots.map((c) => `<i style="background:${c}"></i>`).join('')}</div>`;
      b.addEventListener('click', () => applyRandom(th.key));
      grid.appendChild(b);
    });
  }
  function openRandomPop() { $('#randomPop').hidden = false; sfx('ui'); }
  function closeRandomPop() { $('#randomPop').hidden = true; }

  function setDock(open, quiet) {
    ui.dockOpen = open;
    $('#dock').hidden = !open;
    $('#dockMini').hidden = open;
    $('#btnDock').setAttribute('aria-expanded', open ? 'true' : 'false');
    invalidateSafe();
    positionActionBar();
    if (!quiet) sfx('ui');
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

  /* ---------- events ---------- */
  function bindUI() {
    document.addEventListener('pointerdown', ensureAudio, { capture: true, passive: true });
    $$('.mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $$('.cat-tab').forEach((t) => t.addEventListener('click', () => selectCat(t.dataset.cat)));
    $('#btnDock').addEventListener('click', () => setDock(false));
    $('#btnDockOpen').addEventListener('click', () => setDock(true));
    $('#btnUndo').addEventListener('click', undo);
    $('#btnClear').addEventListener('click', clearSeq);
    $('#btnRandom').addEventListener('click', () => { if ($('#randomPop').hidden) openRandomPop(); else closeRandomPop(); });
    $('#randomClose').addEventListener('click', closeRandomPop);
    $('#abPrev').addEventListener('click', () => { if (ui.selected != null) moveAt(ui.selected, -1); });
    $('#abNext').addEventListener('click', () => { if (ui.selected != null) moveAt(ui.selected, 1); });
    $('#abRemove').addEventListener('click', () => { if (ui.selected != null) removeAt(ui.selected); });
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
    $('#btnWrap').addEventListener('click', toggleWrap);
    $('#btnPhoto').addEventListener('click', capturePhoto);
    $('#btnBack').addEventListener('click', exitPresent);
    $('#btnLid').addEventListener('click', toggleLid);
    $('#btnSound').addEventListener('click', toggleSound);
    $('#btnFull').addEventListener('click', toggleFullscreen);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeSlots(); closeRandomPop(); if (present.on) exitPresent(); else deselect(); }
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
  // WebGL 컨텍스트가 잃었다 돌아오면(일부 저사양 기기) 환경맵을 다시 만들어 복구
  function recoverGL() {
    window.__RECOVER_LOG = window.__RECOVER_LOG || [];
    try {
      // 잃어버린 캔버스 텍스처들을 GPU에 다시 올리고 환경맵을 새로 만든다
      const reupload = (m) => {
        if (!m) return;
        ['map', 'bumpMap', 'roughnessMap', 'normalMap', 'alphaMap', 'emissiveMap'].forEach((k) => { if (m[k] && m[k].isTexture) m[k].needsUpdate = true; });
        m.needsUpdate = true;
      };
      scene.traverse((o) => {
        if (!o.isMesh) return;
        if (Array.isArray(o.material)) o.material.forEach(reupload); else reupload(o.material);
      });
      if (scene.background && scene.background.isTexture) scene.background.needsUpdate = true;
      scene.environment = R.hdrEnv(renderer, studioEnv, 768, 384);
      envContrast = R.hdrEnv(renderer, function (u, v) { return studioEnv(u, v, 0.16); }, 512, 256);
      Object.keys(crystalCache).forEach((k) => { crystalCache[k].envMap = envContrast; crystalCache[k].needsUpdate = true; });
      renderer.shadowMap.needsUpdate = true;
      rebuildPiece();
      invalidateSafe();
      markDirty();
      window.__RECOVER_LOG.push('ok@' + Math.round(performance.now()));
      return true;
    } catch (e) { window.__RECOVER_LOG.push('fail:' + (e && e.message)); console.warn('recoverGL failed', e && e.message); return false; }
  }
  canvasEl.addEventListener('webglcontextrestored', () => { recoverGL(); });
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

  /* =====================================================================
     13. 시작
     ===================================================================== */
  buildPalette();
  buildThemes();
  bindUI();
  selectCat('pearl');
  $$('.cat-tab').forEach((t) => t.classList.toggle('on', t.dataset.cat === ui.cat));
  updateModeUI();
  {
    const v = getDefaultView(state.mode);
    cam.az = v.az; cam.el = v.el; cam.zoom = v.zoom;
    const sb = $('#btnSound'); sb.textContent = state.mute ? '🔇' : '🔊'; sb.classList.toggle('off', state.mute);
    $('#btnLid').classList.remove('off');
  }
  rebuildPiece();
  refreshTools();
  refreshPresentBar();
  renderSlots();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { fontsSettled = true; invalidateSafe(); positionActionBar(); tryFlagReady(); });
    setTimeout(() => { fontsSettled = true; tryFlagReady(); }, 2500);
  } else {
    fontsSettled = true;
  }
  requestAnimationFrame((t) => { lastT = t; frame(t); });

  /* ready 안전장치: 프레임이 어떤 이유로 늦어도 폰트 로딩 뒤 2프레임이면 통과 */
  setTimeout(() => { markDirty(); }, 60);

  /* =====================================================================
     14. 테스트/디버그 훅
     ===================================================================== */
  window.__APP = {
    version: '1.0',
    get mode() { return state.mode; },
    get seq() { return seqOf().slice(); },
    get counts() { return { bracelet: state.bracelet.length, keyring: state.keyring.length }; },
    get selected() { return ui.selected; },
    get lidOpen() { return lidOpen; },
    get lidAngle() { return lidPivot.rotation.x; },
    get dockOpen() { return ui.dockOpen; },
    get present() { return present.on; },
    get wrap() { return present.wrap; },
    get mute() { return state.mute; },
    get undoDepth() { return undoStack.length; },
    get busy() { return ui.flyBusy; },
    get anims() { return anims.length; },
    get frames() { return framesRendered; },
    get camera() { return { az: cam.az, el: cam.el, zoom: cam.zoom, dist: camDist, target: camDistTarget }; },
    get safe() { return Object.assign({}, safe); },
    get slots() { return state.slots.map((s) => s ? { mode: s.mode, n: s.seq.length } : null); },
    get storage() { return localStorage.getItem(SAVE_KEY); },
    get availability() { return { avail: B_AVAIL, klen: KLEN, used: seqLength(state.mode, seqOf()) }; },
    itemScreen(i) {
      if (!itemRefs[i]) return null;
      updateCamera(0);
      const p = projectToScreen(itemRefs[i].center);
      return { x: p.x, y: p.y, name: itemRefs[i].name, kind: itemRefs[i].kind, r: itemRefs[i].r };
    },
    itemScreens() { updateCamera(0); return itemRefs.map((r, i) => ({ i, name: r.name, kind: r.kind, ...projectToScreen(r.center) })); },
    lidScreen() {
      updateCamera(0); scene.updateMatrixWorld(true);
      const p = lidPivot.localToWorld(new T.Vector3(0, 0.0, BD / 2));
      const s = projectToScreen(p);
      return { x: s.x, y: s.y };
    },
    addById(id) { if (!canAdd(id)) return false; addItemDirect(id); return true; },
    bench() { const t = performance.now(); renderNow(); return performance.now() - t; },
    refresh() { markDirty(); },
    recoverGL() { return recoverGL(); },
    diag() {
      const gl = renderer.getContext();
      const bg = scene.background;
      return {
        bgIsTex: !!(bg && bg.isTexture), bgVer: bg && bg.version, bgImg: !!(bg && bg.image && bg.image.width),
        bgM: bg && bg.matrix ? 'm' : '', envIsTex: !!(scene.environment && scene.environment.isTexture), envMapping: scene.environment && scene.environment.mapping,
        tabVer: tableMat.version, tabMapVer: tableMat.map.version, tabMapImgW: tableMat.map.image && tableMat.map.image.width,
        tabBumpVer: tableMat.bumpMap && tableMat.bumpMap.version,
        texMem: renderer.info.memory.textures, geoMem: renderer.info.memory.geometries,
        programs: renderer.info.programs ? renderer.info.programs.length : -1,
        lost: gl.isContextLost(), glErr: gl.getError(), curProg: !!gl.getParameter(gl.CURRENT_PROGRAM),
        dpr: DPR, autoShadow: renderer.shadowMap.autoUpdate, needShadow: renderer.shadowMap.needsUpdate,
        frames: framesRendered, pixelBg: [renderer.getPixelRatio(), renderer.domElement.width, renderer.domElement.height]
      };
    },
    forceTex() {
      const gl = renderer.getContext();
      [tableMat.map, tableMat.bumpMap, tableMat.roughnessMap, clothMat.map, clothMat.bumpMap, scene.background].forEach((t) => { if (t && t.isTexture) { t.needsUpdate = true; } });
      tableMat.needsUpdate = true; clothMat.needsUpdate = true;
      markDirty();
      return true;
    },
    photoDebug() {
      renderNow();
      const gl = renderer.getContext();
      const w = renderer.domElement.width, h = renderer.domElement.height;
      const buf = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let s = 0; for (let i = 0; i < buf.length; i += 4008) s += buf[i] + buf[i + 1] + buf[i + 2];
      return { w, h, s, err: gl.getError(), lost: gl.isContextLost(), dpr: DPR, frames: framesRendered };
    },
    setDpr(x) { DPR = x; renderer.setPixelRatio(DPR); renderer.setSize(cssW, cssH, false); markDirty(); }
  };
})();
