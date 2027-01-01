/* ============================================================
   kart-3d-full — courses.js
   코스 6종 · 카트 6종 정의
============================================================ */
(function () {
  'use strict';

  /* -------------------- 코스 6종 -------------------- */
  window.KCOURSES = [
    {
      id: 'park', no: 1, name: '서킷 파크', icon: '☀️', weather: '맑은 낮',
      tag: '맑은 낮 · 꽃잎 · 언덕 · 관중석',
      desc: '완만한 S커브와 오르내리막이 있는 모두의 첫 코스',
      diff: 1, halfW: 5.9, bankMax: 0.185, N: 900, tile: 23,
      grip: 1.0, driftMul: 1.0, topMul: 1.0,
      ctrl: [
        [-10, 0.00, 46], [-10, 0.35, 20], [-6.5, 1.50, -6], [7, 3.00, -28], [30, 4.40, -41], [55, 4.90, -38],
        [74, 4.10, -22], [83, 2.90, 2], [79, 1.90, 26], [64, 1.20, 42], [48, 0.80, 52], [45, 0.50, 66],
        [26, 0.30, 76], [4, 0.10, 72], [-10, 0.00, 62],
      ],
    },
    {
      id: 'neon', no: 2, name: '네온 밤 시티', icon: '🌧️', weather: '비 오는 야경',
      tag: '비 오는 야경 · 젖은 노면 네온 반사 · 빌딩 협곡',
      desc: '빗길 도심 협곡, 네온 아치 게이트를 지나 질주!',
      diff: 2, halfW: 6.0, bankMax: 0.175, N: 1000, tile: 24,
      grip: 1.0, driftMul: 1.0, topMul: 1.0,
      ctrl: [
        [-58, 0.0, 44], [-28, 0.2, 42], [4, 0.5, 42], [30, 0.9, 38], [52, 1.4, 24], [60, 1.8, 2],
        [52, 1.6, -20], [32, 1.1, -34], [10, 0.8, -28], [-6, 0.7, -46], [-30, 0.6, -54],
        [-54, 0.5, -40], [-66, 0.5, -14], [-64, 0.2, 20],
      ],
    },
    {
      id: 'ice', no: 3, name: '얼음 빙하', icon: '❄️', weather: '펑펑 내리는 눈',
      tag: '펑펑 내리는 눈발 · 미끄러운 얼음 그립 · 얼음 아치·눈사람',
      desc: '미끄러운 빙판! 드리프트가 더 예민하게 터져요',
      diff: 3, halfW: 6.2, bankMax: 0.16, N: 860, tile: 22,
      grip: 0.55, driftMul: 1.28, topMul: 0.98,
      ctrl: [
        [-58, 0.0, 34], [-30, 1.2, 40], [4, 2.6, 38], [34, 3.4, 22], [46, 3.8, -4], [34, 3.4, -30],
        [6, 2.6, -42], [-22, 2.0, -36], [-44, 1.2, -24], [-62, 0.4, -4], [-66, 0.0, 16],
      ],
    },
    {
      id: 'autumn', no: 4, name: '단풍 가을 산길', icon: '🍁', weather: '단풍잎 바람',
      tag: '바람에 날리는 단풍잎 · 큰 고저차 와인딩 · 단풍 아치',
      desc: '오르내리막이 이어지는 산길 와인딩 코스',
      diff: 3, halfW: 5.6, bankMax: 0.20, N: 860, tile: 22,
      grip: 1.0, driftMul: 1.0, topMul: 0.98,
      ctrl: [
        [-56, 0.0, 44], [-34, 1.2, 34], [-10, 4.0, 44], [14, 7.5, 32], [30, 10.0, 10], [20, 11.5, -14],
        [-4, 12.0, -22], [-26, 11.0, -40], [-50, 9.5, -34], [-70, 7.5, -12], [-78, 5.0, 14], [-72, 2.0, 34],
      ],
    },
    {
      id: 'desert', no: 5, name: '사막 피라미드', icon: '🏜️', weather: '모래바람',
      tag: '모래바람 · 긴 고속 직선 + 90° 커브 · 거대 피라미드',
      desc: '직선에서 최고 속도를! 네 번의 90° 커브를 돌아요',
      diff: 2, halfW: 6.4, bankMax: 0.14, N: 1150, tile: 26,
      grip: 1.0, driftMul: 1.0, topMul: 1.03,
      ctrl: [
        [-42, 0.0, 62], [-42, 0.2, 20], [-42, 0.4, -20], [-42, 0.6, -58], [-34, 0.8, -78], [-14, 1.0, -86],
        [10, 1.0, -86], [30, 0.8, -78], [40, 0.6, -58], [40, 0.4, -20], [40, 0.2, 20], [40, 0.0, 50],
        [36, 0.0, 72], [18, 0.0, 84], [-8, 0.0, 86], [-30, 0.0, 80],
      ],
    },
    {
      id: 'bridge', no: 6, name: '바다 위 해상 다리', icon: '🌉', weather: '바닷바람',
      tag: '탁 트인 수면 · 초장거리 고속 다리 · 주탑과 케이블',
      desc: '바다 위 초장거리 고속 다리, 스릴 넘치는 3랩',
      diff: 4, halfW: 6.6, bankMax: 0.12, N: 1400, tile: 26,
      grip: 1.0, driftMul: 1.0, topMul: 1.02,
      ctrl: [
        [-92, 8.0, 12], [-60, 8.8, 10], [-20, 9.4, 10], [30, 10.0, 10], [80, 10.4, 10], [112, 10.4, 20],
        [124, 10.0, 46], [110, 9.4, 72], [72, 9.0, 84], [30, 8.8, 84], [-20, 8.8, 84], [-70, 9.0, 84],
        [-104, 9.4, 74], [-122, 10.0, 48], [-114, 10.2, 24],
      ],
    },
  ];

  /* -------------------- 카트 6종 (스탯 차별화) -------------------- */
  window.KKARTS = [
    {
      id: 'blue', name: '블루 스피드스터', number: '1', style: 'wing', decal: 'HSJ · 07', edition: 'HSJ 에디션',
      body: 0x2f7de0, accent: 0xf4f7ff, suit: 0x1b3fa8,
      helmet: { base: '#f4f7ff', stripe: '#1b56c9', trim: '#ffd23f', number: '1' }, padColor: 0xffd23f,
      stats: { top: 1.05, accel: 0.96, steer: 1.0, drift: 1.0, boost: 1.0, charge: 1.0 },
      bars: { speed: 5, accel: 3, handle: 4, drift: 3 },
      point: 'HSJ 에디션 · 최고 속도가 빠르고 기본기가 탄탄해요',
      ui: { c1: '#3d8df0', c2: '#1b56c9', chip: '🩵' },
    },
    {
      id: 'red', name: '레드 플레임 GT', number: '7', style: 'gt',
      body: 0xe5261e, accent: 0xf7f7fb, suit: 0x2a49cf,
      helmet: { base: '#f6f7fb', stripe: '#e5261e', trim: '#ffc531', number: '7' }, padColor: 0xffc531,
      stats: { top: 1.0, accel: 1.02, steer: 1.04, drift: 1.0, boost: 1.05, charge: 1.0 },
      bars: { speed: 4, accel: 4, handle: 4, drift: 3 },
      point: '가속과 코너링 밸런스가 좋은 올라운더',
      ui: { c1: '#ff5a4a', c2: '#c81f2e', chip: '❤️' },
    },
    {
      id: 'mint', name: '민트 드리프트 버기', number: '2', style: 'buggy',
      body: 0x2fd6a8, accent: 0xfff3c4, suit: 0x0e7a66,
      helmet: { base: '#fff9e8', stripe: '#18b08a', trim: '#ff7a3c', number: '2' }, padColor: 0xff7a3c,
      stats: { top: 0.93, accel: 1.09, steer: 1.1, drift: 1.26, boost: 1.0, charge: 1.32 },
      bars: { speed: 3, accel: 4, handle: 5, drift: 5 },
      point: '드리프트 미니 터보가 빨리 차오르는 코너 달인',
      ui: { c1: '#43e3b6', c2: '#14a37f', chip: '💚' },
    },
    {
      id: 'gold', name: '골드 터보 로켓', number: '5', style: 'rocket',
      body: 0xffbf1f, accent: 0x26282f, suit: 0x8a2b12,
      helmet: { base: '#2a2c33', stripe: '#ffbf1f', trim: '#ff7a1a', number: '5' }, padColor: 0xff7a1a,
      stats: { top: 1.08, accel: 1.12, steer: 0.96, drift: 0.92, boost: 1.18, charge: 0.95 },
      bars: { speed: 5, accel: 5, handle: 3, drift: 2 },
      point: '부스트가 세고 가속이 폭발적인 직선 로켓',
      ui: { c1: '#ffd23f', c2: '#e08600', chip: '💛' },
    },
    {
      id: 'pink', name: '핑크 스타 쿠페', number: '9', style: 'coupe',
      body: 0xff6fb5, accent: 0xfff0f7, suit: 0x9b2d7a,
      helmet: { base: '#fff0f7', stripe: '#ff6fb5', trim: '#7dd8ff', number: '9' }, padColor: 0x7dd8ff,
      stats: { top: 0.98, accel: 1.04, steer: 1.09, drift: 1.06, boost: 1.02, charge: 1.05 },
      bars: { speed: 4, accel: 4, handle: 5, drift: 4 },
      point: '민첩한 핸들링, 콕콕 찍어 꺾는 스타일',
      ui: { c1: '#ff86c4', c2: '#d43b90', chip: '💗' },
    },
    {
      id: 'purple', name: '퍼플 갤럭시 F1', number: '0', style: 'f1',
      body: 0x6a3fe0, accent: 0x35e6ff, suit: 0x241b6e,
      helmet: { base: '#f2efff', stripe: '#6a3fe0', trim: '#35e6ff', number: '0' }, padColor: 0x35e6ff,
      stats: { top: 1.11, accel: 1.0, steer: 0.93, drift: 0.96, boost: 1.07, charge: 1.0 },
      bars: { speed: 5, accel: 3, handle: 2, drift: 3 },
      point: '가장 빠른 최고 속도! 핸들링은 조금 무거워요',
      ui: { c1: '#8a63ff', c2: '#4a24c8', chip: '💜' },
    },
  ];

  /* -------------------- 아이템 4종 -------------------- */
  const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17l-6 3.3 1.3-6.6-4.9-4.6 6.7-.8z" fill="#ffd23f" stroke="#a86a00" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.4 9.5l1.2-2.5 1 2.4z" fill="#fff6c9"/></svg>';
  const BALLOON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2C12 2.2 5.2 9.8 5.2 14.8a6.8 6.8 0 0013.6 0C18.8 9.8 12 2.2 12 2.2z" fill="#4fc3ff" stroke="#155d9e" stroke-width="1.5"/><path d="M8.6 14.2c0-2.2 1.4-4.6 2.4-5.8" fill="none" stroke="#d9f4ff" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.4" cy="16.4" r="1.1" fill="#d9f4ff"/></svg>';
  const MUSHROOM_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.2C4 7.6 7.6 4.4 12 4.4s8 3.2 8 7.8c0 .7-.6 1.2-1.3 1.2H5.3c-.7 0-1.3-.5-1.3-1.2z" fill="#ff5a4a" stroke="#8a1a10" stroke-width="1.5"/><circle cx="8.4" cy="8.8" r="1.7" fill="#fff6ea"/><circle cx="14.2" cy="7.6" r="1.4" fill="#fff6ea"/><circle cx="16.8" cy="11" r="1.1" fill="#fff6ea"/><path d="M9.2 13.4h5.6l-.6 5a2.2 2.2 0 01-2.2 1.9 2.2 2.2 0 01-2.2-1.9z" fill="#ffe9c7" stroke="#a86a2a" stroke-width="1.4"/></svg>';
  const MAGNET_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.6h4.2v8.6a2.8 2.8 0 005.6 0V3.6H19v8.6a7.4 7.4 0 01-14.8 0z" fill="#ff4d4d" stroke="#7a1010" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 3.6h4.2v3.4H5zM14.8 3.6H19v3.4h-4.2z" fill="#dfe6f0" stroke="#7a1010" stroke-width="1.2"/><path d="M11.4 15.2h1.6l-.8 1.4z" fill="#ffd23f"/></svg>';
  window.KITEMS = {
    star: { id: 'star', name: '무적 스타', icon: '⭐', svg: STAR_SVG, color: '#ffd23f', toast: '무적 스타! 5초 동안 최고 속도 질주!' },
    balloon: { id: 'balloon', name: '물풍선', icon: '💧', svg: BALLOON_SVG, color: '#4fc3ff', toast: '물풍선! 앞차에게 던져요!' },
    mushroom: { id: 'mushroom', name: '대왕 버섯', icon: '🍄', svg: MUSHROOM_SVG, color: '#ff6b5e', toast: '대왕 버섯! 엄청난 터보!' },
    magnet: { id: 'magnet', name: '코인 자석', icon: '🧲', svg: MAGNET_SVG, color: '#ff8a3c', toast: '코인 자석! 코인이 따라와요!' },
  };
})();
