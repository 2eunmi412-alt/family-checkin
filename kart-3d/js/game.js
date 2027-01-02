/* ============================================================
   kart-3d-full — game.js
   선택 화면 · 레이스 시뮬레이션 · 아이템 · 드리프트 · AI · HUD · 포디움
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const ENV = window.KENV;
  const KART = window.KART;
  const THEMES = window.THEMES;
  const AUDIO = window.KAUDIO;
  const TILT = window.KTILT;
  const GADGETS = window.KGADGETS;
  const COURSES = window.KCOURSES;
  const KARTS = window.KKARTS;
  const ITEMS = window.KITEMS;
  const V3 = T.Vector3;
  const UPV = new V3(0, 1, 0);

  const $ = function (id) { return document.getElementById(id); };
  const store = {
    get: function (k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
  };

  let LAPS = 3;                 // 이번 레이스 바퀴 수 (3 또는 5) — buildRace 에서 설정
  const BASE_TOP = 33.0;
  const SLOT_COLOR = ['#ff5a5f', '#3f8cff', '#f0a020', '#2fb968'];   // P1~P4 배지·미니맵 색
  /* ---- 20270101i 🛞 스마트 핸들 OFF(진짜 수동 운전) 물리 ---- */
  const HANDOFF_GRIP = 1.8;        // 손을 놓았을 때(input 0) 중심선 복원력 — 기존 11.5 → 1.8 로 대폭 낮춤
  const HANDOFF_PUSH = 2.0;        // 손을 놓았을 때 커브 원심력 배율
  const WALL_ZONE = 0.25;          // 가드레일 접촉 감지 폭 (|lat| >= wall - 0.25)
  const WALL_SCRAPE_TOP = 4.2;     // 벽을 긁는 동안 최고 속도 (m/s ≈ 15 km/h)
  const WALL_HIT_VMAX = 5.0;       // 벽에 쿵 부딪힌 직후 최고 속도 (m/s ≈ 18 km/h)
  /* ---- 20270101j ⛽ 엑셀 모드(가속 페달) ---- */
  const GAS_BRAKE_A = 11.0;        // 🚀 엑셀 페달을 떼었을 때 브레이크 감속 (m/s²)
  const GAS_BRAKE_K = 1.05;        // 속도에 비례하는 추가 감속 (1/s) — 최고 속도에서도 약 1.2~1.5초 안에 0 km/h
  const GAS_STOP_EPS = 0.03;       // 이 아래로 떨어지면 완전 정지(0)
  /* ---- 신규 기믹 상수 (부스트 발판 · 점프대) ---- */
  const AIR_G = 26.0;          // 체공 중력 (아케이드 감각)
  const JUMP_VY = 11.4;        // 점프대 립 수직 속도
  const PAD_TIME = 1.2;        // 부스트 발판 지속 시간 (초)
  const PAD_POW = 1.30;        // 부스트 발판 배율
  const LAND_BOOST = 0.6;      // 착지 미니 터보 시간
  const LAND_POW = 1.24;
  const ITEM_IDS = ['star', 'balloon', 'mushroom', 'magnet'];
  const ITEM_WEIGHTS = {
    1: { balloon: 36, magnet: 28, mushroom: 24, star: 12 },
    2: { balloon: 30, magnet: 26, mushroom: 26, star: 18 },
    3: { balloon: 26, magnet: 24, mushroom: 26, star: 24 },
    4: { balloon: 20, magnet: 20, mushroom: 30, star: 30 },
  };
  /* ---- 2027-01-02a 1차 대확장: 속도 클래스(50/100/150cc) · 거울 · 타이어 · 글라이더 · 아이템 규칙 ---- */
  const CC_MUL = { '50': 0.72, '100': 1.0, '150': 1.25 };
  const SPEED_CLASSES = [{ id: '50', label: '50cc', emoji: '🐢' }, { id: '100', label: '100cc', emoji: '🏎️' }, { id: '150', label: '150cc', emoji: '🚀' }];
  const ITEM_RULES = [{ id: 'all', label: '일반' }, { id: 'banana', label: '🍌 바나나만' }, { id: 'mushroom', label: '🍄 버섯만' }];
  const GLIDE_G = 0.30;        // 글라이더 체공 하강 중력 배율
  const GLIDE_FALL = 2.3;      // 글라이더 최대 하강 속도 (m/s) — 천천히 활강
  const AI_GLIDERS = ['parachute', 'paper', 'heart', 'rainbow'];
  /* ---- 🏆🎈👻 2027-01-02b 2차 최종: 그랑프리 컵 · 풍선 배틀 · 타임 어택(고스트) ---- */
  const CUPS = [
    { id: 'town', emoji: '🌿', name: '동네 컵', desc: '파크·가을 산길·학교·마트를 신나게 한 바퀴!', courses: ['park', 'autumn', 'school', 'mart'], c1: '#7ad66b' },
    { id: 'star', emoji: '🌈', name: '스타 컵', desc: '무지개·하늘·놀이터·워터파크의 꿈같은 별 세계!', courses: ['rainbow', 'sky', 'playground', 'waterpark'], c1: '#8f7bff' },
    { id: 'thrill', emoji: '🔥', name: '스릴 컵', desc: '사막·용암·네온·빙하까지 짜릿한 질주!', courses: ['desert', 'lava', 'neon', 'ice'], c1: '#ff8a3c' },
    { id: 'champ', emoji: '👑', name: '챔피언 컵', desc: '해상 다리·해안도로·사탕·동네길을 가로지르는 왕중왕전!', courses: ['bridge', 'coast', 'candy', 'town'], c1: '#ffd23f' },
  ];
  const GP_POINTS = [15, 12, 10, 8];          // 코스별 순위 포인트 (1위 15 · 2위 12 · 3위 10 · 4위 8)
  const BALLOON_TIME = 90;                    // 풍선 배틀 제한 시간(초)
  const BALLOON_COUNT = 3;                    // 카트마다 풍선 3개
  const BALLOON_OFF = [[-0.78, 2.02, 1.46], [0.78, 2.18, 1.62], [0.0, 2.66, 1.88]];   // 카트 뒤 풍선 3개 위치
  const BALLOON_COLORS = [0xff5a5f, 0x3f8cff, 0xf0a020, 0x2fb968];
  const GHOST_HZ = 12;                        // 고스트 경로 샘플 주기 (초당 12개)
  const GHOST_MAX = 4200;                     // 최대 샘플 수 (약 5분 50초)
  const MODE_LABELS = { race: '🏁 레이스', grandprix: '🏆 그랑프리', balloon: '🎈 풍선 배틀', ghost: '👻 타임 어택' };
  const MODE_TOASTS = {
    race: '🏁 레이스 · 16코스를 골라 1~4위 순위 경주!',
    grandprix: '🏆 그랑프리 · 4개 컵 중 하나를 골라 4코스 연속 레이스!',
    balloon: '🎈 풍선 배틀 · 90초 동안 상대 풍선 3개를 터뜨려요!',
    ghost: '👻 타임 어택 · 내 최고 기록 고스트와 함께 달려요!',
  };

  /* ============================================================
     전역 상태
     ============================================================ */
  // HSJ 에디션 카트가 블루 스피드스터로 옮겨진 뒤 한 번만: 예전 기본값(red)으로 저장된 선택을 되돌려요
  if (!store.get('kart3d.kart.v2', null)) { store.set('kart3d.kart', 'blue'); store.set('kart3d.kart.v2', '1'); }
  const G = (window.__KG = {
    state: 'select',        // select | loading | countdown | racing | paused | finished
    courseId: store.get('kart3d.course', 'park'),
    kartId: store.get('kart3d.kart', 'blue'),
    course: null, kartDef: null,
    renderer: null, scene: null, camera: null, theme: null, envRT: null,
    racers: [], player: null, rivals: [],
    coins: [], boxes: [], coinMesh: null, coinGlow: null, boxMesh: null,
    projectile: null, sparks: null,
    raceTime: 0, countdown: 0, countdownStep: 99, finishAt: 0,
    keys: { left: false, right: false, drift: false, gas: false },
    touch: { left: false, right: false, drift: false, gas: false },
    camShake: 0, camBack: 6.3, camUp: 2.95, camLook: 8.6, camLookH: 0.95,
    frames: 0, lastNow: 0, paused: false, rafOn: false,
    itemToastTimer: 0, hintTimer: 0,
    multi: null, remotes: {}, laps: 3, smart: false, gas: false, gasCoast: 0,
  });
  if (!COURSES.find(function (c) { return c.id === G.courseId; })) G.courseId = 'park';
  // ⚽🏀 20270101n: 골드 터보 로켓(#5) → 축구·농구 볼 카트(#88) 교체 — 저장된 선택('gold')은 새 카트로 안전하게 이어 달리기
  if (G.kartId === 'gold') { G.kartId = 'twinball'; store.set('kart3d.kart', 'twinball'); }
  if (!KARTS.find(function (k) { return k.id === G.kartId; })) G.kartId = 'blue';
  G.laps = parseInt(store.get('kart3d.laps', '3'), 10) === 5 ? 5 : 3;   // 3바퀴(기본) / 5바퀴 설정
  // 🛞 스마트 핸들: 기본 OFF = 직접 운전(모든 코스에 코너 원심력) · ON = 어린이 보조(길을 부드럽게 따라감)
  G.smart = store.get('kart3d.smart', '0') === '1';
  // ⛽ 엑셀 모드: 기본 OFF(자동 가속 · 기존 어린이 플레이 호환) · ON 이면 🚀 엑셀 페달을 누르고 있을 때만 달려요
  G.gas = store.get('kart3d.manualGas', '0') === '1';
  // 🏁 2027-01-02a: 속도 클래스 · 거울 · 타이어 · 글라이더 · 아이템 규칙 (localStorage 저장)
  G.speedClass = ['50', '100', '150'].indexOf(store.get('kart3d.cc', '100')) >= 0 ? store.get('kart3d.cc', '100') : '100';
  G.mirror = store.get('kart3d.mirror', '0') === '1';
  G.tire = KART.validTire ? KART.validTire(store.get('kart3d.tire', 'basic')) : 'basic';
  G.glider = KART.validGlider ? KART.validGlider(store.get('kart3d.glider', 'parachute')) : 'parachute';
  G.itemRule = ['all', 'banana', 'mushroom'].indexOf(store.get('kart3d.itemRule', 'all')) >= 0 ? store.get('kart3d.itemRule', 'all') : 'all';
  // 🎮 2027-01-02b: 선택한 게임 모드(탭) · 이번 레이스의 실제 모드 · 그랑프리/풍선/고스트 상태
  G.mode = ['race', 'grandprix', 'balloon', 'ghost'].indexOf(store.get('kart3d.mode', 'race')) >= 0 ? store.get('kart3d.mode', 'race') : 'race';
  G.playMode = G.mode;
  G.gpCup = CUPS.some(function (c) { return c.id === store.get('kart3d.gpCup', 'town'); }) ? store.get('kart3d.gpCup', 'town') : 'town';
  G.gp = null;            // 진행 중인 그랑프리 { cupId, step, points:[4], rounds:[] }
  G.balloon = null;       // 풍선 배틀 상태 { t, total, over, reason }
  G.ghost = null;         // 표시 중인 고스트 { rec, group, mats, sparkle }
  G.ghostRec = null;      // 이번 주행 경로 기록기 { list:[s,lat,yOff,...], hz, key }
  G.ghostSaved = false;
  G.projectiles = [];     // 물풍선·바나나 발사체 풀 (풍선 배틀: 여러 카트가 동시에 던짐)
  G.bbEvq = [];           // 멀티 풍선 배틀: 내 발사체가 맞힌 상대 슬롯 이벤트 큐
  G.bbEvN = 0;
  function curCC() { return (G.multi && G.multi.speedClass) ? G.multi.speedClass : G.speedClass; }
  function curMirror() { return (G.multi && typeof G.multi.mirror === 'boolean') ? G.multi.mirror : !!G.mirror; }
  function curItemRule() { return (G.multi && G.multi.itemRule) ? G.multi.itemRule : G.itemRule; }
  function ccMul() { return CC_MUL[curCC()] || 1; }
  function tireBonusOf(id) { return (KART.TIRE_BONUS && KART.TIRE_BONUS[id]) || { top: 1, accel: 1, offroad: 0.55 }; }

  /* ============================================================
     ⚡ 20270101m — 60fps 매끈 패치: 매 프레임 재사용 임시 객체 풀
     (루프 안에서 new Matrix4/Quaternion/Vector3/Euler/clone 을 만들지 않는다 → GC 버벅임 0)
     ============================================================ */
  const _pmMat = new T.Matrix4();               // updatePickupMeshes: 인스턴스 행렬
  const _pmBasis = new T.Matrix4();
  const _pmNegT = new V3();
  const _pmHidePos = new V3(0, -500, 0);        // 비활성 아이템 숨김 위치
  const _pmSc0 = new V3(0, 0, 0);               // 비활성 스케일 (코인)
  const _pmSc0b = new V3(0.001, 0.001, 0.001);  // 비활성 스케일 (아이템 박스)
  const _pmSc1 = new V3(1, 1, 1);
  const _pmPos = new V3();
  const _pmQuat = new T.Quaternion();
  const _pmQuat2 = new T.Quaternion();
  const _pmEuler = new T.Euler();
  const _pmFr = U.makeScratchFrame();           // updatePickupMeshes 프레임
  const _pkFr = U.makeScratchFrame();           // placeKart 프레임
  const _pkPos = new V3();
  const _pkMat = new T.Matrix4();
  const _pkNegT = new V3();
  const _spFr = U.makeScratchFrame();           // updateSparks 프레임
  const _camFr = U.makeScratchFrame();          // updateCamera 플레이어 프레임
  const _camLf = U.makeScratchFrame();          // updateCamera 룩앳 프레임
  const _camLook = new V3();
  const _mmFr = U.makeScratchFrame();           // drawMinimap 프레임
  const _prFr = U.makeScratchFrame();           // 물풍선 프레임
  const _gadPos = new V3();                     // 램프·발판·착지 지점

  /* ============================================================
     미니맵
     ============================================================ */
  let mapBase = null, mapCtx = null, mapW = 232, mapH = 232;
  const mapProj = { sc: 1, ox: 0, oy: 0 };
  function buildMinimapBase(course) {
    const K = window.KTRACK;
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    K.samples.forEach(function (s) {
      minX = Math.min(minX, s.p.x); maxX = Math.max(maxX, s.p.x);
      minZ = Math.min(minZ, s.p.z); maxZ = Math.max(maxZ, s.p.z);
    });
    const pad = 26;
    const sc = Math.min((mapW - 2 * pad) / Math.max(1, maxX - minX), (mapH - 2 * pad) / Math.max(1, maxZ - minZ));
    mapProj.sc = sc;
    mapProj.ox = (mapW - (maxX - minX) * sc) / 2 - minX * sc;
    mapProj.oy = (mapH - (maxZ - minZ) * sc) / 2 - minZ * sc;
    const c = U.canvas(mapW, mapH), g = c.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    const dark = course.id === 'neon' || course.id === 'rainbow' || course.id === 'lava';
    function path() {
      g.beginPath();
      const step = Math.max(1, Math.round(K.N / 180));
      for (let i = 0; i <= K.N; i += step) {
        const s = K.samples[i % K.N];
        const x = mapProj.ox + s.p.x * sc, y = mapProj.oy + s.p.z * sc;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    }
    path(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 16.5; g.stroke();
    const lineCol = { park: '#ffe066', neon: '#5ff1ff', ice: '#9fe6ff', autumn: '#ffb24a', desert: '#ffd88a', bridge: '#eaf6ff', coast: '#8ff5e2', rainbow: '#ffd6ff', lava: '#ff8a3c', sky: '#c8ecff', candy: '#ff9fd8', town: '#ffd98a', school: '#ff9f6a', mart: '#ffe066', playground: '#ffc0e0', waterpark: '#8ff0ff' }[course.id] || '#ffe066';
    path(); g.strokeStyle = lineCol; g.lineWidth = 8.2; g.stroke();
    path(); g.strokeStyle = dark ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.75)'; g.lineWidth = 2.1; g.stroke();
    const f0 = K.samples[0];
    const fx = mapProj.ox + f0.p.x * sc, fy = mapProj.oy + f0.p.z * sc;
    const rl = Math.hypot(f0.r.x, f0.r.z) || 1;
    g.strokeStyle = '#ffffff'; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(fx - (f0.r.x / rl) * 15, fy - (f0.r.z / rl) * 15);
    g.lineTo(fx + (f0.r.x / rl) * 15, fy + (f0.r.z / rl) * 15);
    g.stroke();
    // 기믹 마커: 부스트 발판 = 청록 점, 점프대 = 금색 삼각형
    const GG = K.gadgets;
    if (GG) {
      GG.pads.forEach(function (pd) {
        const fr = K.getFrame(pd.s);
        const x = mapProj.ox + fr.p.x * sc, y = mapProj.oy + fr.p.z * sc;
        g.fillStyle = '#3ef2ff'; g.strokeStyle = 'rgba(0,20,40,0.85)'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(x, y, 3.9, 0, Math.PI * 2); g.fill(); g.stroke();
      });
      GG.ramps.forEach(function (rm) {
        const fr = K.getFrame(rm.s);
        const x = mapProj.ox + fr.p.x * sc, y = mapProj.oy + fr.p.z * sc;
        g.fillStyle = '#ffd23f'; g.strokeStyle = 'rgba(60,30,0,0.9)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x, y - 6.2); g.lineTo(x + 5.4, y + 4.0); g.lineTo(x - 5.4, y + 4.0); g.closePath(); g.fill(); g.stroke();
      });
    }
    mapBase = c;
  }
  function drawMinimap() {
    if (!mapCtx) mapCtx = $('minimap').getContext('2d');
    const K = window.KTRACK, g = mapCtx;
    g.clearRect(0, 0, mapW, mapH);
    if (mapBase) g.drawImage(mapBase, 0, 0);
    const sc = mapProj.sc;
    G.racers.forEach(function (r) {
      if (r === G.player) return;
      K.getFrameTo(r.s, _mmFr);
      const x = mapProj.ox + _mmFr.p.x * sc, y = mapProj.oy + _mmFr.p.z * sc;
      g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2);
      g.fillStyle = r.mapColor; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.stroke();
    });
    const p = G.player;
    if (p) {
      K.getFrameTo(p.s, _mmFr);
      const x = mapProj.ox + _mmFr.p.x * sc, y = mapProj.oy + _mmFr.p.z * sc;
      g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,210,60,0.38)'; g.fill();
      g.beginPath(); g.arc(x, y, 8.5, 0, Math.PI * 2);
      g.fillStyle = '#ff4d4d'; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.stroke();
    }
  }

  /* ============================================================
     선택 화면 UI
     ============================================================ */
  /* 최고 기록: 3바퀴는 기존 키(kart3d.best.*) 그대로, 5바퀴는 별도 키(kart3d.best5.*)로 분리 */
  function bestKey(courseId, laps) {
    const base = (laps === 5 ? 'kart3d.best5.' : 'kart3d.best.') + courseId;
    const cc = curCC(), mir = curMirror();
    // 기본(100cc · 일반)은 기존 키 그대로 → 기존 기록 100% 보존. 다른 클래스/거울은 별도 키.
    return base + (cc !== '100' ? '.c' + cc : '') + (mir ? '.m' : '');
  }
  function bestLabel(best, laps) {
    return best ? ((laps === 5 ? '5바퀴 최고 ' : '최고 ') + U.fmtTime(best.ms) + ' · ' + best.kartName) : '기록 없음';
  }
  function loadBest(courseId, laps) {
    try {
      const raw = store.get(bestKey(courseId, laps || G.laps), null);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (o && typeof o.ms === 'number') return o;
    } catch (e) { /* */ }
    return null;
  }
  function saveBest(courseId, rec, laps) {
    try { localStorage.setItem(bestKey(courseId, laps || G.laps), JSON.stringify(rec)); } catch (e) { /* */ }
  }
  function refreshBestLabels() {
    COURSES.forEach(function (c) {
      const el = document.querySelector('.course-card[data-course="' + c.id + '"] .best');
      if (el) el.textContent = bestLabel(loadBest(c.id, G.laps), G.laps) + (loadGhost(ghostKeyFor(c.id, G.laps)) ? ' 👻' : '');
    });
  }
  function updateLapsUI() {
    document.querySelectorAll('.lap-seg').forEach(function (el) {
      el.classList.toggle('on', parseInt(el.getAttribute('data-laps'), 10) === G.laps);
    });
  }
  function selectLaps(n) {
    n = n === 5 ? 5 : 3;
    if (G.laps === n) return;
    G.laps = n; store.set('kart3d.laps', String(n));
    updateLapsUI(); refreshBestLabels();
    AUDIO.uiClick();
  }
  function updateSmartUI() {
    const b = $('smartBtn');
    if (!b) return;
    b.innerHTML = '🛞 스마트 핸들 <b>' + (G.smart ? 'ON' : 'OFF') + '</b>';
    b.classList.toggle('on', !!G.smart);
    b.setAttribute('aria-pressed', G.smart ? 'true' : 'false');
  }
  function selectSmart(on) {
    G.smart = !!on;
    store.set('kart3d.smart', G.smart ? '1' : '0');
    updateSmartUI();
    AUDIO.uiClick();
    showToast(G.smart ? '스마트 핸들 ON · 길을 부드럽게 따라가요!' : '스마트 핸들 OFF · 내가 직접 핸들을 꺾어요!', 1500);
  }
  function updateGasUI() {
    const b = $('gasBtn');
    if (b) {
      b.innerHTML = '⛽ 엑셀 모드 <b>' + (G.gas ? 'ON' : 'OFF') + '</b>';
      b.classList.toggle('on', !!G.gas);
      b.setAttribute('aria-pressed', G.gas ? 'true' : 'false');
    }
    // ⚡ 20270101m: 엑셀 ON 이면 HUD 버튼을 엄지 배치로 전환(🚀 엑셀 우하단 구석 · 드리프트 왼쪽 · 아이템 왼쪽 아래 ◀▶ 위)
    const hud = $('hud');
    if (hud) hud.classList.toggle('gas-on', !!G.gas);
    const ped = $('btnGas');
    if (ped) {
      ped.hidden = !G.gas;
      if (!G.gas) { ped.classList.remove('on'); G.touch.gas = false; G.keys.gas = false; }
    }
  }
  function selectGas(on) {
    G.gas = !!on;
    store.set('kart3d.manualGas', G.gas ? '1' : '0');
    updateGasUI();
    AUDIO.uiClick();
    showToast(G.gas ? '엑셀 모드 ON · 🚀 엑셀을 누르고 있어야 출발해요!' : '엑셀 모드 OFF · 자동으로 달려요!', 1700);
  }
  function diffDots(n) {
    let s = '';
    for (let i = 1; i <= 5; i++) s += i <= n ? '●' : '○';
    return s;
  }

  function renderSelect() {
    const kg = $('kartGrid');
    kg.innerHTML = '';
    KARTS.forEach(function (k) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card kart-card' + (k.id === G.kartId ? ' on' : '');
      card.dataset.kart = k.id;
      card.style.setProperty('--c1', k.ui.c1);
      card.style.setProperty('--c2', k.ui.c2);
      const st = k.stats;
      const bar = function (label, v) {
        return '<div class="stat"><span>' + label + '</span><i><b style="width:' + Math.round(v / 5 * 100) + '%"></b></i></div>';
      };
      const numLen = String(k.number).length;
      card.innerHTML =
        '<div class="kart-art">' +
          '<img class="kart-img" src="karts/kart-' + k.id + '.webp?v=20270102b" alt="" width="560" height="420" draggable="false" onerror="this.style.display=\'none\'">' +
          '<span class="num' + (numLen > 2 ? ' d3' : (numLen > 1 ? ' d2' : '')) + '">' + k.number + '</span>' +
          (k.edition ? '<span class="edition">' + k.edition + '</span>' : '') +
        '</div>' +
        '<div class="kart-info">' +
          '<div class="kart-name">' + k.name + '</div>' +
          '<div class="kart-stats">' + bar('속도', k.bars.speed) + bar('가속', k.bars.accel) + bar('핸들', k.bars.handle) + bar('드리프트', k.bars.drift) + '</div>' +
          '<div class="kart-point">' + k.point + '</div>' +
        '</div>';
      card.addEventListener('click', function () { selectKart(k.id); });
      kg.appendChild(card);
    });
    renderCoursePanel();
    updateModeUI();
    updateSettingsUI();
    updateSummary();
  }
  /* ============================================================
     🎮 20270102b — 모드 탭 · 코스/컵/아레나 패널
     ============================================================ */
  function updateModeUI() {
    document.querySelectorAll('#modeTabs .mode-tab').forEach(function (el) {
      const on = el.getAttribute('data-mode') === G.mode;
      el.classList.toggle('on', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function selectMode(m) {
    if (!MODE_LABELS[m] || G.mode === m) return;
    G.mode = m; store.set('kart3d.mode', m);
    updateModeUI(); renderCoursePanel(); applyCourseColors(); updateSummary(); AUDIO.uiClick();
    showToast(MODE_TOASTS[m], 1700);
  }
  function selectCup(id) {
    if (!CUPS.some(function (c) { return c.id === id; })) return;
    G.gpCup = id; store.set('kart3d.gpCup', id);
    document.querySelectorAll('.cup-card').forEach(function (el) { el.classList.toggle('on', el.dataset.cup === id); });
    updateSummary(); AUDIO.uiClick();
    const c = CUPS.find(function (x) { return x.id === id; });
    showToast(c.emoji + ' ' + c.name + ' 선택! 4코스 연속 레이스!', 1300);
  }
  function courseCardEl(c) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card course-card' + (c.id === G.courseId ? ' on' : '');
    card.dataset.course = c.id;
    const best = loadBest(c.id);
    const gh = !!loadGhost(ghostKeyFor(c.id, G.laps));
    card.innerHTML =
      '<div class="course-thumb" style="background:linear-gradient(135deg,var(--t1),var(--t2))">' +
      '<img src="thumbs/' + c.id + '.webp?v=20270102b" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
      '<span class="course-no"><b>' + c.no + '</b>코스</span>' +
      '<span class="course-icon">' + c.icon + '</span>' +
      courseMapSvg(c) + '</div>' +
      '<div class="course-info">' +
      '<div class="course-name">' + c.name + '</div>' +
      '<div class="course-tag">' + c.tag + '</div>' +
      '<div class="course-meta"><span class="diff" title="난이도">' + diffDots(c.diff) + '</span>' +
      '<span class="best">' + bestLabel(best, G.laps) + (gh ? ' 👻' : '') + '</span></div>' +
      '</div>';
    card.addEventListener('click', function () { selectCourse(c.id); });
    return card;
  }
  function renderCoursePanel() {
    const cg = $('courseGrid');
    const title = $('coursePanelTitle'), hint = $('coursePanelHint');
    cg.innerHTML = '';
    if (G.mode === 'grandprix') {
      cg.className = 'course-grid cup-grid';
      if (title) title.textContent = '컵 고르기';
      if (hint) hint.textContent = '4개 컵 × 4코스 · 16코스 모두 한 번씩!';
      CUPS.forEach(function (cup) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'cup-card' + (cup.id === G.gpCup ? ' on' : '');
        card.dataset.cup = cup.id;
        card.style.setProperty('--c1', cup.c1);
        const cs = cup.courses.map(function (id) {
          const c = COURSES.find(function (x) { return x.id === id; });
          return '<span class="cup-course">' + c.icon + ' ' + c.no + '코스 ' + c.name + '</span>';
        }).join('');
        const tr = loadTrophy(cup.id);
        card.innerHTML =
          '<div class="cup-head"><span class="cup-emoji">' + cup.emoji + '</span><span class="cup-name">' + cup.name + '</span></div>' +
          '<div class="cup-desc">' + cup.desc + '</div>' +
          '<div class="cup-courses">' + cs + '</div>' +
          '<div class="cup-trophy">' + (tr ? ('🏆 최고 ' + tr.rank + '위 · ' + tr.pts + '점') : '🏆 트로피에 도전!') + '</div>';
        card.addEventListener('click', function () { selectCup(cup.id); });
        cg.appendChild(card);
      });
      return;
    }
    if (G.mode === 'balloon') {
      cg.className = 'course-grid arena-grid';
      if (title) title.textContent = '아레나';
      if (hint) hint.textContent = '🎈 원형 광장 · 90초 배틀!';
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'arena-card';
      card.id = 'arenaCard';
      card.innerHTML =
        '<span class="arena-emoji">🎈</span>' +
        '<span class="arena-name">풍선 아레나</span>' +
        '<span class="arena-rule">넓은 원형 광장에서 카트 뒤에 둥둥 뜬 <b>풍선 3개</b>를 달고 싸워요!<br>아이템 상자에서 <b>물풍선·바나나·버섯(터보)</b>을 먹고 상대를 맞히면 <b>풍선 팡! +1점</b></span>' +
        '<span class="arena-chips"><span class="arena-chip">⏱ 90초</span><span class="arena-chip">🎈 풍선 3개</span><span class="arena-chip">🎯 맞히면 +1점</span><span class="arena-chip">🏆 먼저 다 터뜨리면 우승!</span><span class="arena-chip">🤖 AI 3대 or 🌐 4자리 멀티</span></span>';
      cg.appendChild(card);
      return;
    }
    cg.className = 'course-grid';
    if (G.mode === 'ghost') {
      if (title) title.textContent = '코스 고르기';
      if (hint) hint.textContent = '16코스 · 👻 내 최고 기록 고스트와 대결!';
    } else {
      if (title) title.textContent = '코스 고르기';
      if (hint) hint.textContent = '16코스 · 모양과 날씨가 모두 달라요';
    }
    COURSES.forEach(function (c) { cg.appendChild(courseCardEl(c)); });
  }
  const COURSE_THEME_UI = {
    park: ['#7cc0ff', '#4f9e3a'], neon: ['#43187c', '#1a1048'], ice: ['#bfe6ff', '#6fa8dc'],
    autumn: ['#ffb24a', '#a8422a'], desert: ['#ffe1a0', '#d29a4a'], bridge: ['#7ec8f2', '#2f73c8'],
    coast: ['#8ff0e0', '#2f9fd0'], rainbow: ['#5a3fd8', '#160a3c'], lava: ['#ff8a3c', '#3a1410'],
    sky: ['#cfeaff', '#8fb8ff'], candy: ['#ffb3d9', '#8fe6c8'], town: ['#ffe0a8', '#7fb0e0'],
    school: ['#ffe6c8', '#e0604a'], mart: ['#ffc090', '#5a4a80'], playground: ['#c8ecff', '#ffc86a'], waterpark: ['#9fe8ff', '#2f9fe0'],
  };
  function applyCourseColors() {
    document.querySelectorAll('.course-card').forEach(function (el) {
      const ui = COURSE_THEME_UI[el.dataset.course] || ['#555', '#222'];
      el.style.setProperty('--t1', ui[0]); el.style.setProperty('--t2', ui[1]);
    });
  }
  /* ============================================================
     🗺️ 20270101m — 코스 카드 우상단 미니맵 실루엣 배지
     courses.js 의 실제 트랙 ctrl 좌표를 위에서 내려다본 모양 그대로 작은 SVG
     로 그린다(12코스 전부 서로 다른 실제 실루엣 · 출발선 빨간 점 하나).
     ============================================================ */
  const COURSE_MAP_COLOR = { park: '#ffe066', neon: '#5ff1ff', ice: '#9fe6ff', autumn: '#ffb24a', desert: '#ffd88a', bridge: '#eaf6ff', coast: '#8ff5e2', rainbow: '#ffd6ff', lava: '#ff8a3c', sky: '#c8ecff', candy: '#ff9fd8', town: '#ffd98a', school: '#ff9f6a', mart: '#ffe066', playground: '#ffc0e0', waterpark: '#8ff0ff' };
  function courseMapSvg(c) {
    const pts = c.ctrl || [];
    if (pts.length < 3) return '';
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0], z = pts[i][2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const W = Math.max(1e-6, maxX - minX), D = Math.max(1e-6, maxZ - minZ);
    const VB = 100, PAD = 15;
    // 아주 길쭉한 코스(파도 W·고공 S 등)는 세로를 살짝 키워 12코스 모두 모양이 또렷하게 보이도록 (가로/세로 비율 최대 2.3배까지만 완화)
    const asp = W / D;
    const kx = asp > 2.3 ? 2.3 / asp : 1, kz = asp < 1 / 2.3 ? 2.3 * asp : 1;
    const We = W * kx, De = D * kz;
    const sc = Math.min((VB - 2 * PAD) / We, (VB - 2 * PAD) / De);
    const ox = (VB - We * sc) / 2, oz = (VB - De * sc) / 2;
    const xy = [];
    for (let i = 0; i < pts.length; i++) xy.push([ox + (pts[i][0] - minX) * kx * sc, oz + (pts[i][2] - minZ) * kz * sc]);
    // 닫힌 Catmull-Rom 곡선 → 부드러운 SVG path
    const n = xy.length;
    let d = 'M' + xy[0][0].toFixed(1) + ' ' + xy[0][1].toFixed(1);
    for (let i = 0; i < n; i++) {
      const p0 = xy[(i - 1 + n) % n], p1 = xy[i], p2 = xy[(i + 1) % n], p3 = xy[(i + 2) % n];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += 'C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ',' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ',' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    d += 'Z';
    const col = COURSE_MAP_COLOR[c.id] || '#ffe066';
    return '<span class="course-map" aria-hidden="true"><svg viewBox="0 0 ' + VB + ' ' + VB + '" xmlns="http://www.w3.org/2000/svg" focusable="false">' +
      '<path d="' + d + '" fill="none" stroke="rgba(4,10,30,0.78)" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path class="cmap-line" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="6.4" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle class="cmap-start" cx="' + xy[0][0].toFixed(1) + '" cy="' + xy[0][1].toFixed(1) + '" r="8" fill="#ff3b3b" stroke="#ffffff" stroke-width="2.5"/>' +
      '</svg></span>';
  }
  function selectKart(id) {
    G.kartId = id; store.set('kart3d.kart', id);
    document.querySelectorAll('.kart-card').forEach(function (el) { el.classList.toggle('on', el.dataset.kart === id); });
    updateSummary(); AUDIO.uiClick();
  }
  function selectCourse(id) {
    G.courseId = id; store.set('kart3d.course', id);
    document.querySelectorAll('.course-card').forEach(function (el) { el.classList.toggle('on', el.dataset.course === id); });
    updateSummary(); AUDIO.uiClick();
  }
  function updateSummary() {
    const k = KARTS.find(function (x) { return x.id === G.kartId; });
    const c = COURSES.find(function (x) { return x.id === G.courseId; });
    $('sumKart').textContent = k.ui.chip + ' ' + k.name + (k.edition ? ' (' + k.edition + ')' : '');
    if (G.mode === 'grandprix') {
      const cup = CUPS.find(function (x) { return x.id === G.gpCup; }) || CUPS[0];
      $('sumCourse').textContent = '🏆 ' + cup.emoji + ' ' + cup.name + ' · 4코스 연속 (' + G.laps + '바퀴) · ' + G.speedClass + 'cc';
    } else if (G.mode === 'balloon') {
      $('sumCourse').textContent = '🎈 풍선 배틀 · 90초 · 풍선 3개 · ' + G.speedClass + 'cc';
    } else if (G.mode === 'ghost') {
      const gh = loadGhost(ghostKeyFor(c.id, G.laps));
      $('sumCourse').textContent = '👻 타임 어택 · ' + c.icon + ' ' + c.name + ' · ' + G.speedClass + 'cc' + (G.mirror ? ' · 🪞거울' : '') + (gh ? ' · 고스트 ' + U.fmtTime(gh.ms) : ' · 첫 도전');
    } else {
      $('sumCourse').textContent = c.icon + ' ' + c.name + ' · ' + G.speedClass + 'cc' + (G.mirror ? ' · 🪞거울' : '');
    }
    const sb = $('startBtn');
    if (sb) sb.textContent = { race: '🏁 출발! START', grandprix: '🏆 그랑프리 출발!', balloon: '🎈 배틀 시작!', ghost: '👻 고스트 대결!' }[G.mode] || '🏁 출발! START';
    const kp = $('kartPoint');
    if (kp) kp.textContent = k.ui.chip + ' ' + k.point;
    const so = $('sumOpts');
    if (so) {
      const t = KART.TIRES.find(function (x) { return x.id === G.tire; }) || { emoji: '', short: '' };
      const g = KART.GLIDERS.find(function (x) { return x.id === G.glider; }) || { emoji: '', short: '' };
      const r = ITEM_RULES.find(function (x) { return x.id === G.itemRule; }) || { label: '' };
      so.textContent = t.emoji + ' ' + t.short + ' · ' + g.emoji + ' ' + g.short + ' · ' + r.label;
    }
  }
  function updateOptsUI() {
    document.querySelectorAll('#ccSeg .seg-btn').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-cc') === G.speedClass); });
    const mb = $('mirrorBtn');
    if (mb) { mb.innerHTML = '🪞 거울 <b>' + (G.mirror ? 'ON' : 'OFF') + '</b>'; mb.classList.toggle('on', !!G.mirror); mb.setAttribute('aria-pressed', G.mirror ? 'true' : 'false'); }
    document.querySelectorAll('#tireSeg .seg-btn').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-tire') === G.tire); });
    document.querySelectorAll('#gliderSeg .seg-btn').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-glider') === G.glider); });
    document.querySelectorAll('#itemRuleSeg .seg-btn').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-rule') === G.itemRule); });
    const sum = $('optsSumTxt');
    if (sum) {
      const t = KART.TIRES.find(function (x) { return x.id === G.tire; }) || {};
      const g = KART.GLIDERS.find(function (x) { return x.id === G.glider; }) || {};
      const r = ITEM_RULES.find(function (x) { return x.id === G.itemRule; }) || {};
      sum.textContent = G.speedClass + 'cc' + (G.mirror ? ' · 거울' : '') + ' · ' + (t.emoji || '') + t.short + ' · ' + (g.emoji || '') + g.short + ' · ' + (r.label || '');
    }
  }
  function selectSpeedClass(id) {
    if (['50', '100', '150'].indexOf(id) < 0 || G.speedClass === id) return;
    G.speedClass = id; store.set('kart3d.cc', id);
    updateOptsUI(); updateSummary(); refreshBestLabels(); AUDIO.uiClick();
    showToast(id === '50' ? '🐢 50cc · 천천히 여유롭게!' : id === '150' ? '🚀 150cc · 엄청 빠르게 질주!' : '🏎️ 100cc · 기본 스피드!', 1200);
  }
  function selectMirror(on) {
    G.mirror = !!on; store.set('kart3d.mirror', G.mirror ? '1' : '0');
    updateOptsUI(); updateSummary(); refreshBestLabels(); AUDIO.uiClick();
    showToast(G.mirror ? '🪞 거울 코스 ON · 좌우가 반전돼요!' : '거울 코스 OFF · 원래 코스로!', 1300);
  }
  function selectTire(id) {
    id = KART.validTire ? KART.validTire(id) : id;
    G.tire = id; store.set('kart3d.tire', id);
    updateOptsUI(); updateSummary(); AUDIO.uiClick();
    const t = KART.TIRES.find(function (x) { return x.id === id; }) || { emoji: '', name: id, desc: '' };
    showToast('타이어 ' + t.emoji + ' ' + t.name + (t.desc ? ' · ' + t.desc : ''), 1200);
  }
  function selectGlider(id) {
    id = KART.validGlider ? KART.validGlider(id) : id;
    G.glider = id; store.set('kart3d.glider', id);
    updateOptsUI(); updateSummary(); AUDIO.uiClick();
    const g = KART.GLIDERS.find(function (x) { return x.id === id; }) || { emoji: '', name: id };
    showToast('글라이더 ' + g.emoji + ' ' + g.name + ' · 점프대에서 펼쳐져요!', 1300);
  }
  function selectItemRule(id) {
    if (['all', 'banana', 'mushroom'].indexOf(id) < 0 || G.itemRule === id) return;
    G.itemRule = id; store.set('kart3d.itemRule', id);
    updateOptsUI(); updateSummary(); AUDIO.uiClick();
    showToast(id === 'banana' ? '아이템 규칙 · 🍌 바나나만 나와요!' : id === 'mushroom' ? '아이템 규칙 · 🍄 버섯(터보)만 나와요!' : '아이템 규칙 · 일반 아이템!', 1300);
  }
  function updateSettingsUI() {
    const on = TILT.isWanted();
    $('tiltToggle').innerHTML = '기울기 핸들 <b>' + (on ? 'ON' : 'OFF') + '</b>';
    $('tiltToggle').classList.toggle('on', on);
    $('tiltLevelBtn').innerHTML = '기울기 감도 <b>' + TILT.levelLabel() + '</b>';
    $('soundBtn').innerHTML = '소리 <b>' + (AUDIO.isMuted() ? 'OFF' : 'ON') + '</b>';
    $('soundBtn').classList.toggle('on', !AUDIO.isMuted());
    const tp = $('tiltPill');
    if (tp) {
      if (on && TILT.status === 'calibrating') tp.innerHTML = '📱 영점 맞추는 중…';
      else tp.innerHTML = '📱 기울기 ' + (on ? 'ON' : 'OFF') + ' · ' + TILT.levelLabel();
    }
    const sp = $('soundPill');
    if (sp) sp.textContent = AUDIO.isMuted() ? '🔇' : '🔊';
    updateLapsUI();
    updateSmartUI();
    updateGasUI();
    updateOptsUI();
  }

  /* ============================================================
     토스트 (상단 칩 바로 아래 · 12~16% 영역)
     ============================================================ */
  let toastTimer = null;
  function showToast(text, ms) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 1150);
  }
  function clearToast() { const el = $('toast'); if (el) el.classList.remove('show'); }
  function showCountdown(text, cls) {
    const el = $('countdown');
    el.textContent = text;
    el.className = 'show ' + (cls || '');
    if (!text) el.className = '';
  }

  /* ============================================================
     레이스 월드 구성
     ============================================================ */
  function createRenderer() {
    if (G.renderer) return G.renderer;
    const canvas = $('gl');
    const r = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    G.renderer = r;
    G.camera = new T.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 1500);
    window.addEventListener('resize', function () {
      if (!G.camera) return;
      G.camera.aspect = window.innerWidth / window.innerHeight;
      G.camera.updateProjectionMatrix();
      if (G.renderer) G.renderer.setSize(window.innerWidth, window.innerHeight, false);
    });
    return r;
  }
  function dprCap() {
    // ⚡ 20270101m: 모바일·태블릿(터치) ≤ 1.5, 데스크톱 ≤ 2.0 — 고해상도 기기에서 60fps 유지(화질 균형)
    return Math.min(window.devicePixelRatio || 1, U.isTouch() ? 1.5 : 2.0);
  }

  function makeRacer(def, isPlayer, gridIdx, partOpts) {
    const night = (G.course.id === 'neon' || G.course.id === 'rainbow');
    const tireId = (partOpts && partOpts.tire) || 'basic';
    const gliderId = (partOpts && partOpts.glider) || 'parachute';
    const kart = KART.build({
      style: def.style, body: def.body, accent: def.accent, suit: def.suit, number: def.number,
      helmet: def.decal ? Object.assign({}, def.helmet, { decal: 'HSJ' }) : def.helmet,
      decal: def.decal || null,
      padColor: def.padColor, night: night,
      tire: tireId, glider: gliderId,
    });
    G.scene.add(kart.group);
    const flame = GADGETS.flame();
    if (kart.flameAt) { flame.position.set(kart.flameAt.x || 0, kart.flameAt.y || 0, kart.flameAt.z || 0); flame.scale.x = kart.flameAt.sx || 1; }
    kart.car.add(flame);
    const row = Math.floor(gridIdx / 2), col = gridIdx % 2;
    const startS = window.KTRACK.L - (7 + row * 3.2 + col * 1.2 + (isPlayer && gridIdx === 0 ? 0 : 0));
    const startLat = col === 0 ? -2.1 : 2.1;
    const spd = def.stats;
    return {
      def: def, isPlayer: !!isPlayer, name: def.name, number: def.number, slot: gridIdx,
      kart: kart,
      s: startS, lat: startLat, latV: 0, v: 0, steerSm: 0, wheelSpin: 0, lean: 0,
      lapsDone: -1, progress: startS - window.KTRACK.L, rank: gridIdx + 1, finished: false, finishTime: null,
      item: null, boost: 0, boostPow: 1.28, star: 0, magnet: 0, mega: 0, spinOut: 0, invuln: 0, starTick: 0,
      flame: flame, flameSx: kart.flameAt ? (kart.flameAt.sx || 1) : 1, yOff: 0, vy: 0, air: false, airT: 0, airPeak: 0, jumpCount: 0, padCount: 0, padCd: 0, rampCd: 0,
      rampLift: 0, rampPitch: 0, pitchSm: 0, prevS: 0, boostKind: null, lastJumpAir: 0, lastPadAt: 0,
      drift: { on: false, dir: 0, charge: 0, stage: 0 },
      stats: spd,
      topMul: 1, accelMul: 1, steerMul: 1, driftMul: 1, boostMul: 1, chargeMul: 1,
      mapColor: isPlayer ? '#ff4d4d' : (gridIdx % 2 === 0 ? '#4d9bff' : '#ffb02e'),
      ai: null,
      bob: Math.random() * 6.28,
      tire: tireId, gliderId: gliderId, hasGlider: true, gliderDeploy: 0,
      tireBonus: tireBonusOf(tireId), ccMul: 1,
    };
  }

  /* 머리 위 P1~P4 배지 (같이 달리기: 누가 누군지 한눈에)
     small=true → 내 카트 위 작은 이름표(시야를 막지 않게), false → 다른 사람 카트 위 큰 배지 */
  function makeBadgeSprite(label, slot, small) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const col = SLOT_COLOR[slot] || '#666';
    const x = 24, y = 20, w = 208, h = 88, r = 44;
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
    g.fillStyle = col; g.fill();
    g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.stroke();
    g.font = '400 66px JuaKart, Jua, "Noto Sans KR", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(8,14,40,0.8)'; g.strokeText(label, 128, 68);
    g.fillStyle = '#ffffff'; g.fillText(label, 128, 68);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const sp = new T.Sprite(mat);
    if (small) { sp.scale.set(1.2, 0.6, 1); sp.position.set(0, 2.42, 0); }
    else { sp.scale.set(2.3, 1.15, 1); sp.position.set(0, 2.78, 0); }
    sp.renderOrder = 12;
    return sp;
  }

  function buildRace(courseId, kartId) {
    const arenaMode = G.playMode === 'balloon';
    const course = arenaMode ? window.KARENA : (COURSES.find(function (c) { return c.id === courseId; }) || COURSES[0]);
    const kartDef = KARTS.find(function (k) { return k.id === kartId; }) || KARTS[0];
    G.course = course; G.kartDef = kartDef;
    // 바퀴 수: 풍선 배틀은 랩 개념 없음 · 같이 달리기는 방장 설정, 혼자 하기는 내 설정(3 기본 / 5)
    LAPS = arenaMode ? 1 : (G.multi ? (G.multi.laps === 5 ? 5 : 3) : (G.laps === 5 ? 5 : 3));
    const lapTot = $('lapTotal'); if (lapTot) lapTot.textContent = String(LAPS);

    // 트랙 (거울 모드면 좌우 반전 ctrl 로 빌드 · 풍선 아레나는 거울 없음)
    window.buildTrack(course, arenaMode ? false : curMirror());

    const renderer = createRenderer();
    renderer.setPixelRatio(dprCap());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;

    const scene = new T.Scene();
    G.scene = scene;
    const theme = THEMES[course.id](scene, renderer);
    G.theme = theme; G.envRT = theme.envRT || null;

    // 🎈 풍선 아레나: 트랙 길이 기준으로 부스트 발판 4개를 원형 광장 둘레에 배치
    if (arenaMode) {
      const LA = window.KTRACK.L;
      course.gadgets = { pads: [0.14, 0.39, 0.64, 0.89].map(function (f) { return { s: LA * f, lat: 0 }; }), ramps: [] };
    }
    // ---- 신규 기믹: 3D 부스트 발판(>>) & 3D 점프대(무지개/골드 램프) ----
    G.gadgets = GADGETS.build(scene, course);
    G.burst = GADGETS.buildBurst(scene);
    const EXPOSURE = { neon: 1.12, autumn: 1.04, rainbow: 1.16, lava: 1.08, sky: 0.95, coast: 0.96, candy: 0.96, town: 0.96, school: 0.97, mart: 1.02, playground: 0.95, waterpark: 0.90 };
    renderer.toneMappingExposure = EXPOSURE[course.id] || 1.0;
    scene.background = null;

    // 카트 배치
    //  - 혼자 하기: 플레이어 + 라이벌 3 (기존과 100% 동일: 기본 blue → red·mint·gold)
    //  - 같이 달리기: 실제 친구(선택한 카트 그대로) + 빈 자리는 AI 라이벌 → 항상 4대 레이스
    const kidx = KARTS.indexOf(kartDef);
    const racers = [];
    let player = null;
    G.rivals = [];
    G.remotes = {};
    const makeAI = function (d, slot, aiIdx) {
      const r = makeRacer(d, false, slot, { tire: 'basic', glider: AI_GLIDERS[aiIdx % AI_GLIDERS.length] });
      const i = aiIdx;
      const skill = [0.965, 0.99, 1.015][i % 3] * (1 - (course.diff - 1) * 0.004);
      r.ai = {
        skill: skill, phase: i * 2.1, weave: 0.55 + i * 0.14, base: (i - 1) * 2.1, amp: 1.1 + i * 0.25,
        burst: 0, burstCd: 4 + i * 3, latMul: 1,
      };
      r.topMul = skill * course.topMul;
      if (r.def.id === 'blue') r.topMul *= 1.02;
      if (r.def.id === 'twinball') r.topMul *= 1.03;   // (20270101n: 기존 골드 터보 로켓의 AI 가속 보정을 그대로 계승)
      if (r.def.id === 'purple') r.topMul *= 1.02;
      if (r.def.id === 'mint') r.topMul *= 0.96;
      if (r.def.id === 'pink') r.topMul *= 0.99;
      r.accelMul = r.def.stats.accel;
      r.slot = slot;
      racers.push(r); G.rivals.push(r);
    };
    if (!G.multi || !G.multi.roster) {
      player = makeRacer(kartDef, true, 0, { tire: G.tire, glider: G.glider });
      racers.push(player);
      const pick = [0, 1, 2].map(function (i) { return KARTS[(kidx + 1 + i) % KARTS.length]; });
      pick.forEach(function (d, i) { makeAI(d, i + 1, i); });
    } else {
      const roster = G.multi.roster;
      const humanIds = {};
      roster.forEach(function (e) { humanIds[e.kartId] = true; });
      let aiIdx = 0;
      for (let slot = 0; slot < 4; slot++) {
        const entry = roster.find(function (e) { return e.slot === slot; });
        if (entry) {
          const def = KARTS.find(function (k) { return k.id === entry.kartId; }) || KARTS[0];
          if (slot === G.multi.slot) {
            player = makeRacer(def, true, slot, { tire: entry.tire || G.tire, glider: entry.glider || G.glider });
            player.slot = slot; player.label = 'P' + (slot + 1); player.name = player.label + ' (나)';
            player.badge = makeBadgeSprite(player.label, slot, true);
            player.kart.group.add(player.badge);
            racers.push(player);
          } else {
            const r = makeRacer(def, false, slot, { tire: entry.tire || 'basic', glider: entry.glider || 'parachute' });
            r.remote = true; r.isPlayer = false;
            r.slot = slot; r.label = 'P' + (slot + 1); r.name = r.label;
            r.mapColor = SLOT_COLOR[slot];
            r.net = null; r.netAt = 0;
            r.badge = makeBadgeSprite(r.label, slot);
            r.kart.group.add(r.badge);
            G.remotes[slot] = r;
            racers.push(r);
          }
        } else {
          let def = null;
          for (let n = 0; n < KARTS.length; n++) {
            const cand = KARTS[(kidx + 1 + n) % KARTS.length];
            if (!humanIds[cand.id] && racers.every(function (x) { return x.def.id !== cand.id; })) { def = cand; break; }
          }
          if (!def) def = KARTS[(kidx + 1 + aiIdx) % KARTS.length];
          makeAI(def, slot, aiIdx);
          aiIdx++;
        }
      }
    }
    G.racers = racers; G.player = player;
    // 🎈 풍선 배틀: AI 3대는 넓은 광장을 누비며 서로 다른 차선을 달리게 조정
    if (arenaMode) {
      G.rivals.forEach(function (r, i) {
        if (r.ai) {
          r.ai.amp = 4.6 + i * 1.5; r.ai.base = [-6.5, 5.8, 0.4][i % 3]; r.ai.weave = 0.34 + i * 0.07;
          r.topMul = course.topMul * (0.87 + i * 0.02);
        }
      });
    }
    // 속도 클래스(50/100/150cc) 배율을 이번 레이스의 모든 레이서에게 적용
    const ccm = ccMul();
    for (let ci = 0; ci < racers.length; ci++) racers[ci].ccMul = ccm;

    // ---- 코인 & 아이템 박스 ----
    buildPickups(course);

    // ---- 드리프트 스파크 파티클 ----
    buildSparks(scene);

    // ---- 🎈 풍선 배틀 / 👻 고스트 / 🏆 그랑프리 초기화 ----
    G.ghost = null; G.ghostRec = null; G.ghostSaved = false; G.balloon = null; G.projectiles = []; G.projectile = null; G.bbEvq = []; G.bbEvN = 0; G.gpDone = false;
    if (arenaMode) setupBalloonBattle();
    if (!arenaMode && !G.multi) {
      G.ghostRec = { list: [], hz: GHOST_HZ, key: ghostKeyFor(course.id, LAPS) };
      if (G.playMode === 'ghost') setupGhostPlayback(course.id);
    }

    // ---- 미니맵 ----
    buildMinimapBase(course);
    G.mapBuilt = true;

    // ---- HUD 초기화 ----
    $('chipIcon').textContent = course.icon;
    $('chipName').textContent = course.name;
    const modeChip = arenaMode ? '· 🎈 풍선 배틀' : (G.playMode === 'grandprix' ? (' · 🏆 ' + (G.gp ? (G.gp.step + 1) + '/4' : '그랑프리')) : (G.playMode === 'ghost' ? ' · 👻 타임 어택' : ''));
    $('chipNo').textContent = arenaMode ? modeChip : ('· ' + course.no + '코스' + (curCC() !== '100' ? ' · ' + curCC() + 'cc' : '') + (curMirror() ? ' · 🪞거울' : '') + modeChip);
    document.body.classList.toggle('neon', course.id === 'neon' || course.id === 'rainbow');
    document.body.classList.toggle('ice', course.id === 'ice');
    document.body.classList.toggle('bridge', course.id === 'bridge');
    document.body.classList.toggle('balloon-on', arenaMode);
    const bbS = $('bbStatus'), bbB = $('bbBoard');
    if (bbS) bbS.hidden = !arenaMode;
    if (bbB) bbB.hidden = !arenaMode;
    $('hud').hidden = false;
    $('select').hidden = true;
    $('podium').hidden = true;
    $('pausemenu').hidden = true;
    // ⛽ 엑셀 모드: 새 레이스는 페달을 뗀 상태로 시작 (누른 채로 시작하지 않게)
    G.keys.gas = false; G.touch.gas = false;
    const gp0 = $('btnGas'); if (gp0) gp0.classList.remove('on');
    updateSettingsUI();
    updateItemSlot();
    G.raceTime = 0; G.countdown = 3.9; G.countdownStep = 99; G.finishAt = 0;
    G.camShake = 0; G.gasCoast = 0;   // ⚡ 20270101m 관성 타이머 초기화
    G.finishRank = 0; G.finishTime = null; G.newBest = false; G.prevBest = arenaMode ? null : loadBest(course.id, LAPS);
    G.state = 'countdown';
    // 같이 달리기: 방장이 정한 절대 시작 시각(t0)에 맞춰 3·2·1·GO! (모두 거의 동시에 출발)
    if (G.multi && G.multi.t0) {
      G.countdown = U.clamp((G.multi.t0 - Date.now()) / 1000, 1.2, 12);
      G.countdownStep = 99;
    }
    const mchip = $('mpHudChip');
    if (mchip) {
      mchip.hidden = !G.multi;
      if (G.multi) {
        $('mpHudLabel').textContent = 'P' + (G.multi.slot + 1);
        $('mpHudCount').textContent = G.multi.roster.length + '명 · ' + LAPS + '바퀴';
      }
    }
    // 기울기 핸들: 레이스 시작마다 영점을 새로 잡는다 (카운트다운 동안 잡고 있는 각도로 계속 보정)
    if (TILT.recalibrate) TILT.recalibrate();

    // 초기 배치
    placeAllRacers(0, 0);
    if (G.ghost) placeGhost(0);
    updateCamera(0);
    theme.update(0, 0, G.camera.position);
    // 모드 안내 토스트
    if (arenaMode) showToast('🎈 풍선 배틀! 상대 풍선 3개를 터뜨려요!', 2100);
    else if (G.playMode === 'ghost') showToast(G.ghost ? ('👻 내 최고 기록 고스트와 대결! (' + U.fmtTime(G.ghost.rec.ms) + ')') : '👻 첫 주행! 이번 기록으로 내 고스트가 만들어져요', 2300);
    else if (G.playMode === 'grandprix' && G.gp) {
      const cup = CUPS.find(function (c) { return c.id === G.gp.cupId; });
      showToast('🏆 ' + (cup ? cup.emoji + ' ' + cup.name : '그랑프리') + ' ' + (G.gp.step + 1) + '/4 · ' + course.name, 1900);
    }
  }

  /* ---------- 코인/박스 ---------- */
  function buildPickups(course) {
    const K = window.KTRACK, L = K.L, HW = K.HALF_W;
    const MHW = K.minHW || HW;
    const scene = G.scene;
    const rng = U.mulberry32(1000 + (course.no || 5) * 97);
    const balloonMode = G.playMode === 'balloon';

    // 아이템 박스: 일반 코스 6줄 × 3개 · 🎈 풍선 아레나 8줄 × 4개 (넓은 광장 곳곳에)
    G.boxes = [];
    const rowFracs = balloonMode ? [0.05, 0.17, 0.29, 0.41, 0.53, 0.65, 0.77, 0.89] : [0.10, 0.26, 0.42, 0.58, 0.74, 0.90];
    const boxLats = balloonMode ? [-MHW * 0.62, -MHW * 0.21, MHW * 0.21, MHW * 0.62] : [-MHW * 0.60, 0, MHW * 0.60];
    rowFracs.forEach(function (f, ri) {
      boxLats.forEach(function (lat, ci) {
        G.boxes.push({ s: f * L, lat: lat, h: 1.08, phase: ri * 1.3 + ci * 0.7, active: true, respawn: 0 });
      });
    });
    const boxGeo = KART.itemBoxGeo();
    const boxTex = TX.itemFace(0);
    const isNight = course.id === 'neon' || course.id === 'rainbow' || course.id === 'lava';
    const boxMat = new T.MeshStandardMaterial({ map: boxTex, emissive: 0xffffff, emissiveMap: boxTex, emissiveIntensity: isNight ? 0.75 : 0.24, roughness: 0.25, metalness: 0.1 });
    const boxMesh = new T.InstancedMesh(boxGeo, boxMat, G.boxes.length);
    boxMesh.frustumCulled = false;
    boxMesh.castShadow = true;
    scene.add(boxMesh);
    G.boxMesh = boxMesh;

    // 코인: 줄지어 5개씩 (🎈 풍선 배틀 아레나에는 코인 없음)
    G.coins = [];
    const nRows = balloonMode ? 0 : Math.max(10, Math.round(L / 26));
    for (let i = 0; i < nRows; i++) {
      const baseS = L * ((i + 0.35) / nRows) + rng() * 4;
      // 아이템 박스 줄과 겹치지 않게
      let clash = false;
      rowFracs.forEach(function (f) { if (Math.abs(K.delta(baseS, f * L)) < 6) clash = true; });
      if (clash) continue;
      const baseLat = (rng() * 2 - 1) * MHW * 0.42;
      const n = 5;
      for (let k = 0; k < n; k++) {
        const s = baseS + k * 2.3;
        const lat = U.clamp(baseLat + Math.sin(k * 0.95 + i) * MHW * 0.22, -MHW * 0.78, MHW * 0.78);
        G.coins.push({ s: s % L, lat: lat, h: 0.95, phase: rng() * 6.28, active: true, respawn: 0, vx: 0 });
      }
    }
    const coinGeo = KART.coinGeo();
    const coinTex = KART.coinTex();
    const coinMat = new T.MeshStandardMaterial({ map: coinTex, metalness: 0.75, roughness: 0.25, emissive: 0xffffff, emissiveMap: coinTex, emissiveIntensity: isNight ? 0.7 : 0.32, envMapIntensity: 1.2 });
    const coinMesh = new T.InstancedMesh(coinGeo, coinMat, Math.max(1, G.coins.length));
    coinMesh.frustumCulled = false;
    coinMesh.castShadow = false;
    coinMesh.count = G.coins.length;
    scene.add(coinMesh);
    G.coinMesh = coinMesh;
    // 코인 글로우 (Points 1드로우)
    const gg = new T.BufferGeometry();
    gg.setAttribute('position', new T.BufferAttribute(new Float32Array(Math.max(1, G.coins.length) * 3), 3));
    const gm = new T.PointsMaterial({ map: U.glowTexture([255, 215, 90], null, 2.2), color: 0xffd24a, size: 1.25, sizeAttenuation: true, transparent: true, opacity: course.id === 'neon' ? 0.65 : 0.36, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const coinGlow = new T.Points(gg, gm);
    coinGlow.frustumCulled = false; coinGlow.renderOrder = 4;
    coinGlow.visible = G.coins.length > 0;
    scene.add(coinGlow);
    G.coinGlow = coinGlow;
  }

  function buildSparks(scene) {
    const COUNT = 40;
    const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) { pos[i * 3 + 1] = -999; col[i * 3] = 1; col[i * 3 + 1] = 0.8; col[i * 3 + 2] = 0.3; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.PointsMaterial({ map: U.glowTexture([255, 255, 255], null, 2.0), size: 0.42, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false; pts.renderOrder = 9;
    scene.add(pts);
    G.sparks = { pts: pts, geo: g, count: COUNT };
  }
  function updateSparks(t, dt) {
    const p = G.player, sp = G.sparks;
    if (!sp) return;
    const arr = sp.geo.attributes.position.array, col = sp.geo.attributes.color.array;
    const active = p && p.drift.on && p.drift.stage >= 1 && G.state !== 'finished';
    if (!active) {
      for (let i = 0; i < sp.count; i++) arr[i * 3 + 1] = -999;
      sp.geo.attributes.position.needsUpdate = true;
      return;
    }
    const K = window.KTRACK;
    const fr = K.getFrameTo(p.s, _spFr);                       // ⚡ 20270101m 할당 0
    const bx0 = fr.p.x + fr.r.x * p.lat, by0 = fr.p.y + fr.r.y * p.lat, bz0 = fr.p.z + fr.r.z * p.lat;
    const stage2 = p.drift.stage >= 2;
    for (let i = 0; i < sp.count; i++) {
      const side = i % 2 ? 1 : -1;
      const back = 0.9 + Math.random() * 0.7;
      const spread = (Math.random() - 0.5) * 0.5;
      const hgt = 0.15 + Math.random() * 0.55;
      const latO = side * 0.72 + spread;
      arr[i * 3] = bx0 + -back * fr.t.x + latO * fr.r.x + hgt * fr.u.x;
      arr[i * 3 + 1] = by0 + -back * fr.t.y + latO * fr.r.y + hgt * fr.u.y;
      arr[i * 3 + 2] = bz0 + -back * fr.t.z + latO * fr.r.z + hgt * fr.u.z;
      if (stage2) {
        if (i % 3 === 0) { col[i * 3] = 1; col[i * 3 + 1] = 0.35; col[i * 3 + 2] = 0.85; }
        else { col[i * 3] = 1; col[i * 3 + 1] = 0.62; col[i * 3 + 2] = 0.2; }
      } else {
        col[i * 3] = 0.35; col[i * 3 + 1] = 0.8; col[i * 3 + 2] = 1;
      }
    }
    sp.geo.attributes.position.needsUpdate = true;
    sp.geo.attributes.color.needsUpdate = true;
  }

  /* ============================================================
     입력
     ============================================================ */
  function bindInput() {
    window.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if ($('mpModal') && !$('mpModal').hidden) return;   // 같이 달리기 창이 열려 있으면 게임 키는 잠금
      const k = e.key;
      const isSpace = (k === ' ' || e.code === 'Space');
      // ⛽ 엑셀 모드: ArrowUp / W / Space = 🚀 엑셀 페달 (Space 는 엑셀 모드 ON + 레이스/카운트다운 때만 페달, OFF 면 기존처럼 아이템)
      if (k === 'ArrowUp' || k === 'w' || k === 'W' || (isSpace && G.gas && (G.state === 'racing' || G.state === 'countdown'))) {
        G.keys.gas = true; e.preventDefault();
      }
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { G.keys.left = true; e.preventDefault(); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { G.keys.right = true; e.preventDefault(); }
      else if (k === 'Shift' || k === 'x' || k === 'X') { G.keys.drift = true; e.preventDefault(); }
      else if (isSpace || k === 'Enter' || k === 'e' || k === 'E') {
        if (G.state === 'racing') { usePlayerItem(); e.preventDefault(); }
        else if (G.state === 'select') { startRaceFromUI(); e.preventDefault(); }
        else if (G.state === 'finished') { e.preventDefault(); }
      } else if (k === 'Escape' || k === 'p' || k === 'P') {
        if (G.state === 'racing') pauseRace(); else if (G.state === 'paused') resumeRace();
      }
    });
    window.addEventListener('keyup', function (e) {
      const k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ' || e.code === 'Space') G.keys.gas = false;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') G.keys.left = false;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') G.keys.right = false;
      else if (k === 'Shift' || k === 'x' || k === 'X') G.keys.drift = false;
    });
    window.addEventListener('blur', function () {
      G.keys.left = false; G.keys.right = false; G.keys.drift = false; G.keys.gas = false;
      G.touch.left = false; G.touch.right = false; G.touch.drift = false; G.touch.gas = false;
      const gp = $('btnGas'); if (gp) gp.classList.remove('on');
    });
    function hold(el, prop, obj) {
      if (!el) return;
      const set = function (v) { obj[prop] = v; el.classList.toggle('on', v); };
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* */ } set(true); AUDIO.resume(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { el.addEventListener(ev, function () { set(false); }); });
    }
    hold($('btnL'), 'left', G.touch);
    hold($('btnR'), 'right', G.touch);
    hold($('btnDrift'), 'drift', G.touch);
    const bi = $('btnItem');
    if (bi) {
      bi.addEventListener('pointerdown', function (e) { e.preventDefault(); bi.classList.add('on'); usePlayerItem(); setTimeout(function () { bi.classList.remove('on'); }, 140); });
      ['pointerup', 'pointercancel'].forEach(function (ev) { bi.addEventListener(ev, function () { bi.classList.remove('on'); }); });
    }
    // ⛽ 20270101j 🚀 엑셀 페달: 누르고 있는 동안만 G.touch.gas = true (pointer + touch 둘 다 지원)
    (function bindGasPedal() {
      const ped = $('btnGas');
      if (!ped) return;
      const set = function (v) {
        if (v && !G.gas) return;                 // 엑셀 모드 OFF면 동작하지 않음
        G.touch.gas = !!v;
        ped.classList.toggle('on', !!v);
        if (v) AUDIO.resume();
      };
      ped.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { ped.setPointerCapture(e.pointerId); } catch (err) { /* */ }
        set(true);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(function (ev) {
        ped.addEventListener(ev, function () { set(false); });
      });
      ped.addEventListener('touchstart', function (e) { e.preventDefault(); set(true); }, { passive: false });
      ['touchend', 'touchcancel'].forEach(function (ev) {
        ped.addEventListener(ev, function () { set(false); });
      });
    })();
    window.addEventListener('pointerdown', function () { AUDIO.resume(); }, { passive: true });
  }

  /* ============================================================
     아이템
     ============================================================ */
  function rollItem(rank) {
    // 🎈 풍선 배틀: 물풍선 · 바나나 · 버섯(터보)만 나와요
    if (G.playMode === 'balloon') {
      const rr = Math.random();
      return rr < 0.56 ? 'balloon' : (rr < 0.80 ? 'banana' : 'mushroom');
    }
    // 아이템 규칙: 바나나만 / 버섯(터보)만 — 일반이면 기존 확률 그대로
    const rule = curItemRule();
    if (rule === 'banana') return 'banana';
    if (rule === 'mushroom') return 'mushroom';
    const w = ITEM_WEIGHTS[U.clamp(rank, 1, 4)];
    let total = 0;
    ITEM_IDS.forEach(function (id) { total += w[id]; });
    let r = Math.random() * total;
    for (let i = 0; i < ITEM_IDS.length; i++) {
      r -= w[ITEM_IDS[i]];
      if (r <= 0) return ITEM_IDS[i];
    }
    return 'balloon';
  }
  function giveItem(r, id, silent) {
    if (r.item) return false;
    r.item = id;
    if (r.isPlayer) {
      updateItemSlot();
      if (!silent) { showToast(ITEMS[id].toast, 1180); AUDIO.itemGet(); }
    }
    return true;
  }
  function updateItemSlot() {
    const p = G.player;
    const slot = $('itemSlot'), nm = $('itemName');
    if (!slot) return;
    if (p && p.item) {
      slot.innerHTML = '<span class="ic">' + ITEMS[p.item].svg + '</span>';
      slot.style.borderColor = ITEMS[p.item].color;
      nm.textContent = ITEMS[p.item].name;
      $('btnItem').classList.add('ready');
    } else {
      slot.innerHTML = '<span class="ic q">?</span>';
      slot.style.borderColor = 'rgba(255,255,255,0.45)';
      nm.textContent = '아이템';
      $('btnItem').classList.remove('ready');
    }
  }
  function usePlayerItem() {
    const p = G.player;
    if (!p || G.state !== 'racing' || !p.item) return;
    if (p.bb && p.bb.out) return;   // 🎈 풍선 배틀에서 탈락하면 아이템을 쓸 수 없어요
    const id = p.item;
    p.item = null;
    // ⚡ 20270101m — ⛽ 엑셀 모드 ON: 아이템을 탭한 순간 0.9초 동안 속도 유지(관성) — 엑셀에서 손을 잠깐 떼도 감속하지 않는다
    if (G.gas) G.gasCoast = 0.9;
    updateItemSlot();
    AUDIO.itemUse();
    if (id === 'star') {
      p.star = 5.0; p.invuln = 5.0;
      AUDIO.star();
      showToast('무적 스타! 5초 동안 최고 속도 질주!', 1180);
    } else if (id === 'mushroom') {
      p.mega = 4.0; p.boost = 4.0; p.boostPow = 1.42; AUDIO.boost();
      showToast('대왕 버섯! 엄청난 터보!', 1180);
    } else if (id === 'magnet') {
      p.magnet = 6.5;
      showToast('코인 자석! 코인이 따라와요!', 1180);
    } else if (id === 'banana') {
      spawnBalloon(p, 'banana');
      showToast('바나나! 앞차에게 휙 던져요!', 1180);
      AUDIO.boost();
    } else if (id === 'balloon') {
      spawnBalloon(p, 'balloon');
      showToast('물풍선! 앞차에게 던져요!', 1180);
    }
  }

  /* 물풍선·바나나 발사체 (여러 카트가 동시에 던질 수 있는 풀)
     - 일반 레이스: 플레이어가 앞차에게 던짐 (기존과 동일)
     - 🎈 풍선 배틀: 모든 카트(플레이어·AI·멀티)가 서로 던져 맞히면 상대 풍선이 팡! */
  function getProjSlot() {
    if (!G.projectiles) G.projectiles = [];
    let pr = null;
    for (let i = 0; i < G.projectiles.length; i++) { if (!G.projectiles[i].active) { pr = G.projectiles[i]; break; } }
    if (!pr) {
      if (G.projectiles.length >= 10) return null;
      const g = new T.Group();
      const ball = new T.Mesh(new T.SphereGeometry(0.34, 14, 10), new T.MeshPhysicalMaterial({ color: 0x4fc3ff, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.88, clearcoat: 1 }));
      ball.castShadow = true;
      g.add(ball);
      const ring = new T.Mesh(new T.RingGeometry(0.5, 0.72, 20), new T.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.visible = false;
      g.add(ring);
      g.visible = false;
      G.scene.add(g);
      pr = { group: g, ball: ball, ring: ring, active: false, owner: null, homing: null };
      G.projectiles.push(pr);
    }
    return pr;
  }
  function arenaTarget(r, maxD) {
    // 🎈 풍선 배틀: 원형 광장에서 나와 가장 가까운(원형 거리) 탈락 안 한 상대
    const K = window.KTRACK;
    let best = null, bestD = 1e9;
    for (let i = 0; i < G.racers.length; i++) {
      const rv = G.racers[i];
      if (rv === r || !rv.bb || rv.bb.out) continue;
      const d = Math.abs(K.delta(rv.s, r.s));
      if (d < maxD && d < bestD) { bestD = d; best = rv; }
    }
    return best;
  }
  function spawnBalloon(r, kind) {
    if (!G.scene) return;
    const pr = getProjSlot(); if (!pr) return;
    G.projectile = pr;   // (호환용) 가장 최근에 던진 발사체
    const K = window.KTRACK;
    const arena = G.playMode === 'balloon';
    pr.owner = r;
    pr.kind = kind === 'banana' ? 'banana' : 'balloon';
    if (pr.kind === 'banana') {
      pr.ball.material.color.setHex(0xffd83a); pr.ring.material.color.setHex(0xfff0a0);
      pr.ball.scale.set(1.15, 0.66, 0.82);   // 길쭉한 노란 바나나!
    } else {
      pr.ball.material.color.setHex(0x4fc3ff); pr.ring.material.color.setHex(0x9fe6ff);
      pr.ball.scale.set(1, 1, 1);
    }
    pr.active = true; pr.t = 0; pr.exploded = false; pr.ringT = 0;
    pr.ring.visible = false;
    let tx = r.lat * 0.85, homing = null;
    if (arena) {
      // 🎈 풍선 배틀: 원형 광장에서 가장 가까운 상대를 겨냥 (유도 물풍선)
      homing = arenaTarget(r, K.L * 0.5);
      if (homing) tx = homing.lat;
      pr.aimOff = (r.ai && homing) ? (Math.random() * 2 - 1) * 4.4 : 0;   // AI 는 조준이 조금 빗나가요
      pr.dur = 1.25;
      pr.s0 = r.s + 2.6; pr.s = pr.s0;
      pr.speed = Math.max(22, r.v + 8);
    } else {
      pr.aimOff = 0;
      let bestD = 1e9;
      G.rivals.forEach(function (rv) {
        const d = K.delta(rv.s, r.s);
        if (d > 1 && d < 34 && Math.abs(rv.lat - tx) < 5.5 && Math.abs(rv.lat - tx) < bestD) { bestD = Math.abs(rv.lat - tx); tx = rv.lat; homing = rv; }
      });
      if (homing) {
        pr.dur = 1.05;
        pr.s0 = r.s + 2.6;
        pr.s = pr.s0;
        pr.speed = Math.max(20, r.v + 4);
      } else {
        pr.dur = 1.15;
        pr.s0 = r.s + 2.6;
        pr.s = pr.s0;
        pr.speed = Math.max(24, r.v + 12);
      }
    }
    pr.homing = homing;
    pr.lat0 = pr.lat = r.lat * 0.85;
    pr.targetLat = U.clamp(tx + (pr.aimOff || 0), -K.HALF_W + 0.6, K.HALF_W - 0.6);
    pr.ball.visible = true;
    pr.group.visible = true;
  }
  function updateProjectile(dt) {
    const list = G.projectiles || [];
    if (!list.length) return;
    const K = window.KTRACK;
    for (let pi = 0; pi < list.length; pi++) {
      const pr = list[pi];
      if (!pr.active) continue;
      if (!pr.exploded) {
        pr.t += dt;
        const u = U.clamp(pr.t / pr.dur, 0, 1);
        if (pr.homing) {
          const h = pr.homing;
          const wantS = h.s + 0.6;   // 대상 바로 앞에서 터뜨림
          pr.s += K.delta(wantS, pr.s) * Math.min(1, dt * 4.2) + (h.v + 4) * dt;
          const hl = U.clamp(h.lat, -K.HALF_W + 0.6, K.HALF_W - 0.6);
          pr.targetLat += (hl + (pr.aimOff || 0) - pr.targetLat) * Math.min(1, dt * 6.0);
          // 명중 판정 (🎈 풍선 배틀은 광장이 넓어 판정을 조금 더 후하게)
          const hitLat = G.playMode === 'balloon' ? 2.4 : 1.8;
          if (pr.t > 0.25 && Math.abs(K.delta(h.s, pr.s)) < 1.9 && Math.abs(h.lat - pr.lat) < hitLat) { explodeBalloon(pr); continue; }
        } else {
          pr.s += pr.speed * dt;
        }
        pr.lat = U.lerp(pr.lat0, pr.targetLat, U.smoothstep(0, 0.75, u));
        const fr = K.getFrameTo(pr.s, _prFr);                    // ⚡ 20270101m 할당 0
        const hgt = 0.95 + Math.sin(u * Math.PI) * 2.3;
        pr.group.position.copy(fr.p).addScaledVector(fr.r, pr.lat).addScaledVector(fr.u, hgt);
        pr.ball.rotation.x += dt * 9; pr.ball.rotation.z += dt * 6;
        if (pr.t >= pr.dur) explodeBalloon(pr);
      } else {
        pr.ringT += dt;
        const k = pr.ringT / 0.55;
        if (k >= 1) { pr.active = false; pr.group.visible = false; continue; }
        pr.ball.visible = false;
        pr.ring.visible = true;
        pr.ring.scale.setScalar(1 + k * 5.5);
        pr.ring.material.opacity = 0.9 * (1 - k) * (1 - k);
      }
    }
  }
  function explodeBalloon(pr) {
    const K = window.KTRACK;
    pr.exploded = true; pr.ringT = 0;
    const fr = K.getFrameTo(pr.s, _prFr);                      // ⚡ 20270101m 할당 0
    pr.group.position.copy(fr.p).addScaledVector(fr.r, pr.lat).addScaledVector(fr.u, 0.12);
    AUDIO.splash();
    const owner = pr.owner;
    if (G.playMode === 'balloon') {
      // 🎈 풍선 배틀: 반경 안의 다른 카트들의 풍선을 팡! (맞힌 만큼 득점)
      let hitAny = 0;
      for (let i = 0; i < G.racers.length; i++) {
        const rv = G.racers[i];
        if (rv === owner || !rv.bb || rv.bb.out) continue;
        if (Math.abs(K.delta(rv.s, pr.s)) < 2.5 && Math.abs(rv.lat - pr.lat) < 2.2) {
          if (rv.star > 0) continue;             // 무적 스타는 풍선이 터지지 않아요
          if (popBalloon(rv, owner)) hitAny++;
        }
      }
      if (hitAny && owner && owner.isPlayer) {
        showToast('명중! 풍선 팡! 🎈💥 +' + hitAny + '점', 1050);
        G.camShake = Math.max(G.camShake, 0.25);
      } else if (hitAny) {
        G.camShake = Math.max(G.camShake, 0.18);
      }
      return;
    }
    let hit = 0;
    G.rivals.forEach(function (rv) {
      if (Math.abs(K.delta(rv.s, pr.s)) < 3.6 && Math.abs(rv.lat - pr.lat) < 3.2) {
        rv.spinOut = 1.5; rv.v *= 0.42; rv.drift.on = false; rv.drift.charge = 0; rv.drift.stage = 0; hit++;
      }
    });
    if (hit && G.player) { showToast('물풍선 명중! 💥', 1100); G.camShake = Math.max(G.camShake, 0.25); }
  }

  /* ============================================================
     시뮬레이션
     ============================================================ */
  function steerValue(r, dt) {
    const K = window.KTRACK;
    let raw = 0;
    if (r.isPlayer) {
      const k = (G.keys.right || G.touch.right ? 1 : 0) - (G.keys.left || G.touch.left ? 1 : 0);
      raw = k + TILT.steer();
      raw = U.clamp(raw, -1, 1);
      const rate = 9 * G.course.grip;
      r.steerSm += (raw - r.steerSm) * Math.min(1, dt * rate);
      return r.steerSm;
    }
    return r.ai ? U.clamp(r.ai.turn || 0, -1, 1) : 0;
  }

  function stepPlayer(r, dt) {
    const course = G.course, K = window.KTRACK, HW = K.hwAt ? K.hwAt(r.s) : K.HALF_W;
    const st = r.stats;
    r.prevS = r.s;
    const smartNow = G.smart || G.playMode === 'balloon';   // 🎈 풍선 아레나에서는 핸들이 길을 부드럽게 따라가요
    const input = steerValue(r, dt);
    const driftHeld = (G.keys.drift || G.touch.drift) && !r.air;
    const grip = course.grip;

    // 타이머 감소
    if (r.boost > 0) r.boost = Math.max(0, r.boost - dt);
    if (r.star > 0) { r.star = Math.max(0, r.star - dt); r.invuln = Math.max(r.invuln, r.star); }
    if (r.magnet > 0) r.magnet = Math.max(0, r.magnet - dt);
    if (r.mega > 0) r.mega = Math.max(0, r.mega - dt);
    if (r.invuln > 0 && r.star <= 0) r.invuln = Math.max(0, r.invuln - dt);
    if (r.spinOut > 0) {
      r.spinOut -= dt;
      r.v *= Math.max(0, 1 - 2.0 * dt);
      r.drift.on = false; r.drift.charge = 0; r.drift.stage = 0;
      return;
    }

    // 속도 (속도 클래스 cc · 타이어 보너스 반영)
    const baseTop = BASE_TOP * course.topMul * st.top * (r.ccMul || 1) * ((r.tireBonus && r.tireBonus.top) || 1);
    let target = baseTop;
    let boosting = false;
    if (r.boost > 0) { target *= r.boostPow * (0.92 + (st.boost - 1) * 0.8 + (st.boost - 1) * 0.2); boosting = true; }
    if (r.star > 0) { target *= 1.22; boosting = true; }

    // 드리프트 시작/유지
    const dr = r.drift;
    if (!dr.on) {
      if (driftHeld && !r.air && Math.abs(input) > 0.3 && r.v > 11 && r.spinOut <= 0) {
        dr.on = true; dr.dir = input > 0 ? 1 : -1; dr.charge = 0; dr.stage = 0;
        dr.tickT = 0;
      }
    } else if (!driftHeld) {
      // 릴리스 → 미니 터보
      if (dr.stage >= 1) {
        r.boost = Math.max(r.boost, dr.stage >= 2 ? 1.55 : 0.9);
        r.boostPow = dr.stage >= 2 ? 1.36 * (0.94 + st.boost * 0.06) : 1.24 * (0.94 + st.boost * 0.06);
        AUDIO.boost();
        G.camShake = Math.max(G.camShake, 0.12);
      }
      dr.on = false; dr.charge = 0; dr.stage = 0; dr.dir = 0;
    }
    if (dr.on) {
      const kappaB = Math.abs(K.kappaAt(r.s));                 // ⚡ 20270101m 할당 0
      dr.charge += dt * (1.15 + Math.min(0.5, kappaB * 1.8)) * (st.charge || 1) * course.driftMul * 1.05;
      const stage = dr.charge >= 1.75 ? 2 : (dr.charge >= 0.72 ? 1 : 0);
      if (stage > dr.stage) { dr.stage = stage; AUDIO.driftStage(stage); }
      dr.tickT = (dr.tickT || 0) + dt;
      if (dr.tickT > 0.13) { dr.tickT = 0; AUDIO.driftTick(); }
      // 드리프트 중 살짝 감속
      target *= 0.985;
    }

    // 오프로드 / 벽
    const wall = HW + 0.55;
    const edge = Math.abs(r.lat);
    if (edge > HW - 0.45) {
      const offMin = (r.tireBonus && r.tireBonus.offroad) || 0.55;   // 몬스터 타이어는 오프로드 감속이 적다
      target *= U.lerp(1.0, offMin, U.clamp((edge - (HW - 0.45)) / 0.9, 0, 1));
    }

    // 🛞 스마트 핸들 OFF + 손을 놓음(input 0): 중심선 복원력을 대폭 낮춘다(아래 gripRate)
    const handsOff = !smartNow && !r.air && !dr.on && Math.abs(input) < 0.05;

    // 🛞 스마트 핸들 OFF: 가드레일을 긁거나 붙어 있는 동안엔 최고 속도를 아주 낮게 제한한다 (벽 타고 70km/h 완주 금지!)
    //   벽에 한 번 붙으면(r.wallSlow) 플레이어가 반대 방향으로 핸들을 꺾어 도로 안쪽으로 복귀(inwardSteer)할 때까지
    //   그대로 느린 채로 남고, 안쪽으로 꺾는 순간 즉시 풀려 시원하게 재가속된다!
    if (!smartNow && !r.air) {
      const side = r.lat >= 0 ? 1 : -1;
      const inwardSteer = input * side < -0.12;       // 도로 안쪽으로 핸들 꺾음
      const inwardMove = r.latV * side < -1.2;        // 이미 안쪽으로 빠져나가는 중
      if (inwardSteer || inwardMove) r.wallSlow = false;
      else if (edge >= wall - WALL_ZONE) r.wallSlow = true;
      if (r.wallSlow) target = Math.min(target, WALL_SCRAPE_TOP);
    } else if (r.wallSlow) {
      r.wallSlow = false;
    }

    // 가속/감속
    // ⛽ 20270101j 엑셀 모드: 🚀 엑셀 페달을 누르고 있을 때만 가속(기존 수식 그대로) · 떼면 브레이크처럼 0 km/h까지 정지!
    //   엑셀 모드 OFF 면 기존 자동 가속 물리 100% 그대로
    const gasHeld = !!(G.keys.gas || G.touch.gas);
    // ⚡ 20270101m — 아이템 탭 직후 0.9초 관성(G.gasCoast): 엑셀에서 손을 떨 때도 현재 속도 그대로 유지
    if (G.gasCoast > 0) G.gasCoast = Math.max(0, G.gasCoast - dt);
    const gasCoast = !!G.gas && G.gasCoast > 0 && !gasHeld;
    const gasBrake = !!G.gas && !gasHeld && !gasCoast;
    if (gasBrake) {
      // 브레이크: dv/dt = -(GAS_BRAKE_A + GAS_BRAKE_K * v) — 최고 속도에서도 약 1.2~1.5초 안에 0 km/h (부드럽지만 확실하게)
      r.v = Math.max(0, r.v - (GAS_BRAKE_A + GAS_BRAKE_K * r.v) * dt);
      if (r.v < GAS_STOP_EPS) r.v = 0;
    } else if (gasCoast) {
      // 0.9초 관성 유지: 가속도 감속도 없이 현재 속도 그대로 (0.9초 뒤에도 안 누르면 정상 감속→정지)
      if (G.state === 'countdown') r.v = 0;
    } else {
      const accel = 12.5 * st.accel * ((r.tireBonus && r.tireBonus.accel) || 1) * (boosting ? 2.2 : 1.0) * (r.v < target ? 1 : 0.9);
      if (r.v < target) r.v = Math.min(target, r.v + accel * dt);
      else r.v += (target - r.v) * Math.min(1, dt * (boosting ? 1.8 : 2.4));
    }
    if (G.state === 'countdown') r.v = 0;

    // 옆 이동
    const maxLatV = 8.4 * st.steer * grip;
    let latTargetV;
    if (dr.on) {
      // 드리프트: 진행 방향으로 미끄러지며, 조종으로 키우거나 줄인다
      latTargetV = dr.dir * 6.4 * st.steer + input * 5.0 * st.steer;
    } else {
      latTargetV = input * maxLatV;
    }
    // 🛞 스마트 핸들 OFF + 손을 놓음(input 0): 중심선 복원력을 대폭 낮춰 커브 원심력에 진짜로 바깥으로 밀려나게!
    //    (핸들/키를 실제로 꺾으면 input !== 0 → 기존 11.5 그대로 민첩하게 반응)
    let gripRate = 11.5 * grip * (dr.on ? 0.8 : 1.0);
    if (handsOff) gripRate = Math.max(0.9, HANDOFF_GRIP * grip);
    if (r.air) { latTargetV = input * maxLatV * 0.4; gripRate = 3.0; }
    // ⛽ 엑셀 모드 + 페달을 뗀 채 완전히 멈춰 있으면: 제자리 정지 (기울기/핸들 미세 입력으로도 옆으로 밀리지 않게)
    if (gasBrake && r.v <= 0) { latTargetV = 0; r.latV = 0; }
    r.latV += (latTargetV - r.latV) * Math.min(1, dt * gripRate);
    // 코너 원심력: 스마트 핸들 OFF(기본 = 직접 운전)면 모든 코스에서 커브 바깥으로 밀린다!
    //  - 손을 놓으면 원심력 2배 → 커브에서 바깥 가드레일로 확 밀려 쿵! (town 은 기존 cornerPush 8 유지)
    //  - 스마트 핸들 ON(어린이 보조)이면 원심력 0 → 중심선을 부드럽게 따라 완주
    if (!smartNow && !r.air) {
      const pushC = (course.cornerPush || course.steerPush || 4.0) * (handsOff ? HANDOFF_PUSH : 1.0);
      const kp = K.kappaAt(r.s);                               // ⚡ 20270101m 할당 0
      r.latV -= kp * r.v * pushC * dt;
    }
    r.lat += r.latV * dt;

    // 벽 충돌
    if (r.wallHitCd > 0) r.wallHitCd = Math.max(0, r.wallHitCd - dt);
    if (Math.abs(r.lat) > wall) {
      const side = r.lat >= 0 ? 1 : -1;
      const impact = Math.abs(r.latV);
      r.lat = side * wall;
      if (!smartNow) {
        // 🛞 스마트 핸들 OFF: 벽에 쿵! — 충격이 크면 확실히 감속(최대 ~18 km/h)하고 거의 멈춘다
        if (impact > 1.5 && !(r.wallHitCd > 0)) {
          r.wallHitCd = 0.6;
          r.v = Math.min(r.v * 0.35, WALL_HIT_VMAX);
          G.camShake = Math.max(G.camShake, 0.45);
          AUDIO.crash();
          if (dr.on) { dr.on = false; dr.charge = 0; dr.stage = 0; dr.dir = 0; }
          showToast('쿵! 벽에 부딪혔어요', 900);
          r.wallHits = (r.wallHits || 0) + 1;
        }
        // 벽에 딱 붙어 거의 튕겨나오지 않게(손을 놓으면 벽에 붙어 느려진 채로 남는다)
        r.latV = -r.latV * 0.05;
      } else {
        // 스마트 핸들 ON(어린이 보조): 기존 그대로 — 약한 충돌은 그냥 스치고 지나간다
        if (impact > 2.2) {
          r.v *= 0.72;
          G.camShake = Math.max(G.camShake, 0.3);
          AUDIO.crash();
          if (dr.on) { dr.on = false; dr.charge = 0; dr.stage = 0; dr.dir = 0; }
          showToast('쿵! 벽에 부딪혔어요', 800);
        }
        r.latV = -r.latV * 0.25;
      }
    }

    // 앞으로 이동 + 랩
    advance(r, dt);
  }

  function advance(r, dt) {
    const K = window.KTRACK, L = K.L;
    r.s += r.v * dt;
    r.wheelSpin += r.v * dt;
    if (r.s >= L) {
      r.s -= L;
      r.lapsDone++;
      if (r.isPlayer) {
        if (r.finished) { /* 결승 후 주행 */ }
        else if (G.playMode === 'balloon') { /* 🎈 풍선 배틀은 랩 대신 제한 시간으로 끝나요 */ }
        else if (r.lapsDone >= LAPS) {
          finishPlayer(r);
        } else if (r.lapsDone >= 1) {
          AUDIO.lap();
          if (r.lapsDone + 1 === LAPS) showToast('마지막 랩! 🏁', 1300);
          else showToast((r.lapsDone + 1) + '랩 시작! (LAP ' + (r.lapsDone + 1) + '/' + LAPS + ')', 1000);
        }
      } else if (G.playMode !== 'balloon' && r.lapsDone >= LAPS && !r.finished) {
        r.finished = true; r.finishTime = G.raceTime;
      }
    }
    r.progress = (r.lapsDone + 1) * L + r.s - L; // 시작선 뒤 출발 → 초기 progress≈음수
  }

  function stepRival(r, dt) {
    const course = G.course, K = window.KTRACK, HW = K.hwAt ? K.hwAt(r.s) : K.HALF_W;
    r.prevS = r.s;
    if (r.bb && r.bb.out) {   // 🎈 풍선을 다 잃고 탈락한 카트는 천천히 멈춰요
      r.v += (0 - r.v) * Math.min(1, dt * 1.6);
      r.latV *= 0.9; r.lat += r.latV * dt; r.lat = U.clamp(r.lat, -HW - 0.35, HW + 0.35);
      advance(r, dt); return;
    }
    if (r.finished) { r.v += (16 - r.v) * Math.min(1, dt * 1.5); r.latV *= 0.95; r.lat += r.latV * dt; advance(r, dt); return; }
    if (r.spinOut > 0) {
      r.spinOut -= dt; r.v *= Math.max(0, 1 - 2.2 * dt);
      r.latV *= 0.9; r.lat += r.latV * dt;
      advance(r, dt); return;
    }
    const ai = r.ai;
    ai.phase += dt * ai.weave;
    ai.burstCd -= dt;
    if (ai.burstCd <= 0 && Math.random() < dt * 0.4) { ai.burst = 1.2; ai.burstCd = 5 + Math.random() * 6; }
    if (ai.burst > 0) ai.burst -= dt;

    // 차선 유지 + 다가오는 발판·점프대를 향해 조준 (라이벌도 램프를 탄다!)
    let targetLat = ai.base + Math.sin(ai.phase) * ai.amp;
    const GG = K.gadgets;
    if (GG && !r.air) {
      let aim = null, aimD = 1e9;
      for (let k = 0; k < GG.ramps.length; k++) {
        const d = K.delta(GG.ramps[k].s, r.s);
        if (d > 1.0 && d < 30 && d < aimD) { aimD = d; aim = GG.ramps[k].lat; }
      }
      for (let k = 0; k < GG.pads.length; k++) {
        const d = K.delta(GG.pads[k].s - GG.pads[k].len * 0.5, r.s);
        if (d > 1.0 && d < 22 && d < aimD) { aimD = d; aim = GG.pads[k].lat; }
      }
      if (aim != null) targetLat = aim;
    }
    targetLat = U.clamp(targetLat, -HW + 1.0, HW - 1.0);
    const wantV = r.air ? 0 : U.clamp((targetLat - r.lat) * 3.2, -8.5, 8.5);
    r.latV += (wantV - r.latV) * Math.min(1, dt * (r.air ? 2.0 : 5.0) * course.grip);
    r.lat += r.latV * dt;
    r.lat = U.clamp(r.lat, -HW - 0.35, HW + 0.35);
    ai.turn = U.clamp(r.latV / 7, -1, 1);
    if (r.boost > 0) r.boost = Math.max(0, r.boost - dt);

    // 속도: 기본 실력 + 러버밴딩 + 간헐 부스트 (+ 발판/점프대 부스트)
    const p = G.player;
    const gap = r.progress - p.progress;
    const band = U.clamp(1 - gap / 420, 0.955, 1.045); // 뒤에 있으면 조금 빠르게
    let target = BASE_TOP * r.topMul * band * (r.ccMul || 1) * (1 + Math.sin(ai.phase * 1.7) * 0.012);
    if (ai.burst > 0) target *= 1.2;
    if (r.boost > 0) target *= r.boostPow;
    // 커브 구간 감속 보정 (뱅크/곡률)
    const kappa = Math.abs(K.kappaAt(r.s));                    // ⚡ 20270101m 할당 0
    if (kappa > 0.06) target *= U.lerp(1.0, 0.9, U.clamp((kappa - 0.06) / 0.1, 0, 1));
    if (G.playMode !== 'balloon' && r.lapsDone >= LAPS) target = 16;
    const accel = (r.v < target ? 11 * r.accelMul : 16);
    r.v += (target - r.v) * Math.min(1, dt * (r.v < target ? 1.4 : 2.2));
    r.steerSm += (U.clamp(r.latV / 7, -1, 1) - r.steerSm) * Math.min(1, dt * 8);
    if (G.playMode === 'balloon' && r.bb && !r.bb.out) stepAiBalloon(r, dt);
    advance(r, dt);
  }

  function finishPlayer(r) {
    r.finished = true; r.finishTime = G.raceTime; r.lapsDone = LAPS;
    G.state = 'finished'; G.finishAt = 0;
    // 최종 순위 확정
    G.finishTime = G.raceTime;
    rankAll(true);
    G.finishRank = r.rank;
    const prev = G.prevBest;
    const nowMs = Math.round(G.raceTime * 1000);
    if (!prev || nowMs < prev.ms) {
      G.newBest = true;
      saveBest(G.course.id, { ms: nowMs, rank: r.rank, kartName: G.kartDef.name, at: new Date().toISOString().slice(0, 10) }, LAPS);
    }
    // 🏆 그랑프리: 이번 코스 순위 포인트 합산
    if (G.playMode === 'grandprix' && G.gp) gpAward();
    // 👻 고스트: 이번 주행 경로 저장 (내 최고 기록을 세웠을 때) — 타임 어택·혼자 레이스 모두
    if (G.ghostRec && !G.multi) finishGhostRecording(r);
    AUDIO.finish();
    if (G.playMode === 'grandprix' && G.player && G.player.rank === 1) { try { AUDIO.trophy(); } catch (e) { /* */ } }
    updateItemSlot();
    // 같이 달리기: 완주 상태를 바로 전송
    if (G.multi && window.KNET) { try { window.KNET.sendState(buildNetState()); } catch (e) { /* */ } }
  }

  function rankAll(finalize) {
    if (G.playMode === 'balloon' && !finalize) {
      if (G.balloon && G.balloon.over) return;   // 배틀이 끝나면 최종 순위(G.finalOrder)를 그대로 유지
      // 🎈 풍선 배틀: 점수 → 남은 풍선 → 진행 순
      const b2 = G.racers.slice();
      b2.sort(function (a, b) {
        const sa = a.bb ? a.bb.score : 0, sb = b.bb ? b.bb.score : 0;
        if (sb !== sa) return sb - sa;
        const ba = a.bb ? a.bb.balloons : 0, bl = b.bb ? b.bb.balloons : 0;
        if (bl !== ba) return bl - ba;
        return b.progress - a.progress;
      });
      b2.forEach(function (r, i) { r.rank = i + 1; });
      return;
    }
    const arr = G.racers.slice();
    arr.sort(function (a, b) {
      if (a.finished && b.finished) return (a.finishTime || 1e9) - (b.finishTime || 1e9);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    arr.forEach(function (r, i) { r.rank = i + 1; });
    if (finalize) G.finalOrder = arr.slice();
  }

  /* ============================================================
     신규 기믹: 부스트 발판(>>) · 점프대(체공→착지 미니 터보)
     ============================================================ */
  function applyBoost(r, dur, pow) {
    if (dur >= r.boost) { r.boost = dur; r.boostPow = pow; } else { r.boostPow = Math.max(r.boostPow, pow); }
    r.boostKind = 'gadget';
  }
  function rampPoint(rm) {
    const K = window.KTRACK;
    const fr = K.getFrameTo(rm.lip, _pkFr);
    return _gadPos.copy(fr.p).addScaledVector(fr.r, rm.lat);   // ⚡ 20270101m 공유 스크래치(emit 즉시 소비)
  }
  function padPoint(pd) {
    const K = window.KTRACK;
    const fr = K.getFrameTo(pd.s, _pkFr);
    return _gadPos.copy(fr.p).addScaledVector(fr.r, pd.lat);
  }
  function onLanded(r) {
    const K = window.KTRACK;
    const fr = K.getFrameTo(r.s, _pkFr);
    const pos = _gadPos.copy(fr.p).addScaledVector(fr.r, r.lat).addScaledVector(fr.u, 0.1);
    if (G.burst) G.burst.emit(pos, r.isPlayer ? 30 : 16, [1.0, 0.92, 0.52]);
    AUDIO.land();
    applyBoost(r, LAND_BOOST, LAND_POW);
    if (r.isPlayer) { G.camShake = Math.max(G.camShake, 0.24); showToast('착지! 미니 터보 🔥', 920); }
    r.lastJumpAir = r.airT || 0;
    r.airT = 0;
  }
  function stepGadgets(r, dt) {
    const K = window.KTRACK, GS = K.gadgets;
    if (!GS) return;
    if (r.padCd > 0) r.padCd -= dt;
    if (r.rampCd > 0) r.rampCd -= dt;
    // ---- 체공 중 ----
    if (r.air) {
      r.airT += dt;
      const gliding = r.hasGlider && r.vy <= 0.5;      // 글라이더: 하강 구간에서 천천히 활강
      r.vy -= AIR_G * (gliding ? GLIDE_G : 1.0) * dt;
      if (r.hasGlider && r.vy < -GLIDE_FALL) r.vy = -GLIDE_FALL;
      r.yOff += r.vy * dt;
      if (r.yOff > r.airPeak) r.airPeak = r.yOff;
      if (r.yOff <= 0 && r.vy < 0) {
        r.yOff = 0; r.vy = 0; r.air = false; r.rampLift = 0;
        onLanded(r);
      }
      return;
    }
    // ---- 점프대 위 주행 / 립 통과 시 발사 ----
    let lift = 0, pitch = 0, launch = null;
    for (let i = 0; i < GS.ramps.length; i++) {
      const rm = GS.ramps[i];
      if (Math.abs(r.lat - rm.lat) > rm.halfW + 0.22) continue;
      const dPrev = K.delta(rm.lip, r.prevS), dNow = K.delta(rm.lip, r.s);
      if (r.rampCd <= 0 && dPrev > 0 && dNow <= 0 && dPrev < 4.0) { launch = rm; break; }
      const d = K.delta(r.s, rm.s);   // 0(입구) .. len(립)
      if (d >= 0 && d <= rm.len) {
        const u = d / rm.len;
        lift = rm.h * u * u; pitch = Math.atan(2 * rm.h * u / rm.len);
      }
    }
    if (launch) {
      const rm = launch;
      r.air = true; r.airT = 0; r.airPeak = rm.h; r.yOff = rm.h;
      r.vy = JUMP_VY * U.clamp(r.v / 33.0, 0.72, 1.28);
      r.rampCd = 0.6; r.jumpCount = (r.jumpCount || 0) + 1;
      r.rampLift = 0; r.pitchSm = Math.atan(2 * rm.h / rm.len);
      if (G.burst) G.burst.emit(rampPoint(rm), r.isPlayer ? 18 : 10, [1.0, 0.86, 0.32]);
      AUDIO.jump();
      if (r.isPlayer) { G.camShake = Math.max(G.camShake, 0.10); showToast('점프! 🚀', 900); }
      return;
    }
    r.yOff = lift; r.rampLift = lift; r.rampPitch = pitch;
    // ---- 부스트 발판 ----
    if (r.padCd <= 0) {
      for (let i = 0; i < GS.pads.length; i++) {
        const pd = GS.pads[i];
        if (Math.abs(K.delta(pd.s, r.s)) <= pd.len * 0.5 && Math.abs(r.lat - pd.lat) <= pd.halfW) {
          applyBoost(r, PAD_TIME, PAD_POW);
          r.padCd = 1.05; r.padCount = (r.padCount || 0) + 1; r.boostKind = 'pad';
          if (G.burst) G.burst.emit(padPoint(pd), 10, [0.42, 0.9, 1.0]);
          if (r.isPlayer) { AUDIO.padBoost(); G.camShake = Math.max(G.camShake, 0.06); showToast('부스트 발판! ⚡', 920); }
          break;
        }
      }
    }
  }

  /* ---------- 픽업 처리 (플레이어) ---------- */
  function stepPickups(dt) {
    const p = G.player, K = window.KTRACK, L = K.L;
    if (!p) return;
    // 아이템 박스
    for (let i = 0; i < G.boxes.length; i++) {
      const b = G.boxes[i];
      if (!b.active) { b.respawn -= dt; if (b.respawn <= 0) b.active = true; continue; }
      if (!p.item && G.state === 'racing' && !(p.bb && p.bb.out) && Math.abs(K.delta(b.s, p.s)) < 1.45 && Math.abs(b.lat - p.lat) < 1.45) {
        b.active = false; b.respawn = 2.6;
        giveItem(p, rollItem(p.rank), false);
      }
    }
    // 코인
    for (let i = 0; i < G.coins.length; i++) {
      const c = G.coins[i];
      if (!c.active) { c.respawn -= dt; if (c.respawn <= 0) { c.active = true; c.vx = 0; } continue; }
      if (G.state !== 'racing') continue;
      const dS = K.delta(c.s, p.s);
      const dL = c.lat - p.lat;
      // 자석: 앞쪽 코인을 카트 쪽으로 끌어당김
      if (p.magnet > 0 && dS > -2.5 && dS < 16 && Math.abs(dL) < 6.5) {
        const stepS = Math.min(Math.abs(dS), 26 * dt);
        c.s = K.wrap(c.s - Math.sign(dS || 1) * stepS);
        c.lat -= Math.sign(dL || 1) * Math.min(Math.abs(dL), 26 * dt);
      }
      const dS2 = K.delta(c.s, p.s), dL2 = c.lat - p.lat;
      if (Math.abs(dS2) < 1.15 && Math.abs(dL2) < 1.25) {
        c.active = false; c.respawn = 7.5;
        p.coins = (p.coins || 0) + 1;
        AUDIO.coin();
        p.boost = Math.max(p.boost, 0.001);
        // 코인 픽업 반짝임: 속도 미세 보너스 (⛽ 엑셀 모드에서 페달을 떼고 있으면 브레이크가 우선 — 제자리 정지 유지)
        if (p.v < BASE_TOP * G.course.topMul * p.stats.top * (p.ccMul || 1) * ((p.tireBonus && p.tireBonus.top) || 1) && !(G.gas && !(G.keys.gas || G.touch.gas))) p.v += 0.6;
      }
    }
  }

  /* ---------- 카트 배치/애니메이션 ---------- */
  const _kq = new T.Quaternion();
  function placeKart(r, t) {
    const K = window.KTRACK;
    const fr = K.getFrameTo(r.s, _pkFr);                       // ⚡ 20270101m 할당 0
    const p = _pkPos.copy(fr.p).addScaledVector(fr.r, r.lat).addScaledVector(fr.u, r.yOff || 0);
    r.kart.group.position.copy(p);
    _pkNegT.copy(fr.t).negate();
    _kq.setFromRotationMatrix(_pkMat.makeBasis(fr.r, fr.u, _pkNegT));
    r.kart.group.quaternion.copy(_kq);
    // 차체 기울기·요동
    const car = r.kart.car;
    const an = r.kart.anim;
    const dr = r.drift;
    const leanRaw = (-r.steerSm * (dr.on ? 0.42 : 0.5) - (dr.on ? dr.dir * 0.14 : 0)) * ((an && an.leanMul) || 1);
    const lean = an && an.leanMax ? U.clamp(leanRaw, -an.leanMax, an.leanMax) : leanRaw;
    r.lean += (lean - r.lean) * 0.18;
    car.rotation.z = r.lean;
    const yawRaw = dr.on ? -dr.dir * 0.34 + r.steerSm * 0.12 : -r.steerSm * 0.16;
    const yaw = yawRaw * ((an && an.yawMul) || 1);
    car.rotation.y += (yaw - car.rotation.y) * 0.2;
    const pitchT = r.air ? U.clamp(r.vy * 0.042, -0.34, 0.42) : (r.rampLift > 0 ? (r.rampPitch || 0) : 0);
    r.pitchSm = (r.pitchSm || 0) + (pitchT - (r.pitchSm || 0)) * 0.22;
    car.rotation.x = r.pitchSm + Math.sin(t * 11 + r.bob) * 0.005 - 0.012;
    const spin = r.spinOut > 0 ? (r.spinOut * 15) : 0;
    car.rotation.y += spin * 0.0; // 스핀아웃은 아래에서 별도 처리
    if (r.spinOut > 0) car.rotation.y = Math.sin(t * 18) * 0.9;
    car.position.y = Math.sin(t * 14 + r.bob) * 0.012;
    // 통통 서스펜션(농구공 카트) · 구르는 공의 출렁임(축구공 카트)
    if (an && an.bounce) {
      const sp01 = U.clamp(r.v / 24, 0, 1.3);
      const ph = Math.abs(Math.sin(t * an.bounceHz + r.bob * 0.6));
      car.position.y += an.bounce * (0.25 + 0.75 * sp01) * ph * ph;
    }
    // 점프 느낌 (부스트)
    if (r.boost > 0 || r.star > 0) car.position.y += 0.02;
    r.kart.helmetPivot.rotation.z = -r.steerSm * 0.16 + Math.sin(t * 3.1 + r.bob) * 0.02;
    // 바퀴
    const steer = U.clamp(r.steerSm * 0.34 + (dr.on ? dr.dir * 0.18 : 0) + (r.spinOut > 0 ? Math.sin(t * 20) * 0.3 : 0), -0.55, 0.55);
    for (let i = 0; i < r.kart.wheels.length; i++) {
      const w = r.kart.wheels[i];
      if (w.userData.front) w.pivot.rotation.y = steer;
      w.mesh.rotation.x = -r.wheelSpin / (w.userData.R * (w.userData.tireScale || 1));
    }
    // 굴러가는 공 몸통 (⚽🏀) — 달리는 속도에 맞춰 앞으로 떼굴떼굴
    if (r.kart.rollers) {
      for (let i = 0; i < r.kart.rollers.length; i++) {
        const ro = r.kart.rollers[i];
        ro.mesh.rotation.x = -r.wheelSpin / (ro.R * (ro.tireScale || 1));
      }
    }
    // 🦖 공룡 꼬리 — 좌우로 흔들흔들 + 달릴수록 살랑살랑
    if (r.kart.tailPivot) {
      const tp = r.kart.tailPivot;
      tp.rotation.y = Math.sin(t * 9.5 + r.bob) * 0.34 + r.steerSm * 0.24;
      tp.rotation.x = (r.kart.tailTilt || 0) + Math.sin(t * 6.4 + r.bob * 1.3) * 0.09;
    }
    // 🚓🚒 경광등 — 좌우(빨강·파랑 / 빨강·빨강) 번갈아 반짝반짝 점멸
    if (r.kart.blink) {
      for (let i = 0; i < r.kart.blink.length; i++) {
        const b = r.kart.blink[i];
        const on = ((t * b.hz + (b.ph || 0)) % 2) < 1;
        b.mat.color.setHex(on ? b.on : b.off);
      }
    }
    // 🪂 글라이더 날개: 점프대 체공(air) 중 카트 위로 쫙 펼쳐지고, 착지하면 등 뒤로 접힌다
    if (r.kart.glider) {
      const gt = r.air ? 1 : 0;
      r.gliderDeploy = (r.gliderDeploy || 0) + (gt - (r.gliderDeploy || 0)) * 0.16;
      const e = U.clamp(r.gliderDeploy, 0, 1);
      const es = e * e * (3 - 2 * e);
      const gg = r.kart.glider.group;
      gg.visible = e > 0.03;
      if (gg.visible) {
        gg.scale.setScalar(0.14 + 0.86 * es);
        gg.position.set(0, U.lerp(1.06, 1.98, es), U.lerp(0.52, 0.02, es));
        gg.rotation.set(-0.10 * es + Math.sin(t * 3.2 + r.bob) * 0.025, 0, -r.steerSm * 0.30 * es + (r.air ? Math.sin(t * 5 + r.bob) * 0.03 : 0));
      }
    }
    // 🎈 풍선 배틀: 카트 뒤에 둥둥 떠 있는 풍선 3개 (남은 개수만큼만 보이고 살랑살랑)
    if (r.balloonGroup && r.bb) {
      const arr = r.balloonGroup.children;
      for (let i = 0; i < arr.length; i++) {
        const b = arr[i];
        const on = i < r.bb.balloons && !r.bb.out;
        b.visible = on;
        if (!on) continue;
        b.position.set(BALLOON_OFF[i][0] + Math.sin(t * 1.7 + i * 2.1 + r.bob) * 0.09,
          BALLOON_OFF[i][1] + Math.sin(t * 2.6 + i * 1.9 + r.bob) * 0.13, BALLOON_OFF[i][2]);
        b.rotation.z = Math.sin(t * 1.9 + i + r.bob) * 0.17 - r.steerSm * 0.12;
        b.rotation.x = Math.sin(t * 2.3 + i * 0.8) * 0.11 - 0.16 - Math.min(0.24, r.v * 0.006);
      }
    }
    // 메가/스타 스케일·발광
    const targetScale = r.mega > 0 ? 1.62 : 1.0;
    const sc = r.kart.group.scale.x + (targetScale - r.kart.group.scale.x) * Math.min(1, 12 * 0.016);
    r.kart.group.scale.setScalar(sc);
    const mats = r.kart.mats;
    if (r.isPlayer) {
      if (r.star > 0) {
        const h = (t * 1.6) % 1;
        mats.paint.emissive.setHSL(h, 0.9, 0.5);
        mats.paint.emissiveIntensity = 0.55 + Math.sin(t * 20) * 0.2;
        mats.paint2.emissive.setHSL((h + 0.33) % 1, 0.9, 0.5);
        mats.paint2.emissiveIntensity = 0.5;
      } else {
        mats.paint.emissiveIntensity = 0; mats.paint2.emissiveIntensity = 0;
      }
      mats.tail.color.setHex(r.boost > 0 || r.star > 0 ? 0xffb020 : (G.course.id === 'neon' ? 0xff4a30 : 0xff2a1c));
    }
    // 배기 불꽃 (부스트·무적·대왕버섯)
    if (r.flame) {
      const on = (r.boost > 0 || r.star > 0 || r.mega > 0) && G.state !== 'countdown' && G.state !== 'finished';
      r.flame.visible = on;
      if (on) {
        const strong = (r.boostPow || 1.25) >= 1.29 || r.star > 0;
        const k = 0.72 + Math.max(0, (r.boostPow || 1.25) - 1) * 3.2 + (r.star > 0 ? 0.5 : 0);
        const flick = 0.86 + 0.26 * Math.abs(Math.sin(t * 41 + r.bob)) + 0.1 * Math.sin(t * 73 + r.bob * 2);
        r.flame.scale.set((r.flameSx || 1) * (0.9 + (k - 0.72) * 0.5), (r.flameSx || 1) * (0.9 + (k - 0.72) * 0.5), k * flick * 1.35);
        if (r.star > 0) r.flame.material.color.setHSL((t * 1.6) % 1, 0.9, 0.62);
        else if (strong) r.flame.material.color.setHex(0x8ff2ff);
        else r.flame.material.color.setHex(0xffb44a);
      }
    }
  }
  function placeAllRacers(dt, t) {
    for (let i = 0; i < G.racers.length; i++) placeKart(G.racers[i], t);
  }

  function updatePickupMeshes(t) {
    const K = window.KTRACK;
    // ⚡ 20270101m — 예전에는 코인·박스 하나마다 new Matrix4/Vector3/Quaternion/Euler + clone 을 만들었다.
    //   이제 모듈 공용 풀(_pmMat 등)만 재사용한다. 루프 안 new 할당 0건! (수학·모양은 100% 동일)
    // 코인
    if (G.coinMesh) {
      const m = _pmMat;
      const gArr = G.coinGlow ? G.coinGlow.geometry.attributes.position.array : null;
      for (let i = 0; i < G.coins.length; i++) {
        const c = G.coins[i];
        if (!c.active) {
          _pmQuat.identity();
          m.compose(_pmHidePos, _pmQuat, _pmSc0);
          G.coinMesh.setMatrixAt(i, m);
          if (gArr) { gArr[i * 3] = 0; gArr[i * 3 + 1] = -500; gArr[i * 3 + 2] = 0; }
          continue;
        }
        const fr = K.getFrameTo(c.s, _pmFr);
        const p = _pmPos.copy(fr.p).addScaledVector(fr.r, c.lat).addScaledVector(fr.u, c.h + Math.sin(t * 2.6 + c.phase) * 0.07);
        _pmNegT.copy(fr.t).negate();
        _pmQuat.setFromRotationMatrix(_pmBasis.makeBasis(fr.r, fr.u, _pmNegT));
        _pmEuler.set(0.08, t * 2.4 + c.phase, 0, 'YXZ');
        _pmQuat2.setFromEuler(_pmEuler);
        _pmQuat.multiply(_pmQuat2);
        m.compose(p, _pmQuat, _pmSc1);
        G.coinMesh.setMatrixAt(i, m);
        if (gArr) { gArr[i * 3] = p.x; gArr[i * 3 + 1] = p.y; gArr[i * 3 + 2] = p.z; }
      }
      G.coinMesh.instanceMatrix.needsUpdate = true;
      if (G.coinGlow) G.coinGlow.geometry.attributes.position.needsUpdate = true;
    }
    // 박스
    if (G.boxMesh) {
      const m = _pmMat;
      for (let i = 0; i < G.boxes.length; i++) {
        const b = G.boxes[i];
        if (!b.active) {
          _pmQuat.identity();
          m.compose(_pmHidePos, _pmQuat, _pmSc0b);
          G.boxMesh.setMatrixAt(i, m);
          continue;
        }
        const fr = K.getFrameTo(b.s, _pmFr);
        const p = _pmPos.copy(fr.p).addScaledVector(fr.r, b.lat).addScaledVector(fr.u, b.h + Math.sin(t * 1.9 + b.phase * 2) * 0.09);
        _pmNegT.copy(fr.t).negate();
        _pmQuat.setFromRotationMatrix(_pmBasis.makeBasis(fr.r, fr.u, _pmNegT));
        _pmEuler.set(t * 0.35 + b.phase, t * 1.15 + b.phase * 2.1, t * 0.42, 'YXZ');
        _pmQuat2.setFromEuler(_pmEuler);
        _pmQuat.multiply(_pmQuat2);
        m.compose(p, _pmQuat, _pmSc1);
        G.boxMesh.setMatrixAt(i, m);
      }
      G.boxMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function updateCamera(dt) {
    const p = G.player, K = window.KTRACK, cam = G.camera;
    if (!p) return;
    const pf = K.getFrameTo(p.s, _camFr);                      // ⚡ 20270101m 할당 0
    const spd01 = U.clamp(p.v / (BASE_TOP * 1.4), 0, 1.3);
    const portrait = cam.aspect < 0.78;
    const back = (portrait ? 7.9 : G.camBack) + spd01 * 0.9;
    const up = portrait ? 3.45 : G.camUp;
    cam.position.copy(pf.p).addScaledVector(pf.t, -back).addScaledVector(pf.u, up + (p.yOff || 0) * 0.95 + (p.air ? 0.35 : 0)).addScaledVector(pf.r, p.lat * 0.55);
    // 흔들림
    if (G.camShake > 0.001) {
      G.camShake *= Math.max(0, 1 - dt * 6);
      cam.position.x += (Math.random() - 0.5) * G.camShake;
      cam.position.y += (Math.random() - 0.5) * G.camShake * 0.7;
    }
    const lf = K.getFrameTo(p.s + G.camLook, _camLf);
    const look = _camLook.copy(lf.p).addScaledVector(UPV, G.camLookH + (p.yOff || 0) * 0.68 + (p.air ? 0.55 : 0)).addScaledVector(pf.r, p.lat * 0.45);
    cam.up.set(0, 1, 0).lerp(pf.u, 0.32).normalize();
    cam.lookAt(look);
    const targetFov = (portrait ? 62 : 56) + (p.boost > 0 || p.star > 0 ? 4 + Math.max(0, (p.boostPow || 1.2) - 1) * 13 : 0) + (p.air ? 1.6 : 0) + U.clamp((p.v - BASE_TOP) * 0.35, -2, 4);
    cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 4);
    cam.updateProjectionMatrix();
    // 그림자 광원이 카트를 따라감
    const th = G.theme;
    if (th && th.sun) {
      th.sun.target.position.copy(pf.p);
      th.sun.position.copy(pf.p).addScaledVector(th.sunDir, th.sunDist);
      th.sun.target.updateMatrixWorld();
    }
  }

  /* ============================================================
     🌐 같이 달리기 — 네트워크 동기화 (초당 약 18회)
     ============================================================ */
  function buildNetState() {
    const p = G.player, K = window.KTRACK;
    if (!p || !K) return null;
    const fr = K.getFrame(p.s);
    const st = {
      s: +p.s.toFixed(2), d: +p.lat.toFixed(2), yOff: +(p.yOff || 0).toFixed(2),
      hdg: +Math.atan2(fr.t.x, fr.t.z).toFixed(2), spd: +p.v.toFixed(1),
      lap: p.lapsDone, prog: +(p.lapsDone * K.L + p.s).toFixed(2),
      fin: p.finished ? 1 : 0, ft: (p.finished && p.finishTime != null) ? +p.finishTime.toFixed(2) : 0,
      item: p.item || '', shield: p.star > 0 ? 1 : 0, boost: +(p.boost || 0).toFixed(2), bpow: +(p.boostPow || 1.28).toFixed(2),
      kartId: G.kartId, lean: +(p.lean || 0).toFixed(2), steer: +(p.steerSm || 0).toFixed(2),
      drift: p.drift.on ? 1 : 0, dir: p.drift.dir || 0, air: p.air ? 1 : 0, vy: +(p.vy || 0).toFixed(2), spin: p.spinOut > 0 ? 1 : 0,
    };
    // 🎈 풍선 배틀: 내 풍선 수·점수 + 이번에 맞힌 상대 이벤트를 함께 보내요
    if (p.bb) {
      st.bal = p.bb.balloons; st.sc = p.bb.score || 0; st.out = p.bb.out ? 1 : 0;
      if (G.bbEvq && G.bbEvq.length) st.ev = G.bbEvq.splice(0);
    }
    return st;
  }
  function multiTick(dt) {
    if (!G.multi || !window.KNET) return;
    if (G.state !== 'racing' && G.state !== 'finished') return;
    G.multi.netAcc = (G.multi.netAcc || 0) + dt;
    if (G.multi.netAcc < 0.055) return;
    G.multi.netAcc = 0;
    const st = buildNetState();
    if (st) window.KNET.sendState(st);
  }
  function stepRemote(r, dt) {
    const K = window.KTRACK, L = K.L;
    const st = r.net;
    if (!st) { r.wheelSpin += 0; return; }
    if (typeof st.prog === 'number') {
      const lead = Math.min(0.12, Math.max(0, (performance.now() - (r.netAt || performance.now())) / 1000));
      const target = st.prog + (st.fin ? 0 : (st.spd || 0) * lead);
      const k = 1 - Math.exp(-dt * 11);
      r.progress += (target - r.progress) * k;
      const lapRaw = Math.floor(r.progress / L + 1e-6);
      r.lapsDone = lapRaw;
      r.s = r.progress - lapRaw * L;
      if (r.s < 0) { r.s += L; r.lapsDone -= 1; }
      r.lat += ((st.d || 0) - r.lat) * k;
      r.yOff += ((st.yOff || 0) - r.yOff) * k;
      r.v += ((st.spd || 0) - r.v) * k;
      r.steerSm += ((st.steer || 0) - r.steerSm) * k;
      r.drift.on = !!st.drift; r.drift.dir = st.dir || 0;
      r.air = !!st.air; r.vy = st.vy || 0;
      r.boost = st.boost > 0 ? 0.4 : 0; r.boostPow = st.bpow || 1.28;
      r.star = st.shield > 0 ? 0.4 : 0;
      r.spinOut = st.spin ? 0.2 : 0;
      if (r.bb && typeof st.bal === 'number') { r.bb.balloons = st.bal; r.bb.score = st.sc || 0; r.bb.out = !!st.out; }
      r.wheelSpin += r.v * dt;
    }
  }
  function applyRemoteState(slot, st) {
    const r = G.remotes ? G.remotes[slot] : null;
    if (!r || !r.remote || !st || typeof st !== 'object') return;
    const wasFin = r.finished;
    r.net = st; r.netAt = performance.now();
    // 🎈 풍선 배틀 멀티: 원격 카트의 풍선 수·점수는 본인 상태가 기준 (즉시 반영)
    if (G.playMode === 'balloon' && r.bb && typeof st.bal === 'number') { r.bb.balloons = st.bal; r.bb.score = st.sc || 0; r.bb.out = !!st.out; }
    // 🎈 풍선 배틀 멀티: 원격 카트가 내 풍선을 맞혔다는 이벤트 → 내 풍선이 팡!
    if (G.playMode === 'balloon' && st.ev && st.ev.length && G.player && G.player.bb && !G.player.bb.out) {
      for (let ei = 0; ei < st.ev.length; ei++) {
        const e = st.ev[ei];
        if (e && e.hit === G.player.slot && G.player.bb && !G.player.bb.out) popBalloon(G.player, null);
      }
    }
    if (st.fin && !wasFin) {
      r.finished = true;
      r.finishTime = (typeof st.ft === 'number' && st.ft > 0) ? st.ft : G.raceTime;
      if (G.state === 'racing') showToast('🏁 ' + r.label + ' 완주!', 1000);
    }
  }
  function convertRemoteToAI(slot) {
    const r = G.remotes ? G.remotes[slot] : null;
    if (!r || !r.remote) return;
    r.remote = false; r.net = null; r.netAt = 0;
    if (r.badge) {
      r.kart.group.remove(r.badge);
      const m = r.badge.material;
      if (m) { if (m.map) { try { m.map.dispose(); } catch (e) { /* */ } } try { m.dispose(); } catch (e) { /* */ } }
      r.badge = null;
    }
    r.label = null;
    r.name = r.def.name + ' (AI)';
    r.isPlayer = false;
    const aiIdx = G.rivals.length;
    const skill = [0.965, 0.99, 1.015][aiIdx % 3] * (1 - ((G.course ? G.course.diff : 1) - 1) * 0.004);
    r.ai = {
      skill: skill, phase: aiIdx * 2.1, weave: 0.55 + aiIdx * 0.14, base: U.clamp((r.lat || 0) * 0.5, -2, 2), amp: 1.2,
      burst: 0, burstCd: 4 + aiIdx * 3, latMul: 1,
    };
    r.topMul = skill * (G.course ? G.course.topMul : 1);
    r.accelMul = r.def.stats.accel;
    r.boost = 0; r.star = 0; r.spinOut = 0; r.air = false; r.vy = 0; r.yOff = 0; r.drift.on = false; r.drift.dir = 0;
    if (G.rivals.indexOf(r) < 0) G.rivals.push(r);
    delete G.remotes[slot];
  }

  /* ---------- HUD ---------- */
  const hudCache = {};
  function setTxt(id, txt) {
    if (hudCache[id] === txt) return;
    hudCache[id] = txt;
    const el = $(id);
    if (el) el.textContent = txt;
  }
  function updateHUD() {
    const p = G.player;
    if (!p) return;
    setTxt('spd', String(Math.round(p.v * 3.6)));
    setTxt('rankNum', String(p.rank));
    const lap = U.clamp(p.lapsDone + 1, 1, LAPS);
    setTxt('lapNum', String(lap));
    setTxt('coinNum', String(p.coins || 0));
    if (G.playMode === 'balloon' && G.balloon) updateBalloonHUD(p);
    const cf = $('chargeFill');
    if (cf) {
      const dr = p.drift;
      if (dr.on) {
        cf.parentElement.classList.add('show');
        const pct = U.clamp(dr.charge / 1.75, 0, 1) * 100;
        cf.style.width = pct + '%';
        cf.style.background = dr.stage >= 2 ? 'linear-gradient(90deg,#ff9a3c,#ff4fd0)' : (dr.stage >= 1 ? 'linear-gradient(90deg,#35c8ff,#7fe6ff)' : 'rgba(255,255,255,.65)');
      } else {
        cf.parentElement.classList.remove('show');
      }
    }
    // 부스트/스타 표시
    const bf = $('boostFlag');
    if (bf) {
      const on = p.boost > 0 || p.star > 0;
      bf.classList.toggle('show', on);
      if (on) bf.textContent = p.star > 0 ? '⭐ 무적 질주!' : '🔥 부스트!';
    }
    drawMinimap();
  }

  function updateBalloonHUD(p) {
    const bb = G.balloon;
    setTxt('bbTime', String(Math.max(0, Math.ceil(bb.t))));
    setTxt('bbScore', String(p.bb ? p.bb.score : 0));
    const cnt = p.bb ? Math.max(0, p.bb.balloons) : 0;
    const key = cnt + '/' + BALLOON_COUNT + ':' + (p.bb && p.bb.out ? 1 : 0);
    if (hudCache._bbIcons !== key) {
      hudCache._bbIcons = key;
      const el = $('bbBalloons');
      if (el) { let h = ''; for (let i = 0; i < BALLOON_COUNT; i++) h += '<i class="' + (i < cnt ? 'on' : 'off') + '"></i>'; el.innerHTML = h; }
    }
    const board = $('bbBoard');
    if (board && G.racers.length) {
      if (hudCache._bbBoardN !== G.racers.length) {
        hudCache._bbBoardN = G.racers.length;
        const rows = G.racers.slice().sort(function (a, b) { return (a.slot || 0) - (b.slot || 0); });
        board.innerHTML = rows.map(function (r, i) {
          const nm = r.isPlayer ? '나' : (r.label || r.def.name);
          return '<div class="bb-row' + (r.isPlayer ? ' me' : '') + '"><span class="bb-dot" style="background:' + (r.isPlayer ? '#ffd23f' : (r.mapColor || r.def.ui.c1)) + '"></span><span class="bb-nm">' + nm + '</span><span class="bb-bl" id="bbBl' + i + '"></span><b id="bbSc' + i + '">0</b></div>';
        }).join('');
      }
      const rows2 = G.racers.slice().sort(function (a, b) { return (a.slot || 0) - (b.slot || 0); });
      for (let i = 0; i < rows2.length; i++) {
        const r = rows2[i]; if (!r.bb) continue;
        let bl = '';
        for (let k = 0; k < BALLOON_COUNT; k++) bl += (k < r.bb.balloons && !r.bb.out) ? '🎈' : '·';
        setTxt('bbBl' + i, bl);
        setTxt('bbSc' + i, (r.bb.out ? '탈락 ' : '') + (r.bb.score || 0) + '점');
      }
    }
  }

  /* ============================================================
     스텝 / 렌더 / 루프
     ============================================================ */
  function stepGame(dt) {
    if (G.state === 'paused' || G.state === 'select' || G.state === 'loading') return;
    const p = G.player;
    if (G.state === 'countdown') {
      G.countdown -= dt;
      const step = Math.ceil(G.countdown - 0.9);
      if (step !== G.countdownStep && step <= 3 && step >= 0) {
        G.countdownStep = step;
        if (step > 0) { showCountdown(String(step), 'n'); AUDIO.beepCount(step); }
        else {
          showCountdown('GO!', 'go'); AUDIO.beepCount(0);
          setTimeout(function () { if (G.state === 'racing' && $('countdown').textContent === 'GO!') showCountdown('', ''); }, 800);
        }
      }
      // 3·2·1 카운트다운 동안: 사용자가 편하게 잡고 있는 각도를 영점으로 계속 보정
      if (TILT.holdNeutral) TILT.holdNeutral();
      if (G.countdown <= 0.05) {
        G.state = 'racing';
        if (TILT.endCountdown) TILT.endCountdown();
        AUDIO.engineStart();
      }
      // 카운트다운 중 정지
      for (let i = 0; i < G.racers.length; i++) { G.racers[i].v = 0; advance(G.racers[i], 0); }
      G.theme && G.theme.update(dt, G.raceTime, G.camera.position);
      return;
    }
    if (G.state !== 'racing' && G.state !== 'finished') return;

    // 카운트다운 텍스트 자동 숨김
    if (hudCache._cdClear !== G.raceTime) { /* noop */ }

    if (G.state === 'racing') G.raceTime += dt;
    else {
      G.finishAt += dt;
      // 결승 후에도 라이벌은 잠시 달린다
    }

    const pl = G.player;
    stepPlayer(pl, dt);
    for (let i = 0; i < G.racers.length; i++) {
      const r = G.racers[i];
      if (r === pl) continue;
      if (r.remote) stepRemote(r, dt);
      else if (r.ai) stepRival(r, dt);
    }
    for (let i = 0; i < G.racers.length; i++) {
      const r = G.racers[i];
      if (r === pl || r.ai) stepGadgets(r, dt);
    }
    if (G.burst) G.burst.update(dt);
    if (GADGETS.update) GADGETS.update(G.state === 'racing' ? G.raceTime : 0);
    stepPickups(dt);
    updateProjectile(dt);
    if (G.playMode === 'balloon') stepBalloon(dt);
    rankAll(false);
    multiTick(dt);
    if (G.ghostRec && G.state === 'racing') recordGhost();

    // 스파크/코인/박스/카트/카메라/테마
    const t = G.raceTime;
    placeAllRacers(dt, t);
    if (G.ghost) placeGhost(t);
    updatePickupMeshes(t);
    updateSparks(t, dt);
    updateCamera(dt);
    if (G.theme) G.theme.update(dt, t, G.camera.position);
    if (G.state === 'racing') AUDIO.engineUpdate(U.clamp(pl.v / (BASE_TOP * 1.3), 0, 1.2), pl.boost > 0 || pl.star > 0);

    // 결승 후 포디움
    if (G.state === 'finished' && G.finishAt > 1.15 && $('podium').hidden) {
      showPodium();
    }
  }

  function renderFrame() {
    if (!G.renderer || !G.scene || !G.camera) return;
    G.renderer.render(G.scene, G.camera);
    G.frames++;
    if (G.frames === 2) window.__READY = true;
    if (G.frames >= 2 && !window.__info) captureInfo();
  }
  function captureInfo() {
    const info = G.renderer.info;
    window.__info = {
      course: G.course ? G.course.id : null,
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs ? info.programs.length : 0,
      canvas: [G.renderer.domElement.width, G.renderer.domElement.height],
      dpr: G.renderer.getPixelRatio(),
      shadowMap: G.theme && G.theme.sun ? G.theme.sun.shadow.mapSize.x : 0,
    };
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!G.lastNow) G.lastNow = now;
    let dt = Math.min(0.05, (now - G.lastNow) / 1000);
    G.lastNow = now;
    if (G.paused || G.state === 'select' || G.state === 'loading') return;
    if (G.state === 'paused') return;
    stepGame(dt);
    renderFrame();
    updateHUD();
  }

  /* ============================================================
     흐름: 시작 · 일시정지 · 포디움 · 선택으로
     ============================================================ */
  function startRaceFromUI() {
    AUDIO.resume();
    AUDIO.uiClick();
    G.multi = null;
    if (G.mode === 'grandprix') { startGrandPrix(G.gpCup); return; }
    if (G.mode === 'balloon') { G.gp = null; startRace('arena', G.kartId, 'balloon'); return; }
    G.gp = null;
    startRace(G.courseId, G.kartId, G.mode === 'ghost' ? 'ghost' : 'race');
  }
  function startGrandPrix(cupId) {
    const cup = CUPS.find(function (c) { return c.id === cupId; }) || CUPS[0];
    G.gpCup = cup.id; store.set('kart3d.gpCup', cup.id);
    G.gp = { cupId: cup.id, step: 0, points: [0, 0, 0, 0], rounds: [] };
    return startRace(cup.courses[0], G.kartId, 'grandprix');
  }
  function startRace(courseId, kartId, playMode) {
    return new Promise(function (resolve) {
      // 이전 씬 정리
      if (G.scene) disposeRace();
      // 🎮 이번 레이스의 실제 모드: 멀티는 방장이 정한 모드(레이스/풍선 배틀), 혼자면 선택한 탭 모드
      G.playMode = playMode || (G.multi ? (G.multi.mode === 'balloon' ? 'balloon' : 'race') : G.mode);
      if (G.playMode === 'balloon') courseId = 'arena';
      if (courseId !== 'arena') G.courseId = courseId;
      G.kartId = kartId;
      G.state = 'loading';
      $('select').hidden = true;
      $('podium').hidden = true;
      $('pausemenu').hidden = true;
      $('hud').hidden = true;
      $('loading').hidden = false;
      const lc = courseId === 'arena' ? window.KARENA : COURSES.find(function (c) { return c.id === courseId; });
      $('loadingName').textContent = lc ? lc.name : '';
      window.__READY = false;
      window.__info = null;
      G.frames = 0;
      // 다음 프레임에 빌드 (로딩 화면 먼저 그리기)
      setTimeout(function () {
        try {
          buildRace(courseId, kartId);
          $('loading').hidden = true;
          G.lastNow = 0;
          // 첫 프레임 렌더
          stepGame(0.0001);
          renderFrame();
          updateHUD();
          window.__READY = true;
          resolve(true);
        } catch (e) {
          $('loading').hidden = true;
          $('err').textContent = '오류: ' + (e && e.stack ? e.stack : e);
          window.__ERROR = String(e && e.stack ? e.stack : e);
          console.error(e);
          resolve(false);
        }
      }, 60);
    });
  }

  function disposeRace() {
    if (TILT.endCountdown) TILT.endCountdown();
    const scene = G.scene;
    if (scene) {
      const mats = new Set(), geos = new Set(), texs = new Set();
      scene.traverse(function (o) {
        if (o.geometry) geos.add(o.geometry);
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { mats.add(m); });
        }
      });
      mats.forEach(function (m) {
        ['map', 'emissiveMap', 'alphaMap'].forEach(function (k) { if (m[k] && !texs.has(m[k])) texs.add(m[k]); });
      });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) { /* */ } });
      texs.forEach(function (t) { try { t.dispose(); } catch (e) { /* */ } });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) { /* */ } });
      if (scene.environment) { try { scene.environment.dispose(); } catch (e) { /* */ } }
    }
    if (G.envRT) { try { G.envRT.dispose(); } catch (e) { /* */ } G.envRT = null; }
    U.clearCaches();
    KART.clearCache();
    if (KART._blobMat) { try { KART._blobMat.dispose(); } catch (e) { /* */ } KART._blobMat = null; }
    if (window.__THEME_HELPERS__ && window.__THEME_HELPERS__.clearCache) window.__THEME_HELPERS__.clearCache();
    if (G.renderer) { try { G.renderer.renderLists.dispose(); } catch (e) { /* */ } }
    G.scene = null; G.theme = null; G.racers = []; G.rivals = []; G.remotes = {}; G.player = null; G.coins = []; G.boxes = []; G.coinMesh = null; G.boxMesh = null; G.coinGlow = null; G.projectile = null; G.projectiles = []; G.sparks = null; G.gadgets = null; G.burst = null;
    G.ghost = null; G.ghostRec = null; G.balloon = null; G.bbEvq = [];
    mapBase = null; mapCtx = null;
    for (const k in hudCache) delete hudCache[k];
  }

  function pauseRace() {
    if (G.state !== 'racing') return;
    G.prevState = G.state;
    G.state = 'paused';
    $('pausemenu').hidden = false;
    AUDIO.engineUpdate(0, false);
  }
  function resumeRace() {
    if (G.state !== 'paused') return;
    G.state = 'racing';
    $('pausemenu').hidden = true;
    G.lastNow = 0;
  }
  function retryRace() {
    $('pausemenu').hidden = true;
    $('podium').hidden = true;
    // 같이 달리기: 방장은 같은 방 친구들과 한 판 더! (클라이언트는 버튼 대기)
    if (G.multi && window.KNET && window.KNET.rematch) {
      const res = window.KNET.rematch();
      if (res === true || res === 'wait') return;
    }
    G.multi = null;
    const pm = G.playMode;
    startRace(pm === 'balloon' ? 'arena' : G.courseId, G.kartId, pm);
  }
  function backToSelect() {
    $('pausemenu').hidden = true;
    $('podium').hidden = true;
    $('hud').hidden = true;
    if (G.multi && window.KNET && window.KNET.leave) { try { window.KNET.leave(); } catch (e) { /* */ } }
    G.multi = null;
    G.gp = null; G.balloon = null; G.ghost = null; G.ghostRec = null; G.ghostSaved = false; G.playMode = G.mode; G.gpDone = false;
    const mchip0 = $('mpHudChip'); if (mchip0) mchip0.hidden = true;
    $('countdown').className = '';
    document.body.classList.remove('neon', 'ice', 'bridge', 'balloon-on');
    if ($('bbStatus')) $('bbStatus').hidden = true;
    if ($('bbBoard')) $('bbBoard').hidden = true;
    if ($('podium')) $('podium').classList.remove('gp-mid');
    if (G.scene) disposeRace();
    G.state = 'select';
    window.__READY = false;
    $('select').hidden = false;
    renderSelect(); applyCourseColors();
    if (G.renderer) { try { G.renderer.clear(); } catch (e) { /* */ } }
  }

  function showPodium() {
    const p = G.player;
    const pod = $('podium');
    if (G.playMode === 'balloon') { showBalloonResult(); return; }
    if (G.playMode === 'grandprix' && G.gp) { showGpPodium(); return; }
    // ---- 일반 레이스 · 👻 타임 어택 포디움 ----
    pod.classList.remove('gp-mid');
    clearToast();
    $('podMedal').hidden = false;
    $('podGp').hidden = true; $('podGp').innerHTML = '';
    $('podTrophy').hidden = true;
    $('podNext').hidden = true;
    $('podSL1').textContent = '완주 시간'; $('podSL2').textContent = '최고 기록'; $('podSL3').textContent = '모은 코인';
    $('podTitle').textContent = G.playMode === 'ghost' ? '👻 타임 어택 결과 🎊' : '결승 포디움 🎊';
    const order = G.finalOrder || G.racers.slice().sort(function (a, b) { return a.rank - b.rank; });
    const rank = p.rank;
    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    $('podRank').textContent = rank + '위';
    $('podRank').className = 'pod-rank r' + rank;
    $('podMedal').textContent = medals[rank - 1] || '🏁';
    $('podTime').textContent = U.fmtTime(Math.round(G.finishTime * 1000));
    const prev = G.prevBest;
    if (G.newBest) {
      $('podBest').innerHTML = '<span class="newbest">' + (prev ? '🎉 신기록!' : '🎉 첫 기록!') + '</span> ' + U.fmtTime(Math.round(G.finishTime * 1000));
    } else {
      $('podBest').textContent = prev ? '최고 기록 ' + U.fmtTime(prev.ms) : '--';
    }
    $('podCoins').textContent = String(p.coins || 0);
    if (G.playMode === 'ghost' && G.ghostSaved) {
      $('podGp').hidden = false;
      $('podGp').innerHTML = '<div class="gp-sub">👻 이번 기록으로 내 고스트를 저장했어요! 다음 타임 어택에서 고스트와 함께 달려요!</div>';
    }
    // 포디움: step1 = 1위, step2 = 2위, step3 = 3위
    for (let i = 0; i < 3; i++) {
      const r = order[i];
      const el = $('step' + (i + 1));
      if (!el) continue;
      el.querySelector('.step-name').textContent = r ? r.name : '-';
      el.querySelector('.step-rank').textContent = (i + 1) + '위';
      el.classList.toggle('me', !!(r && r.isPlayer));
      el.style.setProperty('--kc', r ? r.def.ui.c1 : '#888');
      const ch = el.querySelector('.step-chip');
      if (ch) ch.textContent = r ? r.def.ui.chip : '';
    }
    const fourth = order[3];
    $('podFourth').textContent = '4위 ' + (fourth ? fourth.name : '-') + (fourth && fourth.isPlayer ? ' (나)' : '');
    // 같이 달리기: 실제 친구들 순위 + 방장은 "다시 같이 달리기" 버튼
    const pm = $('podMulti');
    const rb = $('podRetry');
    if (G.multi) {
      const humans = order.filter(function (r) { return !!r.label; });
      const medals2 = ['🥇', '🥈', '🥉', '4️⃣'];
      const parts = humans.map(function (r) {
        return (medals2[r.rank - 1] || '🏁') + ' ' + r.label + (r.isPlayer ? '(나)' : '');
      });
      if (pm) {
        pm.hidden = false;
        pm.textContent = '🌐 같이 달리기 ' + LAPS + '바퀴 · ' + parts.join(' · ') + (G.multi.isHost ? '' : ' · 방장이 다시 시작하면 한 판 더 달려요!');
      }
      if (rb) { rb.hidden = !G.multi.isHost; rb.textContent = '🔁 다시 같이 달리기'; }
    } else {
      if (pm) { pm.hidden = true; pm.textContent = ''; }
      if (rb) { rb.hidden = false; rb.textContent = '🔁 다시 달리기'; }
    }
    $('podSelect').textContent = '🏁 코스 바꾸기';
    pod.hidden = false;
    pod.classList.add('show');
  }

  /* ============================================================
     🏆 그랑프리(컵) — 4코스 연속 레이스 · 순위 포인트 합산 · 트로피
     ============================================================ */
  function trophyKey(cupId) { return 'kart3d.gp.trophy.' + cupId; }
  function loadTrophy(cupId) {
    try {
      const o = JSON.parse(store.get(trophyKey(cupId), 'null'));
      if (o && typeof o.rank === 'number' && typeof o.pts === 'number') return o;
    } catch (e) { /* */ }
    return null;
  }
  function saveGpTrophy(cupId, rank, pts) {
    const prev = loadTrophy(cupId);
    const better = !prev || rank < prev.rank || (rank === prev.rank && pts > prev.pts);
    const rec = better ? { rank: rank, pts: pts, at: new Date().toISOString().slice(0, 10) } : prev;
    try { localStorage.setItem(trophyKey(cupId), JSON.stringify(rec)); } catch (e) { /* */ }
    return { best: rec, isNew: !!better };
  }
  function gpAward() {
    const gp = G.gp; if (!gp) return;
    const order = G.finalOrder || G.racers.slice().sort(function (a, b) { return a.rank - b.rank; });
    const round = { ranks: [] };
    order.forEach(function (r, i) {
      const pts = GP_POINTS[i] || 0;
      const slot = r.slot == null ? i : r.slot;
      gp.points[slot] = (gp.points[slot] || 0) + pts;
      round.ranks.push({ slot: slot, rank: i + 1, pts: pts });
    });
    gp.rounds.push(round);
  }
  function gpStandings() {
    const gp = G.gp;
    const rows = G.racers.map(function (r) {
      const slot = r.slot == null ? 0 : r.slot;
      return { slot: slot, name: r.isPlayer ? (r.def.name + ' (나)') : r.name, chip: r.def.ui.chip, color: r.def.ui.c1, isPlayer: !!r.isPlayer, pts: gp.points[slot] || 0, rank: r.rank || 4 };
    });
    rows.sort(function (a, b) {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.slot - b.slot;
    });
    return rows;
  }
  function gpTableHtml(rows, ptsFn) {
    return '<div class="gp-table">' + rows.map(function (r, i) {
      return '<div class="gp-row' + (r.isPlayer ? ' me' : '') + '">' +
        '<span class="gp-rk">' + (i + 1) + '</span>' +
        '<span class="gp-chip" style="background:' + r.color + '">' + r.chip + '</span>' +
        '<span class="gp-nm">' + r.name + '</span>' +
        '<span class="gp-pts">' + (ptsFn ? ptsFn(r) : (r.pts + '점')) + '</span></div>';
    }).join('') + '</div>';
  }
  function showGpPodium() {
    const gp = G.gp, p = G.player, cup = CUPS.find(function (c) { return c.id === gp.cupId; }) || CUPS[0];
    const rows = gpStandings();
    const finalStep = gp.step >= 3;
    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    const pod = $('podium');
    clearToast();
    pod.classList.remove('gp-mid');
    $('podGp').hidden = false;
    $('podMulti').hidden = true;
    $('podTrophy').hidden = !finalStep;
    $('podMedal').hidden = false;
    $('podSL1').textContent = finalStep ? '총 포인트' : '완주 시간';
    $('podSL2').textContent = finalStep ? '최고 트로피' : '최고 기록';
    $('podSL3').textContent = '모은 코인';
    if (!finalStep) {
      const next = COURSES.find(function (c) { return c.id === cup.courses[gp.step + 1]; });
      pod.classList.add('gp-mid');
      $('podTitle').textContent = '🏆 ' + cup.emoji + ' ' + cup.name + ' · ' + (gp.step + 1) + '/4 코스 결과';
      $('podRank').textContent = (p.rank || 1) + '위';
      $('podRank').className = 'pod-rank r' + (p.rank || 1);
      $('podMedal').textContent = medals[(p.rank || 1) - 1] || '🏁';
      $('podTime').textContent = U.fmtTime(Math.round(G.finishTime * 1000));
      const prev = G.prevBest;
      $('podBest').textContent = prev ? '최고 기록 ' + U.fmtTime(prev.ms) : '--';
      $('podCoins').textContent = String(p.coins || 0);
      const got = GP_POINTS[(p.rank || 1) - 1] || 0;
      $('podGp').innerHTML = '<div class="gp-sub">🏁 이번 코스 +' + got + '점 · 합계 <b>' + (gp.points[0] || 0) + '점</b></div>' + gpTableHtml(rows) +
        '<div class="gp-next">다음 코스: ' + (next ? next.icon + ' ' + next.name : '') + '</div>';
      $('podNext').hidden = false;
      $('podNext').textContent = '다음 코스 ▶ ' + (next ? next.name : '');
      $('podRetry').hidden = true;
      $('podSelect').textContent = '그랑프리 그만두기';
    } else {
      const myRow = rows.find(function (r) { return r.isPlayer; }) || rows[0];
      const finalRank = rows.indexOf(myRow) + 1;
      const pts = myRow.pts;
      const done = saveGpTrophy(cup.id, finalRank, pts);
      const tro = ['🏆', '🥈', '🥉', '🎖️'];
      $('podTitle').textContent = cup.emoji + ' ' + cup.name + ' 최종 시상식 🎊';
      $('podRank').textContent = '최종 ' + finalRank + '위';
      $('podRank').className = 'pod-rank r' + finalRank;
      $('podMedal').textContent = tro[finalRank - 1] || '🏁';
      $('podMedal').hidden = (finalRank === 1);   // 1위는 큰 트로피(podTrophy)만 크게 보여요
      $('podTime').textContent = pts + '점';
      $('podBest').textContent = '최고 ' + done.best.rank + '위 · ' + done.best.pts + '점';
      $('podCoins').textContent = String(p.coins || 0);
      for (let i = 0; i < 3; i++) {
        const r = rows[i];
        const el = $('step' + (i + 1));
        if (!el) continue;
        el.querySelector('.step-name').textContent = r ? r.name : '-';
        el.querySelector('.step-rank').textContent = (i + 1) + '위';
        el.classList.toggle('me', !!(r && r.isPlayer));
        el.style.setProperty('--kc', r ? r.color : '#888');
        const ch = el.querySelector('.step-chip');
        if (ch) ch.textContent = r ? r.chip : '';
      }
      const fourth = rows[3];
      $('podFourth').textContent = '4위 ' + (fourth ? fourth.name : '-');
      $('podGp').innerHTML = '<div class="gp-sub">' + (finalRank === 1 ? ('🎉 우승! ' + cup.emoji + ' ' + cup.name + ' 트로피를 차지했어요!') : ('👏 ' + cup.name + ' 완주! 최종 ' + finalRank + '위 · ' + pts + '점')) + (done.isNew ? ' <b class="gp-new">새 최고 트로피!</b>' : '') + '</div>' + gpTableHtml(rows);
      $('podNext').hidden = true;
      $('podRetry').hidden = false;
      $('podRetry').textContent = '🔁 컵 다시 도전';
      $('podSelect').textContent = '🏁 코스 고르기';
      G.gpDone = true;
      try { AUDIO.trophy(); } catch (e) { /* */ }
    }
    pod.hidden = false;
    pod.classList.add('show');
  }

  /* ============================================================
     🎈 풍선 배틀 (1인 vs AI 3대 · 4자리 멀티) — 상대 풍선 3개 터뜨리기
     ============================================================ */
  const _bbPos = new V3();
  let _balloonGeo = null;
  function balloonGeo() {
    if (_balloonGeo) return _balloonGeo;
    const parts = [];
    const body = new T.SphereGeometry(0.52, 16, 12);
    parts.push({ geo: body, matrix: new T.Matrix4().compose(new V3(0, 0, 0), new T.Quaternion(), new V3(1, 1.16, 1)) });
    const knot = new T.ConeGeometry(0.1, 0.17, 9);
    parts.push({ geo: knot, matrix: new T.Matrix4().makeTranslation(0, -0.66, 0) });
    const str = new T.CylinderGeometry(0.016, 0.016, 0.62, 5);
    parts.push({ geo: str, matrix: new T.Matrix4().makeTranslation(0, -1.04, 0) });
    _balloonGeo = U.mergeGeos(parts, false);
    body.dispose(); knot.dispose(); str.dispose();
    return _balloonGeo;
  }
  function setupBalloonBattle() {
    G.balloon = { t: BALLOON_TIME, total: BALLOON_TIME, over: false, reason: '', timeUsed: 0 };
    const geo = balloonGeo();
    G.racers.forEach(function (r, idx) {
      r.bb = { balloons: BALLOON_COUNT, score: 0, out: false, holdT: 0, throwCd: 0 };
      const col = BALLOON_COLORS[(r.slot == null ? idx : r.slot) % BALLOON_COLORS.length] || 0xff5a5f;
      const mat = new T.MeshStandardMaterial({ color: col, roughness: 0.22, metalness: 0.04, emissive: col, emissiveIntensity: 0.26 });
      const g = new T.Group();
      for (let i = 0; i < BALLOON_COUNT; i++) {
        const m = new T.Mesh(geo, mat);
        m.position.set(BALLOON_OFF[i][0], BALLOON_OFF[i][1], BALLOON_OFF[i][2]);
        m.castShadow = false; m.receiveShadow = false;
        g.add(m);
      }
      r.kart.group.add(g);
      r.balloonGroup = g; r.balloonMat = mat;
    });
    hudCache._bbBoardN = -1; hudCache._bbIcons = '';
  }
  function popBalloon(victim, owner) {
    if (!victim || !victim.bb || victim.bb.out || victim.bb.balloons <= 0) return false;
    victim.bb.balloons--;
    // 풍선 팡! 파티클 (터진 풍선 자리)
    if (G.burst && victim.kart) {
      const i = Math.min(BALLOON_COUNT - 1, victim.bb.balloons);
      _bbPos.set(BALLOON_OFF[i][0], BALLOON_OFF[i][1], BALLOON_OFF[i][2]);
      victim.kart.group.localToWorld(_bbPos);
      G.burst.emit(_bbPos, 24, [1.0, 0.5, 0.72]);
    }
    AUDIO.pop();
    if (owner && owner.bb && owner !== victim) owner.bb.score = (owner.bb.score || 0) + 1;
    // 멀티: 원격 상대의 풍선이 터졌으면 그 상대에게 알려요 (상대 화면에서 자기 풍선이 줄어듦)
    if (G.multi && victim.remote && window.KNET) {
      G.bbEvq.push({ hit: victim.slot, n: ++G.bbEvN });
    }
    if (victim.bb.balloons <= 0) {
      victim.bb.out = true; victim.bb.balloons = 0;
      victim.spinOut = 1.1; victim.v *= 0.3;
      if (victim.isPlayer) showToast('앗! 내 풍선을 다 잃었어요 😵', 1600);
      else if (owner && owner.isPlayer) showToast('🎈 ' + (victim.label || victim.name) + ' 풍선 모두 터뜨림! 💥', 1300);
    } else if (victim.isPlayer) {
      showToast('앗! 내 풍선이 터졌어요! 남은 풍선 ' + victim.bb.balloons + '개', 1100);
    }
    return true;
  }
  function stepAiBalloon(r, dt) {
    const K = window.KTRACK;
    r.bb.throwCd = Math.max(0, (r.bb.throwCd || 0) - dt);
    // 아이템 상자 줍기
    if (!r.item) {
      for (let i = 0; i < G.boxes.length; i++) {
        const b = G.boxes[i];
        if (!b.active) continue;
        if (Math.abs(K.delta(b.s, r.s)) < 1.6 && Math.abs(b.lat - r.lat) < 1.6) {
          b.active = false; b.respawn = 2.4 + Math.random() * 1.2;
          giveItem(r, rollItem(r.rank), true);
          break;
        }
      }
    }
    if (!r.item) { r.bb.holdT = 0; return; }
    r.bb.holdT = (r.bb.holdT || 0) + dt;
    if (r.bb.holdT < 0.8 || r.bb.throwCd > 0 || r.v < 6) return;
    // 🎈 나와 가장 가까운 상대(탈락 안 한 카트)를 노려요
    const target = arenaTarget(r, K.L * 0.5);
    if (!target) return;
    const id = r.item; r.item = null; r.bb.holdT = 0;
    r.bb.throwCd = 5.6 + Math.random() * 4.4;
    if (id === 'mushroom') { r.boost = 2.2; r.boostPow = 1.36; }
    else spawnBalloon(r, id === 'banana' ? 'banana' : 'balloon');
  }
  function stepBalloon(dt) {
    const bb = G.balloon;
    if (!bb || bb.over || G.state !== 'racing') return;
    bb.t -= dt;
    const alive = G.racers.filter(function (r) { return r.bb && !r.bb.out; });
    let reason = '';
    if (G.player.bb.out) reason = 'out';
    else if (alive.length <= 1 && G.racers.length > 1) reason = 'last';
    else if (bb.t <= 0) reason = 'time';
    if (reason) endBalloon(reason);
  }
  function endBalloon(reason) {
    const bb = G.balloon; if (!bb || bb.over) return;
    bb.over = true; bb.reason = reason; bb.timeUsed = Math.max(0, Math.round(bb.total - Math.max(0, bb.t)));
    G.racers.forEach(function (r) { if (r.bb && r.bb.out) r.bb.balloons = 0; });
    const order = G.racers.slice().sort(function (a, b) {
      const ao = (a.bb && a.bb.out) ? 1 : 0, bo = (b.bb && b.bb.out) ? 1 : 0;
      if (ao !== bo) return ao - bo;
      if ((b.bb.score || 0) !== (a.bb.score || 0)) return (b.bb.score || 0) - (a.bb.score || 0);
      if ((b.bb.balloons || 0) !== (a.bb.balloons || 0)) return (b.bb.balloons || 0) - (a.bb.balloons || 0);
      return b.progress - a.progress;
    });
    order.forEach(function (r, i) { r.rank = i + 1; });
    G.finalOrder = order; G.finishRank = G.player.rank; G.finishTime = bb.timeUsed; G.newBest = false;
    G.state = 'finished'; G.finishAt = 0;
    AUDIO.finish();
    if (G.multi && window.KNET) { try { window.KNET.sendState(buildNetState()); } catch (e) { /* */ } }
  }
  function showBalloonResult() {
    const p = G.player, pod = $('podium');
    const order = G.finalOrder || G.racers.slice().sort(function (a, b) { return a.rank - b.rank; });
    const rank = p.rank || 1;
    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    clearToast();
    pod.classList.remove('gp-mid');
    $('podTrophy').hidden = rank !== 1;
    $('podTitle').textContent = '🎈 풍선 배틀 결과!';
    $('podRank').textContent = rank + '위';
    $('podRank').className = 'pod-rank r' + rank;
    $('podMedal').textContent = rank === 1 ? '🏆' : (medals[rank - 1] || '🏁');
    $('podMedal').hidden = (rank === 1);   // 1위는 큰 트로피만
    $('podSL1').textContent = '맞힌 풍선'; $('podTime').textContent = (p.bb ? p.bb.score : 0) + '점';
    $('podSL2').textContent = '남은 풍선'; $('podBest').textContent = (p.bb ? p.bb.balloons : 0) + '개';
    $('podSL3').textContent = '배틀 시간'; $('podCoins').textContent = Math.round(G.balloon ? G.balloon.timeUsed : (G.finishTime || 0)) + '초';
    for (let i = 0; i < 3; i++) {
      const r = order[i];
      const el = $('step' + (i + 1));
      if (!el) continue;
      el.querySelector('.step-name').textContent = r ? (r.isPlayer ? '나 · ' + r.def.name : (r.label || r.name)) : '-';
      el.querySelector('.step-rank').textContent = (i + 1) + '위';
      el.classList.toggle('me', !!(r && r.isPlayer));
      el.style.setProperty('--kc', r ? r.def.ui.c1 : '#888');
      const ch = el.querySelector('.step-chip');
      if (ch) ch.textContent = r ? r.def.ui.chip : '';
    }
    const fourth = order[3];
    $('podFourth').textContent = '4위 ' + (fourth ? (fourth.isPlayer ? '나 · ' + fourth.def.name : (fourth.label || fourth.name)) : '-') + (fourth && fourth.isPlayer ? ' (나)' : '');
    $('podGp').hidden = false;
    $('podGp').innerHTML = '<div class="gp-sub">🎈 상대 풍선을 맞혀 터뜨린 만큼 점수! 풍선을 먼저 다 터뜨린 카트가 우승해요!</div>' +
      '<div class="gp-table">' + order.map(function (r, i) {
        const nm = r.isPlayer ? ('나 · ' + r.def.name) : (r.label || r.name);
        return '<div class="gp-row' + (r.isPlayer ? ' me' : '') + '"><span class="gp-rk">' + (i + 1) + '</span><span class="gp-chip" style="background:' + r.def.ui.c1 + '">' + r.def.ui.chip + '</span><span class="gp-nm">' + nm + '</span><span class="gp-pts">🎈 ' + Math.max(0, r.bb ? r.bb.balloons : 0) + '개 · ' + (r.bb ? r.bb.score : 0) + '점</span></div>';
      }).join('') + '</div>';
    const pm = $('podMulti'), rb = $('podRetry');
    if (G.multi) {
      const humans = order.filter(function (r) { return !!r.label; });
      const parts = humans.map(function (r) { return (medals[r.rank - 1] || '🏁') + ' ' + r.label + (r.isPlayer ? '(나)' : ''); });
      if (pm) { pm.hidden = false; pm.textContent = '🌐 같이 달리기 풍선 배틀 · ' + parts.join(' · ') + (G.multi.isHost ? '' : ' · 방장이 다시 시작하면 한 판 더!'); }
      if (rb) { rb.hidden = !G.multi.isHost; rb.textContent = '🔁 다시 같이 달리기'; }
    } else {
      if (pm) { pm.hidden = true; pm.textContent = ''; }
      if (rb) { rb.hidden = false; rb.textContent = '🔁 한 판 더!'; }
    }
    $('podNext').hidden = true;
    $('podSelect').textContent = '🏁 코스 바꾸기';
    pod.hidden = false;
    pod.classList.add('show');
  }

  /* ============================================================
     👻 타임 어택 (고스트 카트) — 내 최고 기록 경로 저장/재생
     ============================================================ */
  function ghostKeyFor(courseId, laps) { return 'kart3d.ghost.' + bestKey(courseId, laps || G.laps); }
  function loadGhost(key) {
    try {
      const raw = store.get(key, null);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (o && typeof o.ms === 'number' && o.ms > 0 && o.hz > 0 && Array.isArray(o.list) && o.list.length >= 6) return o;
    } catch (e) { /* */ }
    return null;
  }
  function saveGhost(key, rec) {
    try { localStorage.setItem(key, JSON.stringify(rec)); } catch (e) { /* 저장 공간 부족 등은 무시 */ }
  }
  function pushGhostSample(rec, p) {
    rec.list.push(+p.s.toFixed(2), +p.lat.toFixed(2), +(p.yOff || 0).toFixed(2));
  }
  function recordGhost() {
    const rec = G.ghostRec, p = G.player;
    if (!rec || !p) return;
    const want = Math.floor(G.raceTime * rec.hz);
    let guard = 0;
    while (rec.list.length / 3 <= want && rec.list.length / 3 < GHOST_MAX && guard++ < 4) pushGhostSample(rec, p);
  }
  function finishGhostRecording(r) {
    const rec = G.ghostRec; if (!rec) return;
    const finalIdx = Math.ceil(G.raceTime * rec.hz);
    let guard = 0;
    while (rec.list.length / 3 <= finalIdx && rec.list.length / 3 < GHOST_MAX && guard++ < 8) pushGhostSample(rec, r);
    if (G.newBest && rec.list.length >= 6) {
      saveGhost(rec.key, { ms: Math.round(G.raceTime * 1000), hz: rec.hz, list: rec.list, kart: G.kartDef ? G.kartDef.name : '', at: new Date().toISOString().slice(0, 10) });
      G.ghostSaved = true;
    }
  }
  function setupGhostPlayback(courseId) {
    G.ghost = null;
    const rec = loadGhost(ghostKeyFor(courseId, LAPS));
    if (!rec) return;
    const def = G.kartDef;
    const night = (G.course.id === 'neon' || G.course.id === 'rainbow');
    let kart = null;
    try {
      kart = KART.build({
        style: def.style, body: def.body, accent: def.accent, suit: def.suit, number: def.number,
        helmet: def.decal ? Object.assign({}, def.helmet, { decal: 'HSJ' }) : def.helmet,
        decal: def.decal || null, padColor: def.padColor, night: night,
        tire: G.tire, glider: G.glider,
      });
    } catch (e) { kart = null; }
    if (!kart) return;
    const grp = kart.group;
    if (kart.flame) kart.flame.visible = false;
    if (kart.glider) kart.glider.group.visible = false;
    const mats = [];
    const cyan = new T.Color(0x8fe8ff);
    grp.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false;
      const src = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = src.map(function (m) {
        const c = m.clone();
        c.transparent = true; c.opacity = 0.34; c.depthWrite = false;
        if (c.color) c.color.lerp(cyan, 0.55);
        if (c.emissive) { c.emissive.setHex(0x7fe9ff); c.emissiveIntensity = 0.85; }
        if (c.roughness != null) c.roughness = 0.3;
        mats.push(c);
        return c;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
      o.renderOrder = 6;
    });
    // 반짝이 파티클 (고스트 주위를 맴도는 반짝반짝)
    const N = 26, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, rr = 1.05 + (i % 3) * 0.34;
      pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = 0.35 + ((i * 7) % 10) / 10 * 1.7; pos[i * 3 + 2] = Math.sin(a) * rr * 1.3;
    }
    const pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pm = new T.PointsMaterial({ map: U.glowTexture([190, 240, 255], null, 2.0), color: 0xbff2ff, size: 0.34, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const sparkle = new T.Points(pg, pm);
    sparkle.position.set(0, 0.4, 0);
    sparkle.frustumCulled = false;
    grp.add(sparkle);
    G.scene.add(grp);
    G.ghost = { rec: rec, group: grp, mats: mats, sparkle: sparkle };
  }
  const _ghFr = U.makeScratchFrame();
  const _ghMat = new T.Matrix4();
  const _ghQ = new T.Quaternion();
  const _ghNegT = new V3();
  function placeGhost(t) {
    const gh = G.ghost; if (!gh) return;
    const rec = gh.rec, K = window.KTRACK;
    const n = Math.floor(rec.list.length / 3);
    if (n < 2) { gh.group.visible = false; return; }
    const f = Math.max(0, t * rec.hz);
    let s, lat, yo;
    if (f >= n - 1) {
      if (t * 1000 > rec.ms + 1500) { gh.group.visible = false; return; }
      gh.group.visible = true;
      s = rec.list[(n - 1) * 3]; lat = rec.list[(n - 1) * 3 + 1]; yo = rec.list[(n - 1) * 3 + 2];
      const fr = K.getFrameTo(K.wrap(s), _ghFr);
      gh.group.position.copy(fr.p).addScaledVector(fr.r, lat).addScaledVector(fr.u, yo + 0.02 + Math.sin(t * 3.4) * 0.05);
      _ghNegT.copy(fr.t).negate();
      _ghQ.setFromRotationMatrix(_ghMat.makeBasis(fr.r, fr.u, _ghNegT));
      gh.group.quaternion.copy(_ghQ);
    } else {
      gh.group.visible = true;
      const i = Math.floor(f), a = f - i;
      const s0 = rec.list[i * 3], s1 = rec.list[(i + 1) * 3];
      s = K.wrap(s0 + K.delta(s1, s0) * a);
      lat = U.lerp(rec.list[i * 3 + 1], rec.list[(i + 1) * 3 + 1], a);
      yo = U.lerp(rec.list[i * 3 + 2], rec.list[(i + 1) * 3 + 2], a);
      const fr = K.getFrameTo(s, _ghFr);
      gh.group.position.copy(fr.p).addScaledVector(fr.r, lat).addScaledVector(fr.u, yo + 0.02 + Math.sin(t * 3.4) * 0.05);
      _ghNegT.copy(fr.t).negate();
      _ghQ.setFromRotationMatrix(_ghMat.makeBasis(fr.r, fr.u, _ghNegT));
      gh.group.quaternion.copy(_ghQ);
      gh.group.rotateZ(Math.sin(t * 5.2) * 0.035);
    }
    const sh = 0.30 + 0.13 * Math.sin(t * 7.0);
    for (let i = 0; i < gh.mats.length; i++) gh.mats[i].opacity = sh;
    gh.sparkle.rotation.y = t * 1.5;
    gh.sparkle.rotation.x = 0.35 + Math.sin(t * 2.2) * 0.16;
    gh.sparkle.material.opacity = 0.55 + 0.35 * Math.sin(t * 9.5);
  }

  /* ============================================================
     전체화면 · 설정 버튼
     ============================================================ */
  function toggleFullscreen() {
    const d = document;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      const el = d.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { try { const pr = req.call(el); if (pr && pr.catch) pr.catch(function () { /* */ }); } catch (e) { /* */ } }
    } else {
      const ex = d.exitFullscreen || d.webkitExitFullscreen;
      if (ex) { try { ex.call(d); } catch (e) { /* */ } }
    }
  }

  function bindUI() {
    $('startBtn').addEventListener('click', startRaceFromUI);
    $('tiltToggle').addEventListener('click', function () {
      TILT.toggle().then(function (ok) {
        updateSettingsUI();
        if (!ok) showToast('기울기 센서를 켤 수 없어요 · 터치 버튼으로 달려요!', 1500);
        else showToast('기울기 핸들 켜짐! 감도 ' + TILT.levelLabel(), 1200);
      });
    });
    $('tiltLevelBtn').addEventListener('click', function () {
      TILT.cycleLevel(); updateSettingsUI(); AUDIO.uiClick();
    });
    $('soundBtn').addEventListener('click', function () { AUDIO.resume(); AUDIO.toggleMute(); updateSettingsUI(); AUDIO.uiClick(); });
    // HUD 쪽 버튼
    $('soundPill').addEventListener('click', function () { AUDIO.resume(); AUDIO.toggleMute(); updateSettingsUI(); });
    $('tiltPill').addEventListener('click', function () {
      // 기울기 ON 상태에서 탭 → 지금 잡고 있는 자세로 영점 다시 맞추기!
      if (TILT.isOn()) {
        if (TILT.recenter && TILT.recenter(650)) {
          updateSettingsUI();
          showToast('영점 다시 맞췄어요! 📱', 1300);
        }
        return;
      }
      TILT.toggle().then(function (ok) { updateSettingsUI(); if (!ok) showToast('기울기 센서를 켤 수 없어요 · 터치 버튼으로 달려요!', 1500); });
    });
    $('btnFull').addEventListener('click', toggleFullscreen);
    if ($('btnFullSel')) $('btnFullSel').addEventListener('click', toggleFullscreen);   // ⛶ 선택 화면 전체화면 (20270101m)
    $('btnPause').addEventListener('click', pauseRace);
    $('btnResume').addEventListener('click', resumeRace);
    $('btnRetry').addEventListener('click', retryRace);
    $('btnQuit').addEventListener('click', backToSelect);
    $('podRetry').addEventListener('click', function () {
      if (G.playMode === 'grandprix' && G.gp && G.gpDone) { startGrandPrix(G.gp.cupId); return; }
      retryRace();
    });
    $('podNext').addEventListener('click', function () {
      if (!G.gp) return;
      const cup = CUPS.find(function (c) { return c.id === G.gp.cupId; }); if (!cup) return;
      AUDIO.uiClick();
      G.gp.step = Math.min(3, G.gp.step + 1);
      startRace(cup.courses[G.gp.step], G.kartId, 'grandprix');
    });
    $('podSelect').addEventListener('click', backToSelect);
    const mtabs = $('modeTabs');
    if (mtabs) mtabs.addEventListener('click', function (ev) {
      const b = ev.target && ev.target.closest ? ev.target.closest('.mode-tab') : null;
      if (b) selectMode(b.getAttribute('data-mode'));
    });
    // 바퀴 수 선택 (3바퀴 / 5바퀴)
    document.querySelectorAll('.lap-seg').forEach(function (el) {
      el.addEventListener('click', function () { selectLaps(parseInt(el.getAttribute('data-laps'), 10)); });
    });
    // 스마트 핸들 ON/OFF
    $('smartBtn').addEventListener('click', function () { selectSmart(!G.smart); });
    // ⛽ 엑셀 모드 ON/OFF
    $('gasBtn').addEventListener('click', function () { selectGas(!G.gas); });
    // 2027-01-02a: 속도 클래스 · 거울 · 타이어 · 글라이더 · 아이템 규칙
    const ccSeg = $('ccSeg');
    if (ccSeg) ccSeg.addEventListener('click', function (ev) { const b = ev.target && ev.target.closest ? ev.target.closest('.seg-btn') : null; if (b) selectSpeedClass(b.getAttribute('data-cc')); });
    if ($('mirrorBtn')) $('mirrorBtn').addEventListener('click', function () { selectMirror(!G.mirror); });
    const tireSeg = $('tireSeg');
    if (tireSeg) tireSeg.addEventListener('click', function (ev) { const b = ev.target && ev.target.closest ? ev.target.closest('.seg-btn') : null; if (b) selectTire(b.getAttribute('data-tire')); });
    const gliderSeg = $('gliderSeg');
    if (gliderSeg) gliderSeg.addEventListener('click', function (ev) { const b = ev.target && ev.target.closest ? ev.target.closest('.seg-btn') : null; if (b) selectGlider(b.getAttribute('data-glider')); });
    const ruleSeg = $('itemRuleSeg');
    if (ruleSeg) ruleSeg.addEventListener('click', function (ev) { const b = ev.target && ev.target.closest ? ev.target.closest('.seg-btn') : null; if (b) selectItemRule(b.getAttribute('data-rule')); });
    // 일시정지 중 HUD 의 기울기 감도 변경 없음 (설정은 선택 화면에서)
  }

  /* ============================================================
     디버그/검증 훅
     ============================================================ */
  window.__startRace = function (c, k, m) { return startRace(c || G.courseId, k || G.kartId, m || 'race'); };
  window.__selectMode = function (m) { selectMode(m); };
  window.__startGrandPrix = function (cupId) { return startGrandPrix(cupId); };
  window.__loadTrophy = loadTrophy;
  window.__loadGhostRec = function (courseId, laps) { return loadGhost(ghostKeyFor(courseId || G.courseId, laps || G.laps)); };
  window.__popBalloon = function (slot, ownerSlot) { const v = G.racers.find(function (r) { return (r.slot || 0) === slot; }); const o = (ownerSlot == null) ? null : G.racers.find(function (r) { return (r.slot || 0) === ownerSlot; }); return popBalloon(v, o); };
  window.__ghostAt = function (t) { if (G.ghost) placeGhost(t); return G.ghost ? { visible: G.ghost.group.visible, pos: [+G.ghost.group.position.x.toFixed(2), +G.ghost.group.position.y.toFixed(2), +G.ghost.group.position.z.toFixed(2)], opacity: +G.ghost.mats[0].opacity.toFixed(3) } : null; };
  window.__step = function (seconds, dt) {
    dt = dt || 1 / 60;
    let n = Math.ceil(seconds / dt);
    for (let i = 0; i < n; i++) {
      stepGame(dt);
      if (G.state === 'racing' && $('countdown').textContent) showCountdown('', '');
    }
    return snapshot();
  };
  window.__render = function () { renderFrame(); updateHUD(); };
  window.__pauseLoop = function () { G.paused = true; };
  window.__resumeLoop = function () { G.paused = false; G.lastNow = 0; };
  window.__snapshot = snapshot;
  window.__kartToast = showToast;
  window.__setSmart = function (on) { G.smart = !!on; store.set('kart3d.smart', G.smart ? '1' : '0'); updateSmartUI(); };
  window.__setGas = function (on) { G.gas = !!on; store.set('kart3d.manualGas', G.gas ? '1' : '0'); updateGasUI(); };
  window.__gasInput = function (v) { G.keys.gas = !!v; };
  window.__kartMultiStart = function (opts) {
    if (!opts) return Promise.resolve(false);
    const list = (opts.roster || []).slice().sort(function (a, b) { return a.slot - b.slot; });
    const me = list.find(function (e) { return e.slot === opts.slot; });
    const kart = me && KARTS.some(function (k) { return k.id === me.kartId; }) ? me.kartId : G.kartId;
    G.multi = {
      isHost: !!opts.isHost, code: opts.code, slot: opts.slot, roster: list,
      t0: opts.t0, laps: opts.laps === 5 ? 5 : 3, netAcc: 0,
      speedClass: ['50', '100', '150'].indexOf(opts.speedClass) >= 0 ? opts.speedClass : '100',
      mirror: !!opts.mirror,
      itemRule: ['all', 'banana', 'mushroom'].indexOf(opts.itemRule) >= 0 ? opts.itemRule : 'all',
      mode: opts.mode === 'balloon' ? 'balloon' : 'race',
    };
    if (window.KNET && window.KNET.hideModal) window.KNET.hideModal();
    return startRace(opts.courseId, kart, G.multi.mode === 'balloon' ? 'balloon' : 'race');
  };
  window.__kartMultiState = function (slot, st) { applyRemoteState(slot, st); };
  window.__kartMultiPeerLeft = function (slot) { convertRemoteToAI(slot); };
  window.__minimapBase = function () { return mapBase ? mapBase.toDataURL('image/png') : null; };
  window.__gadgetInfo = function () {
    const g = window.KTRACK.gadgets || {};
    return {
      pads: (g.pads || []).map(function (p) { return { s: +p.s.toFixed(1), lat: p.lat }; }),
      ramps: (g.ramps || []).map(function (r) { return { s: +r.s.toFixed(1), lip: +r.lip.toFixed(1), lat: r.lat, len: r.len, h: r.h }; }),
    };
  };
  window.__teleport = function (s, lat, v) {
    const p = G.player; if (!p) return null;
    const K = window.KTRACK; const L = K.L;
    p.s = ((s % L) + L) % L; p.prevS = p.s; p.lat = lat || 0; p.latV = 0; p.steerSm = 0; p.yOff = 0; p.vy = 0; p.air = false; p.rampLift = 0; p.rampPitch = 0; p.pitchSm = 0;
    p.padCd = 0; p.rampCd = 0; p.boost = 0; p.boostPow = 1.28; p.spinOut = 0; p.drift.on = false; p.drift.charge = 0; p.drift.stage = 0; p.progress = (p.lapsDone + 1) * L + p.s - L;
    if (v != null) p.v = v;
    return true;
  };
  window.__rivalsTo = function (s, gap, v) {
    gap = gap || 6.0;
    G.rivals.forEach(function (r, i) {
      const L = window.KTRACK.L;
      r.s = ((s - gap * (i + 1)) % L + L) % L; r.prevS = r.s; r.lat = (i % 2 ? 1 : -1) * 1.1; r.latV = 0; r.air = false; r.yOff = 0; r.vy = 0;
      r.rampLift = 0; r.rampPitch = 0; r.pitchSm = 0; r.padCd = 0; r.rampCd = 0; r.boost = 0; r.boostPow = 1.28; r.spinOut = 0;
      r.v = v != null ? v : (G.player ? G.player.v : 30); r.progress = (r.lapsDone + 1) * L + r.s - L; r.finished = false;
    });
    return true;
  };
  window.__giveItem = function (id) { if (G.player) { G.player.item = null; giveItem(G.player, id, false); } };
  window.__useItem = function () { usePlayerItem(); };
  window.__debugPickup = function () {
    // 첫 아이템 박스 줄까지 자동 주행 후 획득 순간 반환
    const p = G.player; const K = window.KTRACK;
    const target = G.boxes[1]; // 가운데 박스 (첫 줄)
    if (!p || !target) return null;
    let guard = 0;
    while (guard++ < 60 * 40) {
      stepGame(1 / 60);
      if (p.item) break;
      if (G.state === 'finished') break;
    }
    return snapshot();
  };
  function snapshot() {
    const p = G.player;
    return {
      state: G.state, course: G.course ? G.course.id : G.courseId, kart: G.kartId,
      mode: G.mode, playMode: G.playMode,
      time: G.raceTime, countdown: G.countdown,
      player: p ? { s: p.s, lat: p.lat, v: p.v, kmh: Math.round(p.v * 3.6), rank: p.rank, lap: U.clamp(p.lapsDone + 1, 1, LAPS), lapsDone: p.lapsDone, item: p.item, coins: p.coins || 0, drift: p.drift.on, driftStage: p.drift.stage, boost: p.boost, boostPow: p.boostPow, finished: p.finished, yOff: +(p.yOff || 0).toFixed(2), air: !!p.air, vy: +(p.vy || 0).toFixed(2), jumps: p.jumpCount || 0, pads: p.padCount || 0,
        airT: +(p.airT || 0).toFixed(2), airPeak: +(p.airPeak || 0).toFixed(2), gliderDeploy: +(p.gliderDeploy || 0).toFixed(3), gliderId: p.gliderId, tire: p.tire, ccMul: p.ccMul,
        wheelScale: p.kart && p.kart.wheels && p.kart.wheels[0] ? +(p.kart.wheels[0].userData.tireScale || 1).toFixed(2) : (p.kart && p.kart.rollers && p.kart.rollers[0] ? +(p.kart.rollers[0].tireScale || 1).toFixed(2) : null),
        gliderVisible: !!(p.kart && p.kart.glider && p.kart.glider.group.visible), gliderScale: p.kart && p.kart.glider ? +p.kart.glider.group.scale.x.toFixed(3) : null,
        roll: p.kart && p.kart.rollers ? +p.kart.rollers[0].mesh.rotation.x.toFixed(2) : null, lean: +(p.lean || 0).toFixed(3), steerSm: +(p.steerSm || 0).toFixed(3), bounceY: p.kart ? +p.kart.car.position.y.toFixed(3) : 0,
        bb: p.bb ? { b: p.bb.balloons, s: p.bb.score, out: !!p.bb.out } : null } : null,
      rivals: G.rivals.map(function (r) { return { name: r.name, s: r.s, lap: U.clamp(r.lapsDone + 1, 1, LAPS), rank: r.rank, v: r.v, spinOut: r.spinOut, yOff: +(r.yOff || 0).toFixed(2), air: !!r.air, jumps: r.jumpCount || 0, pads: r.padCount || 0, boost: +r.boost.toFixed(2) }; }),
      toast: $('toast').classList.contains('show') ? $('toast').textContent : '',
      overlay: { podium: !$('podium').hidden, countdown: $('countdown').textContent },
      laps: LAPS, lapTotal: $('lapTotal') ? $('lapTotal').textContent : null,
      smart: !!G.smart, steerPush: G.course ? (G.course.cornerPush || G.course.steerPush || 0) : 0,
      cc: curCC(), ccMul: ccMul(), mirror: curMirror(), itemRule: curItemRule(), tire: G.tire, glider: G.glider,
      bestKey: bestKey(G.courseId, LAPS), trackL: window.KTRACK ? +window.KTRACK.L.toFixed(1) : null,
      gas: !!G.gas, gasHeld: !!(G.keys.gas || G.touch.gas),
      pedal: $('btnGas') ? !$('btnGas').hidden : false, pedalOn: $('btnGas') ? $('btnGas').classList.contains('on') : false,
      gp: G.gp ? { cupId: G.gp.cupId, step: G.gp.step, points: G.gp.points.slice(), rounds: G.gp.rounds.length, done: !!G.gpDone } : null,
      trophy: G.gp ? loadTrophy(G.gp.cupId) : null,
      balloon: G.balloon ? { t: +G.balloon.t.toFixed(1), over: !!G.balloon.over, reason: G.balloon.reason, timeUsed: G.balloon.timeUsed,
        scores: G.racers.map(function (r) { return r.bb ? r.bb.score : null; }),
        balloons: G.racers.map(function (r) { return r.bb ? r.bb.balloons : null; }),
        out: G.racers.map(function (r) { return !!(r.bb && r.bb.out); }),
        items: G.racers.map(function (r) { return r.item || null; }) } : null,
      ghostRec: G.ghostRec ? Math.floor(G.ghostRec.list.length / 3) : 0, ghostSaved: !!G.ghostSaved,
      ghost: G.ghost ? { ms: G.ghost.rec.ms, samples: Math.floor(G.ghost.rec.list.length / 3), visible: G.ghost.group.visible,
        pos: [+G.ghost.group.position.x.toFixed(2), +G.ghost.group.position.y.toFixed(2), +G.ghost.group.position.z.toFixed(2)],
        opacity: +(G.ghost.mats[0] ? G.ghost.mats[0].opacity : 0).toFixed(2) } : null,
      multi: G.multi ? {
        code: G.multi.code, isHost: !!G.multi.isHost, slot: G.multi.slot, laps: G.multi.laps,
        roster: G.multi.roster.map(function (e) { return { slot: e.slot, kartId: e.kartId }; }),
        racers: G.racers.map(function (r) {
          return {
            slot: r.slot, label: r.label || null, name: r.name, remote: !!r.remote, ai: !!r.ai,
            kartId: r.def.id, hasBadge: !!r.badge, rank: r.rank,
            prog: +(r.progress || 0).toFixed(1), s: +(r.s || 0).toFixed(1), lat: +(r.lat || 0).toFixed(1),
            v: +(r.v || 0).toFixed(1), lap: r.lapsDone, fin: !!r.finished, ft: r.finishTime != null ? +r.finishTime.toFixed(2) : null,
            net: !!r.net,
          };
        }),
      } : null,
    };
  }

  /* ============================================================
     초기화
     ============================================================ */
  function init() {
    $('err').addEventListener('click', function () { $('err').textContent = ''; });
    TX.loadFonts().then(function () {
      renderSelect(); applyCourseColors();
      bindInput(); bindUI();
      // 폰(세로·가로)에서는 파츠·규칙 접기 기본, 태블릿/데스크톱은 펼침 기본
      const fold = $('optsFold');
      if (fold) {
        try { fold.open = !window.matchMedia('(max-width: 640px), (max-height: 500px) and (min-width: 560px)').matches; } catch (e) { fold.open = true; }
      }
      TILT.autoStart();
      updateSettingsUI();
      // 아이템 알림(토스트)은 3D 도로를 가리지 않는다
      TILT.onChange = updateSettingsUI;
      TILT.onStatus = function () { updateSettingsUI(); };
      // URL 파라미터로 바로 시작 (검증용): ?course=park&kart=red
      const params = new URLSearchParams(location.search);
      const c = params.get('course'), k = params.get('kart');
      if (c && COURSES.find(function (x) { return x.id === c; })) {
        G.courseId = c; if (k && KARTS.find(function (x) { return x.id === k; })) G.kartId = k;
        renderSelect(); applyCourseColors();
        window.__autostart = startRace(G.courseId, G.kartId);
      }
      requestAnimationFrame(loop);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
