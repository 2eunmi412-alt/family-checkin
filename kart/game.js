/* =====================================================================
   슝슝 카트 레이싱 v2 — pseudo-3D arcade kart racer (Canvas 2D)
   100% self-contained: no CDN, Web Audio synth, DeviceOrientation tilt.
   ===================================================================== */
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // helpers
  // ------------------------------------------------------------------
  var $ = function (s) { return document.querySelector(s); };
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeIn(a, b, p) { return a + (b - a) * Math.pow(p, 2); }
  function easeInOut(a, b, p) { return a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    var rot = -Math.PI / 2, step = Math.PI / spikes;
    ctx.beginPath(); ctx.moveTo(cx, cy - outerR);
    for (var i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR); rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR); rot += step;
    }
    ctx.closePath();
  }
  function fmtTime(s) {
    if (s == null || isNaN(s)) return '-';
    var m = Math.floor(s / 60), sec = s - m * 60;
    var whole = Math.floor(sec), tenth = Math.floor((sec - whole) * 10);
    return m + ':' + (whole < 10 ? '0' : '') + whole + '.' + tenth;
  }

  // ------------------------------------------------------------------
  // storage (localStorage keys prefixed for the mini-app)
  // ------------------------------------------------------------------
  var store = {
    get: function (k, def) { try { var v = localStorage.getItem('turboKart.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('turboKart.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };

  // ------------------------------------------------------------------
  // karts (stats drive the physics)
  // ------------------------------------------------------------------
  var KARTS = [
    {
      id: 'blue', name: '블루 스피드스터', en: 'Blue Speedster', dot: '#3B9BFF', img: 'kart-blue.webp', zoom: false,
      stats: { speed: 88, boost: 72, handle: 86 }, style: 'speedster',
      pal: { main: '#1E7BFF', dark: '#0B49C4', light: '#79C6FF', accent: '#FFFFFF', helmet: '#2E8BFF', helmetLight: '#9FDAFF', helmetDark: '#0F4CC4' }
    },
    {
      id: 'red', name: '레드 플레임 GT', en: 'Red Flame GT', dot: '#FF5A5A', img: 'kart-red.webp', zoom: false,
      stats: { speed: 96, boost: 84, handle: 58 }, style: 'gt',
      pal: { main: '#FF3B3B', dark: '#A8121A', light: '#FF9384', accent: '#FFFFFF', helmet: '#F02A2A', helmetLight: '#FFA598', helmetDark: '#9C0F16' }
    },
    {
      id: 'mint', name: '민트 드리프트 버기', en: 'Mint Drift Buggy', dot: '#5FE3B4', img: 'kart-mint.webp', zoom: true,
      stats: { speed: 66, boost: 70, handle: 98 }, style: 'buggy',
      pal: { main: '#2FD3A5', dark: '#0E8A6B', light: '#9BF5DC', accent: '#FFFFFF', helmet: '#2BC7A0', helmetLight: '#B5F7E4', helmetDark: '#0C7A5E' }
    },
    {
      id: 'gold', name: '골드 터보 로켓', en: 'Gold Turbo Rocket', dot: '#FFC53A', img: 'kart-gold.webp', zoom: false,
      stats: { speed: 80, boost: 98, handle: 62 }, style: 'rocket',
      pal: { main: '#FFB800', dark: '#B06E00', light: '#FFE486', accent: '#3A2A00', helmet: '#FFC21A', helmetLight: '#FFF0A8', helmetDark: '#B87400' }
    },
    {
      id: 'pink', name: '핑크 스타 쿠페', en: 'Pink Star Coupe', dot: '#FF7CC8', img: 'kart-pink.webp', zoom: false,
      stats: { speed: 85, boost: 80, handle: 85 }, style: 'coupe',
      pal: { main: '#FF5FB8', dark: '#B01E76', light: '#FFC2E6', accent: '#FFFFFF', helmet: '#FF69BE', helmetLight: '#FFD3EE', helmetDark: '#A81E70' }
    },
    {
      id: 'purple', name: '퍼플 갤럭시 F1', en: 'Purple Galaxy F1', dot: '#8E5BFF', img: 'kart-purple.webp', zoom: false,
      stats: { speed: 99, boost: 78, handle: 64 }, style: 'f1',
      pal: { main: '#7C4DFF', dark: '#3B1E9E', light: '#C3AEFF', accent: '#F2ECFF', helmet: '#8A5CFF', helmetLight: '#D9CCFF', helmetDark: '#34178E' }
    },
    {
      id: 'orange', name: '오렌지 오프로드', en: 'Orange Offroad', dot: '#FF8A2A', img: 'kart-orange.webp', zoom: false,
      stats: { speed: 73, boost: 86, handle: 95 }, style: 'offroad',
      pal: { main: '#FF7A1A', dark: '#A84300', light: '#FFC07A', accent: '#FFE14D', helmet: '#FF8524', helmetLight: '#FFD4A0', helmetDark: '#9C3D00' }
    },
    {
      id: 'shadow', name: '섀도우 블랙 머슬', en: 'Shadow Black Muscle', dot: '#5C6378', img: 'kart-shadow.webp', zoom: false,
      stats: { speed: 91, boost: 96, handle: 66 }, style: 'muscle',
      pal: { main: '#2E3342', dark: '#0D0F17', light: '#8A93AC', accent: '#FF3B3B', helmet: '#242838', helmetLight: '#7E88A4', helmetDark: '#0A0C14' }
    }
  ];
  KARTS.forEach(function (k) {
    k.topMul = 0.78 + (k.stats.speed / 100) * 0.24;      // top speed multiplier  (66 → 0.938 .. 96 → 1.010)
    k.boostMul = 1.36 + (k.stats.boost / 100) * 0.22;    // boost strength        (70 → 1.514 .. 98 → 1.576)
    k.chargeRate = 0.58 + (k.stats.boost / 100) * 0.72;  // drift charge rate /s  (70 → 1.084 .. 98 → 1.286)
    k.steerMul = 0.72 + (k.stats.handle / 100) * 0.52;   // steering strength     (58 → 1.02 .. 98 → 1.23)
    k.driftGrip = 0.60 + (k.stats.handle / 100) * 0.40;  // drift slide control
  });
  var KART_BY_ID = {};
  KARTS.forEach(function (k) { KART_BY_ID[k.id] = k; });

  // items
  var ITEMS = {
    star: { id: 'star', icon: '⭐', name: '무적 스타' },
    balloon: { id: 'balloon', icon: '💧', name: '물풍선', count: 3 },
    mushroom: { id: 'mushroom', icon: '🍄', name: '대왕 버섯' },
    magnet: { id: 'magnet', icon: '🧲', name: '코인 자석' }
  };
  var ITEM_ORDER = ['star', 'balloon', 'mushroom', 'magnet'];

  // ------------------------------------------------------------------
  // DOM
  // ------------------------------------------------------------------
  var canvas = $('#game');
  var ctx = canvas.getContext('2d');
  var el = {
    hud: $('#hud'), rankChip: $('#rankChip'), rankNum: $('#rankNum'), lapNow: $('#lapNow'), coinCount: $('#coinCount'), speedNum: $('#speedNum'),
    tiltBtn: $('#tiltBtn'), tiltState: $('#tiltState'), tiltLvlBtn: $('#tiltLvlBtn'), tiltLvlTxt: $('#tiltLvlTxt'), muteBtn: $('#muteBtn'),
    btnLeft: $('#btnLeft'), btnRight: $('#btnRight'), btnDrift: $('#btnDrift'), btnItem: $('#btnItem'), itemBadge: $('#itemBadge'),
    itemSlot: $('#itemSlot'), slotIcon: $('#slotIcon'), slotName: $('#slotName'),
    fxChip1: $('#fxChip1'), fxText1: $('#fxText1'), fxChip2: $('#fxChip2'), fxText2: $('#fxText2'),
    comboChip: $('#comboChip'), comboNum: $('#comboNum'), minimap: $('#minimap'),
    countdown: $('#countdown'), countText: $('#countText'),
    toast: $('#toast'),
    selectScreen: $('#selectScreen'), kartGrid: $('#kartGrid'), courseGrid: $('#courseGrid'), startBtn: $('#startBtn'),
    hdrCoins: $('#hdrCoins'), hdrWins: $('#hdrWins'),
    resultScreen: $('#resultScreen'), resTrack: $('#resTrack'), resTitle: $('#resTitle'), podium: $('#podium'), newRecord: $('#newRecord'),
    resTime: $('#resTime'), resCoins: $('#resCoins'), resBest: $('#resBest'), againBtn: $('#againBtn'), toSelectBtn: $('#toSelectBtn')
  };
  var mmCtx = el.minimap.getContext('2d');

  // ------------------------------------------------------------------
  // view / resize
  // ------------------------------------------------------------------
  var VIEW = { w: 800, h: 600, dpr: 1, horizonY: 240, unitY: 248 };
  function resize() {
    var w = Math.max(280, window.innerWidth || document.documentElement.clientWidth || 800);
    var h = Math.max(260, window.innerHeight || document.documentElement.clientHeight || 600);
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    VIEW.w = w; VIEW.h = h; VIEW.dpr = dpr;
    if (w > h * 1.02) {
      VIEW.horizonY = h * 0.40;
      VIEW.unitY = w * 0.31;
    } else {
      VIEW.horizonY = h * 0.36;
      VIEW.unitY = h * 0.36;
    }
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
  }

  // ------------------------------------------------------------------
  // Sound (Web Audio synth)
  // ------------------------------------------------------------------
  var Sound = (function () {
    var ac = null, master = null, noiseBuf = null;
    var engineOsc = null, engineGain = null, engineFilter = null;
    var muted = store.get('muted', false);

    function ensure() {
      if (ac) return ac;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ac = new AC(); } catch (e) { ac = null; return null; }
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.6;
      master.connect(ac.destination);
      var len = Math.floor(ac.sampleRate * 1.0);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return ac;
    }
    function resume() {
      ensure();
      if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* ignore */ } }
    }
    function setMuted(m) {
      muted = !!m; store.set('muted', muted);
      if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.6, ac.currentTime, 0.02);
    }
    function isMuted() { return muted; }

    function tone(o) {
      if (!ensure()) return;
      var freq = o.freq || 440, dur = o.dur || 0.15, vol = o.vol || 0.25, type = o.type || 'sine';
      var attack = o.attack == null ? 0.006 : o.attack, delay = o.delay || 0;
      var t0 = ac.currentTime + delay;
      var osc = ac.createOscillator(), g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (o.freq2 != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freq2), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0003, vol), t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(master);
      osc.start(t0); osc.stop(t0 + dur + 0.04);
      osc.onended = function () { try { osc.disconnect(); g.disconnect(); } catch (e) { /* ignore */ } };
    }
    function noise(o) {
      if (!ensure() || !noiseBuf) return;
      var dur = o.dur || 0.3, vol = o.vol || 0.25, f0 = o.f0 || 400, f1 = o.f1 || 2400, q = o.q == null ? 1.0 : o.q, delay = o.delay || 0;
      var t0 = ac.currentTime + delay;
      var src = ac.createBufferSource(); src.buffer = noiseBuf;
      var flt = ac.createBiquadFilter(); flt.type = o.type || 'bandpass'; flt.Q.value = q;
      flt.frequency.setValueAtTime(Math.max(40, f0), t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
      var g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0003, vol), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt); flt.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.06);
      src.onended = function () { try { src.disconnect(); flt.disconnect(); g.disconnect(); } catch (e) { /* ignore */ } };
    }

    // ---- sfx
    function beep() { tone({ type: 'square', freq: 587, dur: 0.17, vol: 0.13 }); tone({ type: 'triangle', freq: 1174, dur: 0.12, vol: 0.1 }); }
    function go() { tone({ type: 'square', freq: 880, dur: 0.5, vol: 0.14 }); tone({ type: 'triangle', freq: 1318.5, dur: 0.6, vol: 0.14 }); }
    function coin() { tone({ type: 'triangle', freq: 1318.5, dur: 0.08, vol: 0.22 }); tone({ type: 'triangle', freq: 1975.5, dur: 0.2, vol: 0.2, delay: 0.06 }); }
    function boost() {
      noise({ dur: 0.6, vol: 0.26, f0: 420, f1: 3600, q: 0.9 });
      tone({ type: 'sawtooth', freq: 170, freq2: 760, dur: 0.5, vol: 0.13 });
      tone({ type: 'triangle', freq: 440, freq2: 1320, dur: 0.42, vol: 0.11, delay: 0.02 });
    }
    function banana() {
      tone({ type: 'sine', freq: 540, freq2: 130, dur: 0.44, vol: 0.3 });
      tone({ type: 'square', freq: 270, freq2: 90, dur: 0.3, vol: 0.07, delay: 0.05 });
    }
    function bump() { tone({ type: 'sine', freq: 140, freq2: 60, dur: 0.15, vol: 0.3 }); noise({ dur: 0.09, vol: 0.16, f0: 1800, f1: 500 }); }
    function deny() { tone({ type: 'square', freq: 170, dur: 0.11, vol: 0.1 }); tone({ type: 'square', freq: 120, dur: 0.14, vol: 0.1, delay: 0.1 }); }
    function lap() {
      [659.3, 880, 1046.5].forEach(function (f, i) { tone({ type: 'triangle', freq: f, dur: 0.16, vol: 0.2, delay: i * 0.085 }); });
    }
    function fanfare(rank) {
      if (rank === 1) {
        [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach(function (f, i) {
          tone({ type: 'triangle', freq: f, dur: 0.24, vol: 0.2, delay: i * 0.115 });
          tone({ type: 'square', freq: f / 2, dur: 0.2, vol: 0.06, delay: i * 0.115 });
        });
        tone({ type: 'triangle', freq: 1046.5, dur: 0.7, vol: 0.18, delay: 0.72 });
        tone({ type: 'triangle', freq: 1318.5, dur: 0.7, vol: 0.16, delay: 0.72 });
        tone({ type: 'triangle', freq: 1568, dur: 0.8, vol: 0.16, delay: 0.72 });
      } else {
        [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { tone({ type: 'triangle', freq: f, dur: 0.22, vol: 0.18, delay: i * 0.12 }); });
        tone({ type: 'triangle', freq: 784, dur: 0.55, vol: 0.15, delay: 0.52 });
      }
    }
    // ---- v2 sfx
    function roulette() { tone({ type: 'square', freq: 760 + Math.random() * 520, dur: 0.045, vol: 0.06 }); }
    function itemGet() {
      [784, 988, 1318.5].forEach(function (f, i) { tone({ type: 'triangle', freq: f, dur: 0.14, vol: 0.18, delay: i * 0.07 }); });
    }
    function starStart() {
      [659.3, 784, 1046.5, 1318.5, 1046.5, 1318.5, 1568].forEach(function (f, i) {
        tone({ type: 'triangle', freq: f, dur: 0.16, vol: 0.17, delay: i * 0.075 });
      });
    }
    function starNote(i) {
      var f = [1046.5, 1318.5, 1568, 1318.5][i % 4];
      tone({ type: 'triangle', freq: f, dur: 0.1, vol: 0.09 });
    }
    function balloon() {
      noise({ dur: 0.28, vol: 0.18, f0: 500, f1: 2200, q: 1.2 });
      tone({ type: 'sawtooth', freq: 320, freq2: 720, dur: 0.22, vol: 0.09 });
    }
    function splash() {
      noise({ dur: 0.42, vol: 0.26, f0: 1900, f1: 300, q: 0.8 });
      tone({ type: 'sine', freq: 620, freq2: 170, dur: 0.34, vol: 0.16 });
    }
    function jump() {
      tone({ type: 'sawtooth', freq: 260, freq2: 900, dur: 0.3, vol: 0.1 });
      noise({ dur: 0.36, vol: 0.16, f0: 500, f1: 2800, q: 1.1 });
    }
    function land() {
      tone({ type: 'sine', freq: 190, freq2: 68, dur: 0.2, vol: 0.3 });
      noise({ dur: 0.12, vol: 0.14, f0: 340, f1: 120, q: 0.9 });
    }
    function driftSpark(tier) {
      if (tier === 2) { tone({ type: 'triangle', freq: 1480, dur: 0.14, vol: 0.17 }); tone({ type: 'triangle', freq: 1975, dur: 0.18, vol: 0.15, delay: 0.05 }); }
      else { tone({ type: 'triangle', freq: 1046, dur: 0.12, vol: 0.16 }); tone({ type: 'triangle', freq: 1318, dur: 0.14, vol: 0.13, delay: 0.04 }); }
    }
    function miniTurbo(tier) {
      noise({ dur: tier === 2 ? 0.6 : 0.42, vol: 0.24, f0: 480, f1: 3600, q: 0.9 });
      tone({ type: 'sawtooth', freq: 200, freq2: tier === 2 ? 980 : 780, dur: tier === 2 ? 0.5 : 0.38, vol: 0.12 });
      if (tier === 2) tone({ type: 'triangle', freq: 660, freq2: 1760, dur: 0.45, vol: 0.1, delay: 0.02 });
    }
    function magnetOn() {
      tone({ type: 'sine', freq: 300, freq2: 900, dur: 0.4, vol: 0.16 });
      tone({ type: 'sine', freq: 600, freq2: 1600, dur: 0.42, vol: 0.12, delay: 0.1 });
    }
    function spinOut() { tone({ type: 'square', freq: 720, freq2: 160, dur: 0.5, vol: 0.12 }); }
    function engineStart() {
      if (!ensure() || engineOsc) return;
      engineOsc = ac.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 58;
      engineFilter = ac.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 360; engineFilter.Q.value = 1.0;
      engineGain = ac.createGain(); engineGain.gain.value = 0;
      engineOsc.connect(engineFilter); engineFilter.connect(engineGain); engineGain.connect(master);
      engineOsc.start();
      engineGain.gain.setTargetAtTime(0.03, ac.currentTime, 0.15);
    }
    function engineSet(pct, boosting) {
      if (!engineOsc || !ac) return;
      var f = 54 + 96 * pct + (boosting ? 48 : 0);
      engineOsc.frequency.setTargetAtTime(f, ac.currentTime, 0.06);
      engineFilter.frequency.setTargetAtTime(340 + 720 * pct + (boosting ? 520 : 0), ac.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(0.022 + 0.034 * pct, ac.currentTime, 0.12);
    }
    function engineStop() {
      if (!engineOsc || !ac) { engineOsc = null; engineGain = null; engineFilter = null; return; }
      var o = engineOsc;
      try { engineGain.gain.setTargetAtTime(0, ac.currentTime, 0.05); } catch (e) { /* ignore */ }
      setTimeout(function () { try { o.stop(); o.disconnect(); } catch (e) { /* ignore */ } }, 350);
      engineOsc = null; engineGain = null; engineFilter = null;
    }
    return {
      ensure: ensure, resume: resume, setMuted: setMuted, isMuted: isMuted, beep: beep, go: go, coin: coin, boost: boost, banana: banana, bump: bump, deny: deny, lap: lap, fanfare: fanfare,
      roulette: roulette, itemGet: itemGet, starStart: starStart, starNote: starNote, balloon: balloon, splash: splash, jump: jump, land: land, driftSpark: driftSpark, miniTurbo: miniTurbo, magnetOn: magnetOn, spinOut: spinOut,
      engineStart: engineStart, engineSet: engineSet, engineStop: engineStop
    };
  })();

  // ------------------------------------------------------------------
  // kart sprite builder (rear view, drawn for the player and rivals)
  // ------------------------------------------------------------------
  var RIVAL_PAL = {
    crimson: { main: '#E63946', dark: '#7A0E1A', light: '#FF9AA2', accent: '#FFFFFF', helmet: '#D92B3A', helmetLight: '#FFB3B8', helmetDark: '#8A0F1C' },
    emerald: { main: '#14B85A', dark: '#076436', light: '#8DF3C1', accent: '#FFFFFF', helmet: '#12A853', helmetLight: '#8DF3C1', helmetDark: '#065C30' },
    sunburst: { main: '#FF9F1C', dark: '#A85A00', light: '#FFD98A', accent: '#1E2740', helmet: '#FFB02E', helmetLight: '#FFE9B0', helmetDark: '#A85E00' }
  };

  // ---- kart rear sprite: glossy arcade-3D painter --------------------
  // Every kart is drawn once into a 520x400 canvas (rear view, ground at y≈386)
  // with layered gradients, specular highlights and contact shadows.
  // c.kartMeta holds the tire / tail-light / exhaust boxes so the game loop can
  // animate spinning treads, brake-light glow and exhaust flames on top.
  function kartShade(hex, k) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16), r = (n >> 16) & 255, g2 = (n >> 8) & 255, b = n & 255;
    if (k >= 0) { r += (255 - r) * k; g2 += (255 - g2) * k; b += (255 - b) * k; }
    else { r *= (1 + k); g2 *= (1 + k); b *= (1 + k); }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g2) + ',' + Math.round(b) + ')';
  }
  var KART_STYLE = {
    speedster: { tire: [16, 228, 140, 158, 38], bodyL: 120, bodyR: 400, bodyTop: 222, bodyBot: 344, wingL: 50, wingR: 470, wingTop: 150, wingH: 58, ex: [208, 312], exW: 44, exH: 74, lights: [[160, 284, 62, 16], [298, 284, 62, 16]] },
    gt: { tire: [10, 224, 144, 162, 36], bodyL: 112, bodyR: 408, bodyTop: 220, bodyBot: 346, wingL: 30, wingR: 490, wingTop: 146, wingH: 64, ex: [232, 288], exW: 46, exH: 80, lights: [[152, 282, 66, 17], [302, 282, 66, 17]] },
    buggy: { tire: [8, 220, 148, 166, 42], bodyL: 134, bodyR: 386, bodyTop: 228, bodyBot: 342, wingL: 60, wingR: 460, wingTop: 156, wingH: 52, ex: [208, 312], exW: 42, exH: 70, lights: [[166, 288, 54, 14], [300, 288, 54, 14]] },
    rocket: { tire: [16, 228, 140, 158, 38], bodyL: 128, bodyR: 392, bodyTop: 224, bodyBot: 342, wingL: 44, wingR: 476, wingTop: 150, wingH: 58, ex: [188, 260, 332], exW: 34, exH: 78, lights: [[158, 286, 58, 14], [304, 286, 58, 14]] },
    coupe: { tire: [20, 228, 138, 158, 40], bodyL: 112, bodyR: 408, bodyTop: 218, bodyBot: 346, wingL: 84, wingR: 436, wingTop: 156, wingH: 46, ex: [212, 308], exW: 46, exH: 74, lights: [[150, 282, 68, 16], [302, 282, 68, 16]] },
    f1: { tire: [4, 244, 152, 140, 34], bodyL: 186, bodyR: 334, bodyTop: 240, bodyBot: 340, wingL: 76, wingR: 444, wingTop: 136, wingH: 34, ex: [260], exW: 52, exH: 60, lights: [[254, 300, 12, 24]] },
    offroad: { tire: [6, 206, 154, 180, 44], bodyL: 124, bodyR: 396, bodyTop: 214, bodyBot: 336, wingL: 96, wingR: 424, wingTop: 176, wingH: 30, ex: [196, 324], exW: 40, exH: 72, lights: [[130, 262, 44, 16], [346, 262, 44, 16]] },
    muscle: { tire: [8, 226, 150, 160, 34], bodyL: 104, bodyR: 416, bodyTop: 224, bodyBot: 348, wingL: 70, wingR: 450, wingTop: 168, wingH: 28, ex: [196, 324], exW: 52, exH: 78, lights: [[140, 280, 58, 16], [322, 280, 58, 16]] }
  };

  function makeKartSprite(p, style) {
    style = style || 'speedster';
    var S = KART_STYLE[style] || KART_STYLE.speedster;
    var W = 520, H = 400;
    var c = makeCanvas(W, H), g = c.getContext('2d');
    var rr = function (x, y, w, h, r) { roundRectPath(g, x, y, w, h, r); };
    var meta = { tires: [], lights: [], exhausts: [] };

    // ---------- 1. contact shadow (soft ellipse + tight core) ----------
    g.save(); g.translate(260, 380); g.scale(1, 0.2);
    var sg = g.createRadialGradient(0, 0, 30, 0, 0, 262);
    sg.addColorStop(0, 'rgba(0,0,0,.62)'); sg.addColorStop(0.55, 'rgba(0,0,0,.40)'); sg.addColorStop(0.82, 'rgba(0,0,0,.16)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(0, 0, 262, 0, Math.PI * 2); g.fill();
    g.restore();

    // ---------- 2. style-specific pieces behind the body ----------
    if (style === 'rocket') {
      [46, 390].forEach(function (bx) {
        var bg2 = g.createLinearGradient(bx, 0, bx + 84, 0);
        bg2.addColorStop(0, p.dark); bg2.addColorStop(0.35, p.light); bg2.addColorStop(0.62, p.main); bg2.addColorStop(1, p.dark);
        g.fillStyle = bg2; rr(bx, 190, 84, 104, 32); g.fill();
        g.strokeStyle = 'rgba(6,10,26,.7)'; g.lineWidth = 5; rr(bx, 190, 84, 104, 32); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.4)'; rr(bx + 16, 198, 10, 66, 5); g.fill();
        g.fillStyle = '#1D2230'; g.beginPath(); g.ellipse(bx + 42, 288, 31, 13, 0, 0, 6.3); g.fill();
        var nz = g.createRadialGradient(bx + 42, 289, 2, bx + 42, 289, 22);
        nz.addColorStop(0, 'rgba(255,240,170,.98)'); nz.addColorStop(0.55, 'rgba(255,150,40,.85)'); nz.addColorStop(1, 'rgba(255,90,10,0)');
        g.fillStyle = nz; g.beginPath(); g.ellipse(bx + 42, 290, 20, 8, 0, 0, 6.3); g.fill();
      });
    }
    if (style === 'buggy' || style === 'offroad') {
      // roll cage hoop behind the driver
      var cageW = style === 'offroad' ? 20 : 16;
      g.strokeStyle = '#1B2130'; g.lineWidth = cageW; g.lineCap = 'round';
      g.beginPath(); g.moveTo(160, 292); g.quadraticCurveTo(154, 120, 260, 106); g.quadraticCurveTo(366, 120, 360, 292); g.stroke();
      g.strokeStyle = style === 'offroad' ? '#FFE14D' : 'rgba(255,255,255,.32)'; g.lineWidth = cageW * 0.34;
      g.beginPath(); g.moveTo(160, 292); g.quadraticCurveTo(154, 120, 260, 106); g.quadraticCurveTo(366, 120, 360, 292); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = cageW * 0.2;
      g.beginPath(); g.moveTo(171, 292); g.quadraticCurveTo(166, 136, 260, 121); g.stroke();
    }
    if (style === 'f1') {
      // halo hoop over the cockpit
      g.strokeStyle = '#14171F'; g.lineWidth = 15; g.lineCap = 'round';
      g.beginPath(); g.moveTo(196, 232); g.quadraticCurveTo(260, 122, 324, 232); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(198, 226); g.quadraticCurveTo(260, 122, 322, 226); g.stroke();
    }
    if (style === 'offroad') {
      // rear mud flaps
      g.fillStyle = '#13161F'; rr(2, 330, 60, 52, 8); g.fill(); rr(458, 330, 60, 52, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,.08)'; rr(6, 334, 52, 6, 3); g.fill(); rr(462, 334, 52, 6, 3); g.fill();
    }

    // ---------- 3. seat back + helmet (driver, behind the cowl) ----------
    g.fillStyle = '#1B2133'; rr(200, 146, 120, 100, 26); g.fill();
    g.fillStyle = 'rgba(255,255,255,.06)'; rr(206, 150, 108, 16, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.24)'; rr(212, 168, 40, 4, 2); g.fill(); rr(268, 168, 40, 4, 2); g.fill();

    function helmetPath() { g.beginPath(); g.moveTo(193, 152); g.arc(260, 150, 67, Math.PI, 0); g.lineTo(327, 156); g.quadraticCurveTo(260, 174, 193, 156); g.closePath(); }
    var hg = g.createRadialGradient(230, 96, 6, 260, 146, 96);
    hg.addColorStop(0, kartShade(p.helmetLight, 0.35)); hg.addColorStop(0.32, p.helmetLight); hg.addColorStop(0.6, p.helmet); hg.addColorStop(1, p.helmetDark);
    g.fillStyle = hg; helmetPath(); g.fill();
    g.save(); helmetPath(); g.clip();
    // centre racing stripe + sheen bands
    var hstripe = g.createLinearGradient(0, 76, 0, 176);
    hstripe.addColorStop(0, 'rgba(255,255,255,.95)'); hstripe.addColorStop(0.7, 'rgba(255,255,255,.82)'); hstripe.addColorStop(1, 'rgba(255,255,255,.3)');
    g.fillStyle = hstripe; g.fillRect(244, 72, 32, 104);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(244, 72, 9, 104); g.fillRect(270, 72, 6, 104);
    // top sky reflection band
    var href = g.createLinearGradient(0, 82, 0, 130);
    href.addColorStop(0, 'rgba(255,255,255,.55)'); href.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = href; g.beginPath(); g.ellipse(248, 100, 46, 16, -0.18, 0, 6.3); g.fill();
    // lower ambient occlusion
    var hao = g.createLinearGradient(0, 140, 0, 172);
    hao.addColorStop(0, 'rgba(0,0,0,0)'); hao.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = hao; g.fillRect(190, 140, 140, 40);
    g.restore();
    // goggle strap around the back of the helmet
    g.strokeStyle = '#12151F'; g.lineWidth = 12; g.lineCap = 'butt';
    g.beginPath(); g.arc(260, 150, 58, Math.PI * 0.06, Math.PI * 0.94); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.30)'; g.lineWidth = 3;
    g.beginPath(); g.arc(260, 150, 58, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    g.fillStyle = p.accent; rr(248, 190, 24, 16, 4); g.fill();
    g.strokeStyle = 'rgba(8,12,24,.6)'; g.lineWidth = 3; rr(248, 190, 24, 16, 4); g.stroke();
    // helmet outline + gloss crescent
    g.strokeStyle = 'rgba(6,10,24,.7)'; g.lineWidth = 5; helmetPath(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.arc(260, 150, 48, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    // fluttering scarf tail
    g.save();
    g.translate(300, 182);
    var scf = g.createLinearGradient(0, 0, 54, 26);
    scf.addColorStop(0, p.accent); scf.addColorStop(1, kShadeLocal(p.accent, -0.25));
    g.fillStyle = scf;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(26, -14, 56, 2); g.quadraticCurveTo(34, 8, 30, 22); g.quadraticCurveTo(14, 12, 0, 14); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(8,12,24,.45)'; g.lineWidth = 2.5; g.stroke();
    g.restore();

    // ---------- 4. rear tires + rims ----------
    var tireBoxes = [S.tire, [W - S.tire[0] - S.tire[2], S.tire[1], S.tire[2], S.tire[3], S.tire[4]]];
    var knobby = style === 'offroad';
    tireBoxes.forEach(function (tb, idx) {
      var x = tb[0], y = tb[1], w = tb[2], h = tb[3], r = tb[4];
      meta.tires.push([x, y, w, h, r]);
      // outer silhouette
      rr(x, y, w, h, r);
      var tg = g.createLinearGradient(x, 0, x + w, 0);
      tg.addColorStop(0, '#07090e'); tg.addColorStop(0.12, '#1a1e28'); tg.addColorStop(0.32, '#434b5e'); tg.addColorStop(0.5, '#2a3040'); tg.addColorStop(0.7, '#1b1f29'); tg.addColorStop(0.88, '#12151c'); tg.addColorStop(1, '#06080c');
      g.fillStyle = tg; rr(x, y, w, h, r); g.fill();
      g.save(); rr(x, y, w, h, r); g.clip();
      // vertical light: sky sheen on top, ambient occlusion at the bottom
      var vg = g.createLinearGradient(0, y, 0, y + h);
      vg.addColorStop(0, 'rgba(235,245,255,.34)'); vg.addColorStop(0.16, 'rgba(235,245,255,.06)'); vg.addColorStop(0.6, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
      g.fillStyle = vg; g.fillRect(x, y, w, h);
      // tread pattern
      if (knobby) {
        var rows = 7, rh = h / rows;
        for (var i2 = 0; i2 < rows; i2++) {
          for (var cx2 = 0; cx2 < 5; cx2++) {
            var bx2 = x + 6 + cx2 * (w - 12) / 5 + (i2 % 2) * 7;
            var bw2 = (w - 12) / 5 - 8, by2 = y + i2 * rh + 3;
            g.fillStyle = 'rgba(58,64,78,.95)'; rr(bx2, by2, Math.max(6, bw2), rh - 8, 5); g.fill();
            g.fillStyle = 'rgba(255,255,255,.10)'; rr(bx2 + 2, by2 + 2, Math.max(4, bw2 - 4), 4, 2); g.fill();
          }
        }
      } else {
        var n = 9, gap = h / n;
        for (var i3 = -1; i3 < n + 1; i3++) {
          var yy = y + i3 * gap + gap * 0.45;
          g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = Math.max(3, h * 0.036); g.lineJoin = 'round';
          g.beginPath(); g.moveTo(x - 2, yy + gap * 0.36); g.lineTo(x + w * 0.5, yy - gap * 0.14); g.lineTo(x + w + 2, yy + gap * 0.36); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = Math.max(1.4, h * 0.012);
          g.beginPath(); g.moveTo(x - 2, yy + gap * 0.36 - gap * 0.16); g.lineTo(x + w * 0.5, yy - gap * 0.14 - gap * 0.16); g.lineTo(x + w + 2, yy + gap * 0.36 - gap * 0.16); g.stroke();
        }
      }
      // sidewall shading arcs (roundness)
      var sw = g.createLinearGradient(x, 0, x + w, 0);
      sw.addColorStop(0, 'rgba(0,0,0,.55)'); sw.addColorStop(0.18, 'rgba(0,0,0,0)'); sw.addColorStop(0.82, 'rgba(0,0,0,0)'); sw.addColorStop(1, 'rgba(0,0,0,.6)');
      g.fillStyle = sw; g.fillRect(x, y, w, h);
      g.restore();
      // tire outline + rim light
      g.strokeStyle = 'rgba(4,7,16,.9)'; g.lineWidth = 6; rr(x, y, w, h, r); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.20)'; g.lineWidth = 3; rr(x + 7, y + 8, w - 14, h - 16, Math.max(8, r - 8)); g.stroke();
      // inner rim peeking at the inner bottom corner
      var rimX = x + w * (idx === 0 ? 0.66 : 0.34), rimY = y + h * 0.8, rimRx = w * 0.2, rimRy = h * 0.16;
      var rg = g.createLinearGradient(rimX - rimRx, rimY - rimRy, rimX + rimRx, rimY + rimRy);
      rg.addColorStop(0, '#f4f8ff'); rg.addColorStop(0.3, '#9aa6bd'); rg.addColorStop(0.55, '#e8eef9'); rg.addColorStop(0.8, '#6d7890'); rg.addColorStop(1, '#2c3345');
      g.fillStyle = rg; g.beginPath(); g.ellipse(rimX, rimY, rimRx, rimRy, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(8,12,24,.75)'; g.lineWidth = 4; g.beginPath(); g.ellipse(rimX, rimY, rimRx, rimRy, 0, 0, 6.3); g.stroke();
      g.fillStyle = '#151923'; g.beginPath(); g.ellipse(rimX, rimY, rimRx * 0.45, rimRy * 0.45, 0, 0, 6.3); g.fill();
      g.fillStyle = p.main; g.beginPath(); g.ellipse(rimX, rimY, rimRx * 0.3, rimRy * 0.3, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)';
      for (var b2 = 0; b2 < 5; b2++) {
        var ba = b2 * (Math.PI * 2 / 5) + 0.4;
        g.beginPath(); g.arc(rimX + Math.cos(ba) * rimRx * 0.68, rimY + Math.sin(ba) * rimRy * 0.68, Math.max(2, rimRx * 0.09), 0, 6.3); g.fill();
      }
    });

    // ---------- 5. chassis / rear diffuser / bumper ----------
    var bodyL = S.bodyL, bodyR = S.bodyR, bodyTop = S.bodyTop, bodyBot = S.bodyBot;
    var bumpL = bodyL + 4, bumpR = bodyR - 4;
    var dg = g.createLinearGradient(0, 318, 0, 386);
    dg.addColorStop(0, '#414a60'); dg.addColorStop(0.35, '#232938'); dg.addColorStop(1, '#080b13');
    g.fillStyle = dg; rr(bumpL, 318, bumpR - bumpL, 64, 18); g.fill();
    g.strokeStyle = 'rgba(4,7,16,.85)'; g.lineWidth = 5; rr(bumpL, 318, bumpR - bumpL, 64, 18); g.stroke();
    // diffuser fins
    g.fillStyle = 'rgba(6,9,16,.72)';
    var fins = style === 'f1' ? 7 : 5;
    for (var fi2 = 0; fi2 < fins; fi2++) {
      var fx2 = bumpL + 26 + fi2 * ((bumpR - bumpL - 52) / (fins - 1));
      rr(fx2 - 5, 334, 10, 40, 4); g.fill();
      g.fillStyle = 'rgba(255,255,255,.08)'; rr(fx2 - 5, 334, 3, 40, 2); g.fill(); g.fillStyle = 'rgba(6,9,16,.72)';
    }
    // top chrome highlight of the bumper
    g.fillStyle = 'rgba(255,255,255,.30)'; rr(bumpL + 14, 321, bumpR - bumpL - 28, 5, 2.5); g.fill();
    // bolts
    g.fillStyle = 'rgba(220,230,245,.8)';
    [[bumpL + 18, 328], [bumpR - 18, 328], [bumpL + 18, 370], [bumpR - 18, 370]].forEach(function (b3) { g.beginPath(); g.arc(b3[0], b3[1], 4, 0, 6.3); g.fill(); });

    // ---------- 6. exhaust mufflers ----------
    S.ex.forEach(function (ex) {
      var ew = S.exW, ey = 318, eh = 62;
      var eg = g.createLinearGradient(ex - ew / 2, 0, ex + ew / 2, 0);
      eg.addColorStop(0, '#2a3040'); eg.addColorStop(0.2, '#8d98af'); eg.addColorStop(0.42, '#f6f9ff'); eg.addColorStop(0.62, '#9aa5bb'); eg.addColorStop(0.84, '#3a4154'); eg.addColorStop(1, '#161a24');
      g.fillStyle = eg; rr(ex - ew / 2, ey, ew, eh, 13); g.fill();
      g.strokeStyle = 'rgba(4,7,16,.8)'; g.lineWidth = 4; rr(ex - ew / 2, ey, ew, eh, 13); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.35)'; rr(ex - ew / 2 + 6, ey + 6, 4, eh - 16, 2); g.fill();
      // tip opening + heat ring
      g.fillStyle = '#05070c'; g.beginPath(); g.ellipse(ex, ey + eh - 6, ew * 0.36, ew * 0.2, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(130,210,255,.9)'; g.lineWidth = 4; g.beginPath(); g.ellipse(ex, ey + eh - 6, ew * 0.42, ew * 0.24, 0, 0, 6.3); g.stroke();
      meta.exhausts.push([ex, ey + eh - 4, ew]);
    });

    // ---------- 7. body shell ----------
    if (style === 'f1') {
      // slim formula body + engine cover fin
      var fg = g.createLinearGradient(0, 210, 0, 344);
      fg.addColorStop(0, p.light); fg.addColorStop(0.3, p.main); fg.addColorStop(0.78, p.dark); fg.addColorStop(1, kartShade(p.dark, -0.3));
      g.fillStyle = fg;
      g.beginPath(); g.moveTo(196, 340); g.quadraticCurveTo(182, 316, 188, 276); g.quadraticCurveTo(200, 226, 260, 210); g.quadraticCurveTo(320, 226, 332, 276); g.quadraticCurveTo(338, 316, 324, 340); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(6,10,24,.72)'; g.lineWidth = 5; g.stroke();
      // shark fin
      g.fillStyle = p.dark; g.beginPath(); g.moveTo(250, 226); g.lineTo(260, 150); g.lineTo(270, 226); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(257, 222); g.lineTo(260, 154); g.lineTo(262, 222); g.closePath(); g.fill();
      // gloss highlight
      g.fillStyle = 'rgba(255,255,255,.30)'; g.beginPath(); g.ellipse(232, 262, 22, 46, 0.2, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)'; rr(240, 232, 40, 10, 5); g.fill();
    } else if (style === 'muscle') {
      var mg = g.createLinearGradient(0, 214, 0, 350);
      mg.addColorStop(0, p.light); mg.addColorStop(0.22, p.main); mg.addColorStop(0.66, p.dark); mg.addColorStop(1, kartShade(p.dark, -0.35));
      g.fillStyle = mg;
      g.beginPath(); g.moveTo(bodyL + 6, bodyBot); g.quadraticCurveTo(bodyL - 14, 316, bodyL + 4, 268); g.quadraticCurveTo(bodyL + 14, 232, bodyL + 62, bodyTop); g.lineTo(bodyR - 62, bodyTop); g.quadraticCurveTo(bodyR - 14, 232, bodyR - 4, 268); g.quadraticCurveTo(bodyR + 14, 316, bodyR - 6, bodyBot); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(6,10,24,.75)'; g.lineWidth = 5; g.stroke();
      // twin racing stripes
      g.save(); g.beginPath(); g.moveTo(bodyL + 6, bodyBot); g.quadraticCurveTo(bodyL - 14, 316, bodyL + 4, 268); g.quadraticCurveTo(bodyL + 14, 232, bodyL + 62, bodyTop); g.lineTo(bodyR - 62, bodyTop); g.quadraticCurveTo(bodyR - 14, 232, bodyR - 4, 268); g.quadraticCurveTo(bodyR + 14, 316, bodyR - 6, bodyBot); g.closePath(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.92)'; rr(226, bodyTop - 4, 22, 140, 0); g.fill(); rr(272, bodyTop - 4, 22, 140, 0); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)'; rr(226, bodyTop - 4, 5, 140, 0); g.fill(); rr(272, bodyTop - 4, 5, 140, 0); g.fill();
      // glass-like gloss band
      var gl1 = g.createLinearGradient(0, 236, 0, 300);
      gl1.addColorStop(0, 'rgba(255,255,255,.42)'); gl1.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl1; g.beginPath(); g.ellipse(178, 258, 52, 26, -0.22, 0, 6.3); g.fill();
      g.restore();
      // rear window slit
      g.fillStyle = '#0c0f18'; rr(238, 232, 44, 12, 5); g.fill();
    } else if (style === 'coupe') {
      var cg2 = g.createLinearGradient(0, 212, 0, 348);
      cg2.addColorStop(0, p.light); cg2.addColorStop(0.24, p.main); cg2.addColorStop(0.68, p.dark); cg2.addColorStop(1, kartShade(p.dark, -0.3));
      g.fillStyle = cg2;
      g.beginPath(); g.moveTo(bodyL + 8, bodyBot); g.quadraticCurveTo(bodyL - 18, 322, bodyL + 2, 272); g.quadraticCurveTo(bodyL + 20, 228, 168, bodyTop); g.lineTo(352, bodyTop); g.quadraticCurveTo(bodyR - 20, 228, bodyR - 2, 272); g.quadraticCurveTo(bodyR + 18, 322, bodyR - 8, bodyBot); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(6,10,24,.72)'; g.lineWidth = 5; g.stroke();
      // pinstripe arcs
      g.save(); g.beginPath(); g.moveTo(bodyL + 8, bodyBot); g.quadraticCurveTo(bodyL - 18, 322, bodyL + 2, 272); g.quadraticCurveTo(bodyL + 20, 228, 168, bodyTop); g.lineTo(352, bodyTop); g.quadraticCurveTo(bodyR - 20, 228, bodyR - 2, 272); g.quadraticCurveTo(bodyR + 18, 322, bodyR - 8, bodyBot); g.closePath(); g.clip();
      g.strokeStyle = 'rgba(255,255,255,.88)'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(168, 340); g.quadraticCurveTo(150, 286, 186, 234); g.stroke();
      g.beginPath(); g.moveTo(352, 340); g.quadraticCurveTo(370, 286, 334, 234); g.stroke();
      var cgl = g.createLinearGradient(0, 236, 0, 302);
      cgl.addColorStop(0, 'rgba(255,255,255,.48)'); cgl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = cgl; g.beginPath(); g.ellipse(190, 258, 56, 24, -0.2, 0, 6.3); g.fill();
      g.restore();
      // big star emblem
      g.fillStyle = 'rgba(255,255,255,.95)'; drawStar(g, 260, 300, 5, 30, 12.5); g.fill();
      g.strokeStyle = 'rgba(8,12,24,.5)'; g.lineWidth = 4; drawStar(g, 260, 300, 5, 30, 12.5); g.stroke();
      g.fillStyle = p.main; drawStar(g, 260, 300, 5, 15, 6.5); g.fill();
    } else {
      // speedster / gt / buggy / rocket / offroad share the rounded cowl
      var bodyInset = style === 'buggy' ? 16 : (style === 'offroad' ? 8 : 0);
      var bgl = g.createLinearGradient(0, 210, 0, 346);
      bgl.addColorStop(0, p.light); bgl.addColorStop(0.26, p.main); bgl.addColorStop(0.7, p.dark); bgl.addColorStop(1, kartShade(p.dark, -0.32));
      g.fillStyle = bgl;
      g.beginPath();
      g.moveTo(118 + bodyInset, 340); g.quadraticCurveTo(88 + bodyInset, 330, 95 + bodyInset, 280); g.quadraticCurveTo(104 + bodyInset, 226, 172, 218);
      g.lineTo(348, 218); g.quadraticCurveTo(416 - bodyInset, 226, 425 - bodyInset, 280); g.quadraticCurveTo(432 - bodyInset, 330, 402 - bodyInset, 340);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(6,10,24,.72)'; g.lineWidth = 5; g.stroke();
      // gloss highlight band on the upper cowl
      var bgl2 = g.createLinearGradient(0, 224, 0, 286);
      bgl2.addColorStop(0, 'rgba(255,255,255,.50)'); bgl2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = bgl2; g.beginPath(); g.ellipse(184, 250, 58, 17, -0.08, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.90)'; rr(198, 226, 124, 18, 9); g.fill();
      // side pods shading
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(136, 316, 30, 26, 0, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(384, 316, 30, 26, 0, 0, 6.3); g.fill();
      if (style === 'gt') {
        g.fillStyle = 'rgba(255,255,255,.9)'; rr(184, 246, 24, 94, 8); g.fill(); rr(312, 246, 24, 94, 8); g.fill();
        g.fillStyle = 'rgba(0,0,0,.14)'; rr(184, 246, 7, 94, 3); g.fill(); rr(312, 246, 7, 94, 3); g.fill();
      }
      if (style === 'offroad') {
        // spare tire bolted to the tail
        var spx = 260, spy = 292, spr = 50;
        g.fillStyle = '#10131b'; g.beginPath(); g.arc(spx, spy, spr, 0, 6.3); g.fill();
        var spg = g.createRadialGradient(spx - 14, spy - 16, 4, spx, spy, spr);
        spg.addColorStop(0, '#4a5266'); spg.addColorStop(0.5, '#232836'); spg.addColorStop(1, '#0a0c12');
        g.fillStyle = spg; g.beginPath(); g.arc(spx, spy, spr - 6, 0, 6.3); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 5;
        for (var si2 = 0; si2 < 10; si2++) { var sa = si2 * 0.628; g.beginPath(); g.moveTo(spx + Math.cos(sa) * (spr - 14), spy + Math.sin(sa) * (spr - 14)); g.lineTo(spx + Math.cos(sa) * (spr - 2), spy + Math.sin(sa) * (spr - 2)); g.stroke(); }
        g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 4; g.beginPath(); g.arc(spx, spy, spr, 0, 6.3); g.stroke();
        g.fillStyle = '#d7dfee'; g.beginPath(); g.arc(spx, spy, 16, 0, 6.3); g.fill();
        g.fillStyle = p.main; g.beginPath(); g.arc(spx, spy, 8, 0, 6.3); g.fill();
        // snorkel / jerry can accent
        g.fillStyle = p.accent; rr(238, 208, 44, 14, 7); g.fill();
      }
      // emblem
      g.strokeStyle = 'rgba(8,14,34,.55)'; g.lineWidth = 8; g.fillStyle = '#FFFFFF';
      if (style === 'gt') {
        g.beginPath(); g.moveTo(272, 270); g.lineTo(244, 308); g.lineTo(262, 308); g.lineTo(248, 334); g.lineTo(284, 294); g.lineTo(264, 294); g.closePath(); g.stroke(); g.fill();
      } else if (style === 'buggy') {
        g.beginPath(); g.moveTo(260, 270); g.lineTo(288, 298); g.lineTo(260, 326); g.lineTo(232, 298); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = p.dark; g.beginPath(); g.arc(260, 298, 9, 0, 6.3); g.fill();
      } else if (style === 'rocket') {
        g.beginPath(); g.moveTo(260, 268); g.lineTo(292, 326); g.lineTo(260, 312); g.lineTo(228, 326); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = p.dark; g.beginPath(); g.moveTo(260, 284); g.lineTo(272, 308); g.lineTo(260, 304); g.lineTo(248, 308); g.closePath(); g.fill();
      } else {
        drawStar(g, 260, 300, 5, 23, 10); g.stroke(); drawStar(g, 260, 300, 5, 20, 8.5); g.fill();
      }
      // panel lines
      g.strokeStyle = 'rgba(0,0,0,.24)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(176, 274); g.quadraticCurveTo(260, 286, 344, 274); g.stroke();
    }

    // ---------- 8. recessed LED tail lights ----------
    meta.lights = S.lights;
    S.lights.forEach(function (lt) {
      var lx = lt[0], ly = lt[1], lw = lt[2], lh = lt[3];
      // housing
      g.fillStyle = 'rgba(5,8,16,.85)'; rr(lx - 6, ly - 6, lw + 12, lh + 12, (lh + 12) / 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2.5; rr(lx - 6, ly - 6, lw + 12, lh + 12, (lh + 12) / 2); g.stroke();
      // LED bar
      var lg2 = g.createLinearGradient(0, ly, 0, ly + lh);
      lg2.addColorStop(0, '#ffd9c8'); lg2.addColorStop(0.35, '#ff5a3a'); lg2.addColorStop(0.75, '#d81a1a'); lg2.addColorStop(1, '#8a0c12');
      g.fillStyle = lg2; rr(lx, ly, lw, lh, lh / 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)';
      if (lw > lh) rr(lx + lh * 0.4, ly + lh * 0.22, Math.max(2, lw - lh * 0.8), lh * 0.24, lh * 0.12); else rr(lx + lw * 0.3, ly + lh * 0.16, lw * 0.4, lh * 0.68, lw * 0.2);
      g.fill();
      // glow
      var gg2 = g.createRadialGradient(lx + lw / 2, ly + lh / 2, 2, lx + lw / 2, ly + lh / 2, lw * 0.95);
      gg2.addColorStop(0, 'rgba(255,70,50,.55)'); gg2.addColorStop(0.5, 'rgba(255,50,40,.22)'); gg2.addColorStop(1, 'rgba(255,40,30,0)');
      g.fillStyle = gg2; g.beginPath(); g.ellipse(lx + lw / 2, ly + lh / 2, lw * 0.95, lw * 0.62, 0, 0, 6.3); g.fill();
    });

    // ---------- 9. rear spoiler / wing ----------
    var wl = S.wingL, wr = S.wingR, wt = S.wingTop, wh = S.wingH;
    if (style === 'offroad') {
      // roof light bar instead of a wing
      g.fillStyle = '#1a1f2b'; rr(wl - 8, wt + 6, wr - wl + 16, 22, 9); g.fill();
      g.strokeStyle = 'rgba(4,7,16,.8)'; g.lineWidth = 4; rr(wl - 8, wt + 6, wr - wl + 16, 22, 9); g.stroke();
      for (var li = 0; li < 5; li++) {
        var lx2 = wl + 14 + li * ((wr - wl - 28) / 4);
        var lg3 = g.createRadialGradient(lx2, wt + 17, 1, lx2, wt + 17, 20);
        lg3.addColorStop(0, '#fffbe0'); lg3.addColorStop(0.35, 'rgba(255,238,150,.9)'); lg3.addColorStop(1, 'rgba(255,220,80,0)');
        g.fillStyle = lg3; g.beginPath(); g.arc(lx2, wt + 17, 20, 0, 6.3); g.fill();
      }
    } else if (style === 'muscle') {
      // ducktail lip
      var dlg = g.createLinearGradient(0, wt, 0, wt + wh);
      dlg.addColorStop(0, p.light); dlg.addColorStop(0.4, p.main); dlg.addColorStop(1, p.dark);
      g.fillStyle = dlg; rr(wl, wt, wr - wl, wh, 10); g.fill();
      g.strokeStyle = 'rgba(6,10,24,.75)'; g.lineWidth = 5; rr(wl, wt, wr - wl, wh, 10); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.5)'; rr(wl + 16, wt + 4, wr - wl - 32, 5, 2.5); g.fill();
      g.fillStyle = 'rgba(0,0,0,.28)'; rr(wl + 8, wt + wh - 4, wr - wl - 16, 10, 5); g.fill();
    } else {
      if (style === 'f1') {
        // slim high wing on thin pylons
        g.fillStyle = '#1b1f2b'; rr(206, wt + wh - 2, 12, 110, 5); g.fill(); rr(302, wt + wh - 2, 12, 110, 5); g.fill();
        var wg2 = g.createLinearGradient(0, wt, 0, wt + wh);
        wg2.addColorStop(0, p.light); wg2.addColorStop(0.45, p.main); wg2.addColorStop(1, p.dark);
        g.fillStyle = wg2; rr(wl, wt, wr - wl, wh, 12); g.fill();
        g.strokeStyle = 'rgba(6,10,24,.78)'; g.lineWidth = 5; rr(wl, wt, wr - wl, wh, 12); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.55)'; rr(wl + 20, wt + 3, wr - wl - 40, 4, 2); g.fill();
        g.fillStyle = p.accent; rr(wl - 10, wt - 10, 20, wh + 32, 7); g.fill(); rr(wr - 10, wt - 10, 20, wh + 32, 7); g.fill();
        g.strokeStyle = 'rgba(6,10,24,.7)'; g.lineWidth = 4; rr(wl - 10, wt - 10, 20, wh + 32, 7); g.stroke(); rr(wr - 10, wt - 10, 20, wh + 32, 7); g.stroke();
      } else {
        // spoiler uprights
        g.fillStyle = p.dark; rr(150, wt + wh - 6, 28, 78, 8); g.fill(); rr(342, wt + wh - 6, 28, 78, 8); g.fill();
        g.fillStyle = 'rgba(255,255,255,.16)'; rr(153, wt + wh - 2, 7, 70, 3); g.fill();
        // curved glossy wing
        var wg3 = g.createLinearGradient(0, wt, 0, wt + wh);
        wg3.addColorStop(0, p.light); wg3.addColorStop(0.4, p.main); wg3.addColorStop(1, p.dark);
        g.fillStyle = wg3; rr(wl, wt, wr - wl, wh, 24); g.fill();
        g.strokeStyle = 'rgba(6,10,24,.76)'; g.lineWidth = 5; rr(wl, wt, wr - wl, wh, 24); g.stroke();
        // underside shadow
        g.fillStyle = 'rgba(0,0,0,.34)'; rr(wl + 12, wt + wh - 12, wr - wl - 24, 12, 6); g.fill();
        // gloss stripe
        g.fillStyle = 'rgba(255,255,255,.55)'; rr(wl + 34, wt + 8, Math.min(150, (wr - wl) * 0.36), 7, 3.5); g.fill();
        g.fillStyle = 'rgba(255,255,255,.24)'; rr(wl + 190, wt + 8, Math.min(90, (wr - wl) * 0.2), 6, 3); g.fill();
        // endplates
        g.fillStyle = p.accent; rr(wl - 24, wt - 16, 40, wh + 44, 12); g.fill(); rr(wr - 16, wt - 16, 40, wh + 44, 12); g.fill();
        g.strokeStyle = 'rgba(6,10,24,.7)'; g.lineWidth = 4; rr(wl - 24, wt - 16, 40, wh + 44, 12); g.stroke(); rr(wr - 16, wt - 16, 40, wh + 44, 12); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.5)'; rr(wl - 18, wt - 10, 10, wh + 30, 5); g.fill(); rr(wr - 10, wt - 10, 10, wh + 30, 5); g.fill();
      }
    }

    // ---------- 10. final gloss pass: rim light + ground bounce ----------
    g.save();
    g.globalCompositeOperation = 'lighter';
    var rimG = g.createLinearGradient(0, 200, 0, 250);
    rimG.addColorStop(0, 'rgba(255,255,255,.16)'); rimG.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rimG; rr(bodyL + 10, bodyTop - 2, (bodyR - bodyL) - 20, 34, 14); g.fill();
    g.restore();
    var cn = g.createRadialGradient(260, 386, 10, 260, 386, 180);
    cn.addColorStop(0, 'rgba(255,255,255,.10)'); cn.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cn; g.beginPath(); g.ellipse(260, 384, 170, 18, 0, 0, 6.3); g.fill();

    c.kartMeta = meta;
    return c;
  }
  function kShadeLocal(hex, k) { return kartShade(hex, k); }

  // ------------------------------------------------------------------
  // item / scenery sprites
  // ------------------------------------------------------------------
  function makeCoin() {
    var c = makeCanvas(140, 140), g = c.getContext('2d');
    var gl = g.createRadialGradient(70, 70, 18, 70, 70, 70);
    gl.addColorStop(0, 'rgba(255,220,80,.65)'); gl.addColorStop(1, 'rgba(255,220,80,0)');
    g.fillStyle = gl; g.fillRect(0, 0, 140, 140);
    var cg = g.createLinearGradient(0, 14, 0, 126); cg.addColorStop(0, '#FFF3AE'); cg.addColorStop(0.45, '#FFD23F'); cg.addColorStop(1, '#F29B0C');
    g.fillStyle = cg; g.beginPath(); g.arc(70, 70, 52, 0, 6.3); g.fill();
    g.strokeStyle = '#C47A00'; g.lineWidth = 6; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.88)'; g.lineWidth = 4; g.beginPath(); g.arc(70, 70, 40, 0, 6.3); g.stroke();
    g.strokeStyle = '#E08A00'; g.lineWidth = 5; drawStar(g, 70, 72, 5, 27, 12.5); g.stroke();
    g.fillStyle = '#FFFFFF'; drawStar(g, 70, 72, 5, 25, 11.5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(70, 70, 45, -2.5, -1.55); g.stroke();
    return c;
  }

  function makeBanana() {
    var c = makeCanvas(150, 110), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(75, 98, 54, 10, 0, 0, 6.3); g.fill();
    var yg = g.createLinearGradient(0, 30, 0, 104); yg.addColorStop(0, '#FFE960'); yg.addColorStop(1, '#F2B705');
    g.fillStyle = yg;
    g.beginPath(); g.moveTo(72, 62); g.quadraticCurveTo(30, 54, 12, 88); g.quadraticCurveTo(44, 98, 72, 80); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(78, 62); g.quadraticCurveTo(120, 54, 138, 88); g.quadraticCurveTo(106, 98, 78, 80); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(75, 56); g.quadraticCurveTo(56, 82, 58, 100); g.quadraticCurveTo(75, 108, 92, 100); g.quadraticCurveTo(94, 82, 75, 56); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,80,0,.45)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(70, 66); g.quadraticCurveTo(46, 68, 26, 86); g.stroke();
    g.beginPath(); g.moveTo(80, 66); g.quadraticCurveTo(104, 68, 124, 86); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(66, 66); g.quadraticCurveTo(40, 62, 22, 86); g.stroke();
    g.beginPath(); g.moveTo(84, 66); g.quadraticCurveTo(110, 62, 128, 86); g.stroke();
    g.fillStyle = '#8A5A1E'; roundRectPath(g, 68, 28, 14, 34, 6); g.fill();
    g.fillStyle = '#5F3B10'; g.beginPath(); g.arc(75, 28, 8, 0, 6.3); g.fill();
    return c;
  }

  function makeItemBox() {
    var c = makeCanvas(180, 180), g = c.getContext('2d');
    var gl = g.createRadialGradient(90, 90, 26, 90, 90, 90);
    gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(0.55, 'rgba(190,160,255,.3)'); gl.addColorStop(1, 'rgba(190,160,255,0)');
    g.fillStyle = gl; g.fillRect(0, 0, 180, 180);
    var hg = g.createLinearGradient(0, 26, 180, 154);
    hg.addColorStop(0, '#FF6FA8'); hg.addColorStop(0.28, '#FFB347'); hg.addColorStop(0.52, '#FFE94D'); hg.addColorStop(0.74, '#5FE08E'); hg.addColorStop(1, '#49B8FF');
    g.fillStyle = hg; roundRectPath(g, 26, 26, 128, 128, 30); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.96)'; g.lineWidth = 7; roundRectPath(g, 26, 26, 128, 128, 30); g.stroke();
    g.strokeStyle = 'rgba(70,30,120,.35)'; g.lineWidth = 3; roundRectPath(g, 34, 34, 112, 112, 24); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.45)'; roundRectPath(g, 44, 38, 40, 26, 12); g.fill();
    g.font = '900 96px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(70,26,110,.6)'; g.strokeText('?', 90, 96);
    g.fillStyle = '#FFFFFF'; g.fillText('?', 90, 96);
    return c;
  }

  function makeBalloon() {
    var c = makeCanvas(150, 170), g = c.getContext('2d');
    var bg = g.createRadialGradient(58, 54, 8, 78, 76, 72);
    bg.addColorStop(0, '#E4F7FF'); bg.addColorStop(0.4, '#6EC8FF'); bg.addColorStop(1, '#1D6DE0');
    g.fillStyle = bg; g.beginPath(); g.ellipse(75, 74, 58, 62, 0, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(10,40,100,.55)'; g.lineWidth = 5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(52, 50, 15, 20, -0.5, 0, 6.3); g.fill();
    g.fillStyle = '#2B7AF0'; g.beginPath(); g.moveTo(66, 132); g.lineTo(84, 132); g.lineTo(80, 150); g.lineTo(70, 150); g.closePath(); g.fill();
    g.strokeStyle = '#9AD4FF'; g.lineWidth = 5; g.beginPath(); g.moveTo(75, 150); g.quadraticCurveTo(90, 162, 72, 168); g.stroke();
    return c;
  }

  function makePalm() {
    var c = makeCanvas(200, 330), g = c.getContext('2d');
    g.strokeStyle = '#B9803F'; g.lineWidth = 26; g.lineCap = 'round';
    g.beginPath(); g.moveTo(104, 324); g.quadraticCurveTo(114, 240, 100, 170); g.stroke();
    g.strokeStyle = 'rgba(110,62,16,.5)'; g.lineWidth = 5;
    for (var i = 0; i < 6; i++) { var y = 312 - i * 24; g.beginPath(); g.moveTo(92 + (i % 2) * 4, y); g.lineTo(118 - (i % 2) * 4, y - 6); g.stroke(); }
    var cx = 100, cy = 162;
    var leaves = [[-155, 86, 34], [-108, 110, 32], [-52, 122, 30], [2, 116, 30], [56, 106, 32], [110, 88, 36], [154, 68, 34]];
    for (var k = 0; k < leaves.length; k++) {
      var ang = leaves[k][0], len = leaves[k][1], w = leaves[k][2];
      g.save(); g.translate(cx, cy); g.rotate(ang * Math.PI / 180);
      var lg = g.createLinearGradient(0, 0, len, 0); lg.addColorStop(0, '#2F9E44'); lg.addColorStop(0.6, '#4EC35B'); lg.addColorStop(1, '#2B8C3C');
      g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.55, -w, len, 6); g.quadraticCurveTo(len * 0.55, w, 0, 0); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(len * 0.5, 0, len - 4, 5); g.stroke();
      g.restore();
    }
    g.fillStyle = '#7A4B1E'; g.beginPath(); g.arc(90, 168, 10, 0, 6.3); g.fill(); g.beginPath(); g.arc(112, 170, 10, 0, 6.3); g.fill();
    return c;
  }

  function makeRoundTree(c1, c2, c3) {
    var c = makeCanvas(240, 320), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(120, 310, 80, 12, 0, 0, 6.3); g.fill();
    var tg = g.createLinearGradient(100, 0, 140, 0); tg.addColorStop(0, '#A8703A'); tg.addColorStop(0.5, '#8A5628'); tg.addColorStop(1, '#6B411C');
    g.fillStyle = tg; g.beginPath(); g.moveTo(104, 310); g.quadraticCurveTo(112, 240, 108, 186); g.lineTo(132, 186); g.quadraticCurveTo(128, 240, 136, 310); g.closePath(); g.fill();
    var blobs = [[86, 152, 56], [154, 152, 56], [120, 104, 62], [120, 180, 48]];
    for (var i = 0; i < blobs.length; i++) {
      var x = blobs[i][0], y = blobs[i][1], r = blobs[i][2];
      var rg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 4, x, y, r);
      rg.addColorStop(0, c1); rg.addColorStop(0.55, c2); rg.addColorStop(1, c3);
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.26)';
    g.beginPath(); g.arc(98, 86, 20, 0, 6.3); g.fill();
    g.beginPath(); g.arc(64, 134, 12, 0, 6.3); g.fill();
    return c;
  }

  function makeBush() {
    var c = makeCanvas(200, 120), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(100, 110, 84, 10, 0, 0, 6.3); g.fill();
    var blobs = [[58, 78, 40], [100, 62, 46], [144, 80, 38], [100, 92, 40]];
    for (var i = 0; i < blobs.length; i++) {
      var x = blobs[i][0], y = blobs[i][1], r = blobs[i][2];
      var rg = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 3, x, y, r);
      rg.addColorStop(0, '#8FE26A'); rg.addColorStop(0.6, '#45B855'); rg.addColorStop(1, '#2C8F45');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
    g.fillStyle = '#FFE066'; g.beginPath(); g.arc(76, 72, 6, 0, 6.3); g.fill(); g.beginPath(); g.arc(126, 62, 6, 0, 6.3); g.fill(); g.beginPath(); g.arc(108, 84, 5, 0, 6.3); g.fill();
    return c;
  }

  function makeFlagPole() {
    var c = makeCanvas(140, 300), g = c.getContext('2d');
    var pg = g.createLinearGradient(22, 0, 42, 0); pg.addColorStop(0, '#D9DEE8'); pg.addColorStop(0.5, '#F7F9FC'); pg.addColorStop(1, '#9AA4B8');
    g.fillStyle = pg; g.fillRect(24, 26, 12, 270);
    g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(30, 24, 11, 0, 6.3); g.fill();
    var fx = 36, fy = 34, fw = 98, fh = 64;
    g.save();
    g.beginPath();
    g.moveTo(fx, fy);
    g.quadraticCurveTo(fx + fw * 0.5, fy - 10, fx + fw, fy + 4);
    g.lineTo(fx + fw, fy + 4 + fh);
    g.quadraticCurveTo(fx + fw * 0.5, fy + fh - 8, fx, fy + fh);
    g.closePath(); g.clip();
    var cols = 5, rows = 3;
    for (var r = 0; r < rows; r++) for (var cc = 0; cc < cols; cc++) {
      g.fillStyle = ((r + cc) & 1) ? '#FFFFFF' : '#1B2130';
      g.fillRect(fx + cc * (fw / cols), fy - 14 + r * (fh / rows), fw / cols + 1, fh / rows + 14);
    }
    g.restore();
    g.strokeStyle = 'rgba(12,18,40,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo(fx + fw * 0.5, fy - 10, fx + fw, fy + 4); g.stroke();
    return c;
  }

  function makeTireStack() {
    var c = makeCanvas(200, 130), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(100, 120, 86, 10, 0, 0, 6.3); g.fill();
    for (var i = 0; i < 3; i++) {
      var y = 96 - i * 26, x = 100 + (i === 1 ? 6 : 0);
      g.fillStyle = i % 2 ? '#232834' : '#1A1E28';
      roundRectPath(g, x - 74, y - 18, 148, 42, 18); g.fill();
      g.fillStyle = '#0C0E14'; g.beginPath(); g.ellipse(x, y - 12, 46, 10, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 4; roundRectPath(g, x - 68, y - 13, 136, 32, 14); g.stroke();
    }
    return c;
  }

  function makeGrandstand(v) {
    var c = makeCanvas(460, 240), g = c.getContext('2d');
    var roofA = v ? '#FF3B30' : '#1E7BFF', roofB = '#FFFFFF';
    var bg = g.createLinearGradient(0, 92, 0, 236); bg.addColorStop(0, '#6B7AA0'); bg.addColorStop(1, '#333F62');
    g.fillStyle = bg; roundRectPath(g, 16, 92, 428, 144, 12); g.fill();
    var cols = ['#FFD23F', '#FF5A5A', '#5FD3FF', '#7CFFB2', '#FFFFFF', '#FF9AD5', '#FFA53D'];
    var k = v * 3 + 5;
    for (var r = 0; r < 4; r++) for (var i = 0; i < 15; i++) {
      k = (k * 7 + 13) % 97;
      g.fillStyle = cols[k % cols.length];
      g.beginPath(); g.arc(38 + i * 26 + (r % 2) * 8, 112 + r * 22, 7.5, 0, 6.3); g.fill();
    }
    g.fillStyle = '#111936'; g.fillRect(16, 204, 428, 32);
    g.fillStyle = '#FFD23F'; g.font = '900 24px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(v ? 'GO! GO! GO!' : 'TURBO RACE', 230, 221);
    g.fillStyle = roofA; g.beginPath(); g.moveTo(0, 84); g.lineTo(460, 84); g.lineTo(444, 52); g.lineTo(16, 52); g.closePath(); g.fill();
    g.save(); g.beginPath(); g.moveTo(0, 84); g.lineTo(460, 84); g.lineTo(444, 52); g.lineTo(16, 52); g.closePath(); g.clip();
    g.fillStyle = roofB;
    for (var s = 0; s < 8; s++) g.fillRect(10 + s * 60, 50, 30, 40);
    g.restore();
    g.fillStyle = '#20263A'; g.fillRect(22, 84, 10, 90); g.fillRect(428, 84, 10, 90);
    g.strokeStyle = 'rgba(8,14,34,.5)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 84); g.lineTo(460, 84); g.stroke();
    return c;
  }

  function makeBillboard(text, c1, c2, fg) {
    var c = makeCanvas(320, 250), g = c.getContext('2d');
    g.fillStyle = '#39415A'; g.fillRect(78, 170, 18, 80); g.fillRect(224, 170, 18, 80);
    var bg = g.createLinearGradient(0, 14, 0, 180); bg.addColorStop(0, c2); bg.addColorStop(1, c1);
    g.fillStyle = bg; roundRectPath(g, 10, 12, 300, 168, 20); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 8; roundRectPath(g, 10, 12, 300, 168, 20); g.stroke();
    g.strokeStyle = 'rgba(8,14,34,.55)'; g.lineWidth = 3; roundRectPath(g, 18, 20, 284, 152, 14); g.stroke();
    g.fillStyle = '#fff'; [[34, 34], [286, 34], [34, 158], [286, 158]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 5, 0, 6.3); g.fill(); });
    var fs = 60;
    g.font = 'italic 900 ' + fs + 'px "Arial Black", Impact, sans-serif';
    while (g.measureText(text).width > 252 && fs > 20) { fs -= 2; g.font = 'italic 900 ' + fs + 'px "Arial Black", Impact, sans-serif'; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(8,14,34,.55)'; g.strokeText(text, 160, 98);
    g.fillStyle = fg; g.fillText(text, 160, 98);
    return c;
  }

  function makeUmbrella() {
    var c = makeCanvas(220, 220), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(110, 208, 60, 9, 0, 0, 6.3); g.fill();
    g.fillStyle = '#8A93A8'; g.fillRect(106, 90, 8, 116);
    var cx = 110, cy = 96, r = 96;
    var cols = ['#FF4D4D', '#FFFFFF', '#FF4D4D', '#FFFFFF', '#FF4D4D'];
    for (var i = 0; i < 5; i++) {
      var a0 = Math.PI + (i / 5) * Math.PI, a1 = Math.PI + ((i + 1) / 5) * Math.PI;
      g.fillStyle = cols[i];
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(30,20,30,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.stroke();
    g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke();
    g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(cx, cy - r, 8, 0, 6.3); g.fill();
    return c;
  }

  function makeLighthouse() {
    var c = makeCanvas(180, 420), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(90, 406, 72, 12, 0, 0, 6.3); g.fill();
    g.save();
    g.beginPath(); g.moveTo(56, 404); g.lineTo(72, 120); g.lineTo(108, 120); g.lineTo(124, 404); g.closePath(); g.clip();
    g.fillStyle = '#FFFFFF'; g.fillRect(40, 100, 100, 320);
    g.fillStyle = '#E63946';
    for (var i = 0; i < 4; i++) g.fillRect(40, 150 + i * 68, 100, 34);
    g.restore();
    g.strokeStyle = 'rgba(20,26,48,.5)'; g.lineWidth = 4; g.beginPath(); g.moveTo(56, 404); g.lineTo(72, 120); g.lineTo(108, 120); g.lineTo(124, 404); g.stroke();
    g.fillStyle = '#39415A'; g.fillRect(58, 104, 64, 18);
    g.fillStyle = '#FFE066'; g.fillRect(72, 62, 36, 44);
    g.strokeStyle = '#39415A'; g.lineWidth = 4; g.strokeRect(72, 62, 36, 44);
    g.fillStyle = 'rgba(255,240,160,.35)'; g.beginPath(); g.arc(90, 84, 46, 0, 6.3); g.fill();
    g.fillStyle = '#E63946'; g.beginPath(); g.moveTo(66, 62); g.lineTo(90, 26); g.lineTo(114, 62); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,26,48,.5)'; g.lineWidth = 3; g.stroke();
    return c;
  }

  function makeCloudPuff() {
    var c = makeCanvas(300, 170), g = c.getContext('2d');
    function draw(col, dy, r2) {
      g.fillStyle = col; g.beginPath();
      g.arc(80, 112 + dy, 46 * r2, 0, 6.3); g.arc(132, 84 + dy, 62 * r2, 0, 6.3); g.arc(196, 96 + dy, 52 * r2, 0, 6.3); g.arc(236, 122 + dy, 36 * r2, 0, 6.3); g.arc(140, 128 + dy, 48 * r2, 0, 6.3);
      g.fill();
    }
    draw('rgba(150,120,255,.5)', 10, 0.98);
    draw('#FFFFFF', 0, 1);
    return c;
  }

  function makeGoldCloud() {
    var c = makeCanvas(300, 170), g = c.getContext('2d');
    function draw(col, dy, r2) {
      g.fillStyle = col; g.beginPath();
      g.arc(80, 112 + dy, 46 * r2, 0, 6.3); g.arc(132, 84 + dy, 62 * r2, 0, 6.3); g.arc(196, 96 + dy, 52 * r2, 0, 6.3); g.arc(236, 122 + dy, 36 * r2, 0, 6.3); g.arc(140, 128 + dy, 48 * r2, 0, 6.3);
      g.fill();
    }
    draw('rgba(255,180,110,.7)', 10, 0.98);
    draw('#FFF7E0', 0, 1);
    return c;
  }

  function makeRainbowArch() {
    var c = makeCanvas(520, 340), g = c.getContext('2d');
    var cols = ['#FF4D6D', '#FF8A3D', '#FFD23F', '#4FE36B', '#3EC9FF', '#7C7CFF'];
    g.lineCap = 'butt';
    for (var i = 0; i < cols.length; i++) {
      g.strokeStyle = cols[i]; g.lineWidth = 18;
      g.beginPath(); g.arc(260, 330, 300 - i * 18, Math.PI, 0); g.stroke();
    }
    g.fillStyle = '#FFFFFF';
    for (var k = 0; k < 9; k++) {
      var a = Math.PI + (k + 0.5) / 9 * Math.PI, r = 312;
      drawStar(g, 260 + Math.cos(a) * r, 330 + Math.sin(a) * r, 4, 9, 3.5); g.fill();
    }
    g.fillStyle = '#FFD23F'; roundRectPath(g, 10, 262, 40, 78, 10); g.fill(); roundRectPath(g, 470, 262, 40, 78, 10); g.fill();
    return c;
  }

  function makeStarTotem() {
    var c = makeCanvas(140, 300), g = c.getContext('2d');
    var pg = g.createLinearGradient(0, 120, 0, 300); pg.addColorStop(0, '#7CE8FF'); pg.addColorStop(0.5, '#5B7CFF'); pg.addColorStop(1, '#3B2AA8');
    g.fillStyle = pg; roundRectPath(g, 48, 130, 44, 168, 18); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 4; roundRectPath(g, 48, 130, 44, 168, 18); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; roundRectPath(g, 56, 140, 10, 140, 5); g.fill();
    var gl = g.createRadialGradient(70, 74, 6, 70, 74, 70); gl.addColorStop(0, 'rgba(255,236,120,.8)'); gl.addColorStop(1, 'rgba(255,236,120,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(70, 74, 70, 0, 6.3); g.fill();
    var sg = g.createLinearGradient(0, 20, 0, 130); sg.addColorStop(0, '#FFF7B8'); sg.addColorStop(1, '#FFB21F');
    g.fillStyle = sg; drawStar(g, 70, 74, 5, 54, 24); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; drawStar(g, 70, 74, 5, 54, 24); g.stroke();
    return c;
  }

  // ---------------- NEW theme sprites ----------------
  function makePine() {
    var c = makeCanvas(240, 340), g = c.getContext('2d');
    g.fillStyle = 'rgba(40,70,110,.22)'; g.beginPath(); g.ellipse(120, 330, 74, 12, 0, 0, 6.3); g.fill();
    g.fillStyle = '#7A5238'; g.fillRect(104, 270, 32, 60);
    var tiers = [[120, 40, 210, 100], [120, 120, 250, 150], [120, 205, 290, 200]];
    for (var i = 0; i < tiers.length; i++) {
      var cx = tiers[i][0], ty = tiers[i][1], bot = tiers[i][3], half = tiers[i][2] / 2;
      var tg = g.createLinearGradient(0, ty, 0, bot); tg.addColorStop(0, '#2E9C86'); tg.addColorStop(1, '#146B5E');
      g.fillStyle = tg; g.beginPath(); g.moveTo(cx, ty); g.lineTo(cx + half, bot); g.lineTo(cx - half, bot); g.closePath(); g.fill();
      // snow cap
      g.fillStyle = '#F4FBFF';
      g.beginPath(); g.moveTo(cx, ty); g.lineTo(cx + half * 0.42, ty + (bot - ty) * 0.42); g.quadraticCurveTo(cx + half * 0.1, ty + (bot - ty) * 0.34, cx, ty + (bot - ty) * 0.5); g.quadraticCurveTo(cx - half * 0.16, ty + (bot - ty) * 0.32, cx - half * 0.42, ty + (bot - ty) * 0.42); g.closePath(); g.fill();
    }
    return c;
  }

  function makeSnowman() {
    var c = makeCanvas(200, 250), g = c.getContext('2d');
    g.fillStyle = 'rgba(40,70,110,.22)'; g.beginPath(); g.ellipse(100, 240, 64, 10, 0, 0, 6.3); g.fill();
    function ball(x, y, r) {
      var rg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 3, x, y, r);
      rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.7, '#E2F2FF'); rg.addColorStop(1, '#A8CFEF');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(70,110,160,.4)'; g.lineWidth = 3; g.stroke();
    }
    ball(100, 190, 46); ball(100, 128, 34); ball(100, 78, 26);
    g.fillStyle = '#2B3A55'; g.fillRect(76, 54, 48, 10); g.fillRect(84, 26, 32, 30);
    g.fillStyle = '#FF7043'; g.beginPath(); g.moveTo(100, 78); g.lineTo(130, 86); g.lineTo(100, 92); g.closePath(); g.fill();
    g.fillStyle = '#22304A'; g.beginPath(); g.arc(91, 72, 3.5, 0, 6.3); g.fill(); g.beginPath(); g.arc(109, 72, 3.5, 0, 6.3); g.fill();
    g.fillStyle = '#E63946'; roundRectPath(g, 72, 104, 56, 14, 7); g.fill();
    g.fillRect(108, 112, 14, 34);
    g.strokeStyle = '#8A5A2B'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(70, 132); g.lineTo(30, 112); g.stroke(); g.beginPath(); g.moveTo(130, 132); g.lineTo(170, 112); g.stroke();
    return c;
  }

  function makeIceCrystal() {
    var c = makeCanvas(260, 260), g = c.getContext('2d');
    function shard(x, y, w, h, tilt, c1, c2) {
      g.save(); g.translate(x, y); g.rotate(tilt);
      var lg = g.createLinearGradient(0, -h, 0, 0); lg.addColorStop(0, c1); lg.addColorStop(1, c2);
      g.fillStyle = lg; g.beginPath(); g.moveTo(0, -h); g.lineTo(w, -h * 0.36); g.lineTo(w * 0.72, 0); g.lineTo(-w * 0.72, 0); g.lineTo(-w, -h * 0.36); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(0, -h); g.lineTo(w * 0.3, -h * 0.4); g.lineTo(0, 0); g.lineTo(-w * 0.24, -h * 0.42); g.closePath(); g.fill();
      g.restore();
    }
    shard(96, 250, 36, 170, -0.2, '#CFF6FF', '#4BA9E8');
    shard(170, 250, 42, 200, 0.14, '#D9FAFF', '#3E93DA');
    shard(130, 252, 46, 240, -0.02, '#EAFBFF', '#54B4F0');
    return c;
  }

  function makeIceArch() {
    var c = makeCanvas(640, 440), g = c.getContext('2d');
    // side crystal columns
    function col(x) {
      var lg = g.createLinearGradient(x, 60, x, 440); lg.addColorStop(0, '#DFF9FF'); lg.addColorStop(0.5, '#63BDF0'); lg.addColorStop(1, '#2C6FC0');
      g.fillStyle = lg; g.beginPath(); g.moveTo(x - 46, 440); g.lineTo(x - 36, 150); g.lineTo(x - 10, 70); g.lineTo(x + 22, 120); g.lineTo(x + 52, 190); g.lineTo(x + 48, 440); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 5; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x - 22, 190, 12, 230);
    }
    col(66); col(574);
    // arch beam with icicles
    var ag = g.createLinearGradient(0, 0, 0, 130); ag.addColorStop(0, '#FFFFFF'); ag.addColorStop(0.5, '#BDEBFF'); ag.addColorStop(1, '#63BDF0');
    g.fillStyle = ag; g.beginPath(); g.moveTo(0, 84); g.quadraticCurveTo(320, -30, 640, 84); g.lineTo(640, 130); g.quadraticCurveTo(320, 30, 0, 130); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#E9FAFF';
    for (var i = 0; i < 11; i++) {
      var x = 30 + i * 58, hgt = 26 + (i % 3) * 16;
      g.beginPath(); g.moveTo(x - 10, 96); g.lineTo(x + 10, 96); g.lineTo(x, 96 + hgt); g.closePath(); g.fill();
    }
    // snow caps
    g.fillStyle = '#FFFFFF';
    for (var k = 0; k < 5; k++) { g.beginPath(); g.ellipse(80 + k * 120, 70, 52, 20, 0, 0, 6.3); g.fill(); }
    return c;
  }

  function makeVolcano() {
    var c = makeCanvas(560, 420), g = c.getContext('2d');
    var vg = g.createLinearGradient(0, 80, 0, 420); vg.addColorStop(0, '#4A2A30'); vg.addColorStop(1, '#1C1016');
    g.fillStyle = vg; g.beginPath(); g.moveTo(20, 420); g.lineTo(210, 110); g.lineTo(280, 84); g.lineTo(350, 110); g.lineTo(540, 420); g.closePath(); g.fill();
    var cg = g.createRadialGradient(280, 92, 8, 280, 92, 110); cg.addColorStop(0, 'rgba(255,230,120,.95)'); cg.addColorStop(0.4, 'rgba(255,120,30,.75)'); cg.addColorStop(1, 'rgba(255,80,0,0)');
    g.fillStyle = cg; g.beginPath(); g.ellipse(280, 92, 110, 48, 0, 0, 6.3); g.fill();
    g.fillStyle = '#FFB02E'; g.beginPath(); g.ellipse(280, 92, 46, 16, 0, 0, 6.3); g.fill();
    g.fillStyle = '#FFE066'; g.beginPath(); g.ellipse(280, 92, 22, 8, 0, 0, 6.3); g.fill();
    // lava streaks
    g.strokeStyle = '#FF7A1A'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(262, 100); g.quadraticCurveTo(236, 220, 210, 420); g.stroke();
    g.beginPath(); g.moveTo(298, 100); g.quadraticCurveTo(330, 250, 356, 420); g.stroke();
    g.strokeStyle = '#FFE066'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(262, 100); g.quadraticCurveTo(236, 220, 210, 420); g.stroke();
    g.beginPath(); g.moveTo(298, 100); g.quadraticCurveTo(330, 250, 356, 420); g.stroke();
    return c;
  }

  function makeObsidianRock() {
    var c = makeCanvas(240, 320), g = c.getContext('2d');
    var rg = g.createLinearGradient(0, 30, 0, 320); rg.addColorStop(0, '#3A2C3C'); rg.addColorStop(1, '#140E18');
    g.fillStyle = rg; g.beginPath(); g.moveTo(30, 320); g.lineTo(70, 150); g.lineTo(104, 90); g.lineTo(130, 30); g.lineTo(160, 100); g.lineTo(196, 190); g.lineTo(214, 320); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,130,40,.72)'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(130, 30); g.lineTo(160, 100); g.lineTo(196, 190); g.stroke();
    g.beginPath(); g.moveTo(104, 90); g.lineTo(70, 150); g.stroke();
    g.strokeStyle = 'rgba(255,180,80,.4)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(114, 176); g.lineTo(150, 230); g.lineTo(128, 300); g.stroke();
    return c;
  }

  function makeLavaPool() {
    var c = makeCanvas(320, 130), g = c.getContext('2d');
    var lg = g.createRadialGradient(160, 70, 10, 160, 70, 150); lg.addColorStop(0, '#FFF3A8'); lg.addColorStop(0.35, '#FFA62E'); lg.addColorStop(0.75, '#E2400C'); lg.addColorStop(1, 'rgba(120,20,0,0)');
    g.fillStyle = lg; g.beginPath(); g.ellipse(160, 72, 150, 56, 0, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(255,240,170,.9)';
    [[96, 62, 12], [150, 82, 16], [206, 58, 10], [240, 88, 8]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, 6.3); g.fill(); });
    return c;
  }

  function makeGoldTower() {
    var c = makeCanvas(240, 440), g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 120, 0, 440); bg.addColorStop(0, '#FFF1D6'); bg.addColorStop(1, '#E8B98A');
    g.fillStyle = bg; roundRectPath(g, 62, 150, 116, 290, 10); g.fill();
    g.strokeStyle = 'rgba(120,70,30,.45)'; g.lineWidth = 5; roundRectPath(g, 62, 150, 116, 290, 10); g.stroke();
    g.fillStyle = '#F7C56A'; g.fillRect(52, 136, 136, 22);
    g.fillStyle = '#D9785A'; g.beginPath(); g.moveTo(46, 138); g.lineTo(120, 44); g.lineTo(194, 138); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,70,30,.45)'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#FFE066'; g.beginPath(); g.arc(120, 44, 9, 0, 6.3); g.fill();
    g.fillStyle = '#7FB6E8';
    [[82, 190], [134, 190], [82, 250], [134, 250], [82, 310], [134, 310]].forEach(function (w) { roundRectPath(g, w[0], w[1], 26, 38, 10); g.fill(); });
    g.fillStyle = '#FFE08A'; g.fillRect(96, 372, 48, 68);
    return c;
  }

  function makeCastleArch() {
    var c = makeCanvas(640, 420), g = c.getContext('2d');
    var sg = g.createLinearGradient(0, 60, 0, 420); sg.addColorStop(0, '#FFF3D9'); sg.addColorStop(0.5, '#FFD79A'); sg.addColorStop(1, '#E9A860');
    g.fillStyle = sg;
    g.beginPath(); g.moveTo(20, 420); g.lineTo(20, 130); g.quadraticCurveTo(320, -30, 620, 130); g.lineTo(620, 420); g.lineTo(520, 420); g.lineTo(520, 190); g.quadraticCurveTo(320, 40, 120, 190); g.lineTo(120, 420); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(140,80,30,.45)'; g.lineWidth = 6; g.stroke();
    // crenellations on top
    g.fillStyle = '#FFF3D9';
    for (var i = 0; i < 9; i++) g.fillRect(70 + i * 60, 96 - Math.abs(4 - i) * 10, 34, 30);
    g.fillStyle = '#E0768C';
    for (var k = 0; k < 5; k++) { g.beginPath(); g.moveTo(90 + k * 112, 100); g.lineTo(122 + k * 112, 56); g.lineTo(154 + k * 112, 100); g.closePath(); g.fill(); }
    g.fillStyle = '#7FB6E8';
    g.beginPath(); g.arc(320, 112, 22, 0, 6.3); g.fill();
    return c;
  }

  // ---- apartment town sprites ----
  function makeAptBuilding(idx) {
    var c = makeCanvas(280, 560), g = c.getContext('2d');
    var bodies = [['#FFE7D6', '#F6C9B4', '#F29B7E'], ['#E3F1FF', '#BFDCF7', '#7FB4E6'], ['#FFF3C9', '#F6DD9A', '#E8B95A'], ['#F3E6FF', '#D9C2F2', '#B18BE0']];
    var b = bodies[idx % bodies.length];
    var bg = g.createLinearGradient(0, 60, 0, 560); bg.addColorStop(0, b[0]); bg.addColorStop(1, b[1]);
    g.fillStyle = bg; roundRectPath(g, 40, 70, 200, 490, 12); g.fill();
    g.strokeStyle = 'rgba(90,60,50,.35)'; g.lineWidth = 6; roundRectPath(g, 40, 70, 200, 490, 12); g.stroke();
    // roof cap & accent stripe
    g.fillStyle = b[2]; roundRectPath(g, 28, 46, 224, 34, 10); g.fill();
    g.fillStyle = b[2]; g.fillRect(40, 118, 200, 12);
    // windows
    for (var r = 0; r < 9; r++) for (var cc = 0; cc < 4; cc++) {
      var wx = 56 + cc * 44, wy = 150 + r * 44;
      var lit = ((r * 7 + cc * 3 + idx * 5) % 4) === 0;
      g.fillStyle = lit ? '#FFE08A' : '#9FD3F2';
      roundRectPath(g, wx, wy, 32, 26, 5); g.fill();
      g.strokeStyle = 'rgba(70,90,120,.35)'; g.lineWidth = 3; roundRectPath(g, wx, wy, 32, 26, 5); g.stroke();
    }
    // entrance canopy
    g.fillStyle = b[2]; roundRectPath(g, 110, 516, 60, 44, 8); g.fill();
    g.fillStyle = '#5A6B8A'; g.fillRect(128, 528, 24, 32);
    // little tree base
    g.fillStyle = '#4FB35F'; g.beginPath(); g.arc(80, 548, 22, 0, 6.3); g.arc(200, 550, 20, 0, 6.3); g.fill();
    return c;
  }

  function makeShop(kind) {
    var c = makeCanvas(320, 280), g = c.getContext('2d');
    var main = kind === 'mart' ? '#4FC26B' : '#F59A5C';
    var dark = kind === 'mart' ? '#2C8B49' : '#C26A32';
    var bg = g.createLinearGradient(0, 90, 0, 276); bg.addColorStop(0, '#FFF6E6'); bg.addColorStop(1, '#F1DCC2');
    g.fillStyle = bg; roundRectPath(g, 24, 92, 272, 184, 12); g.fill();
    g.strokeStyle = 'rgba(80,60,40,.4)'; g.lineWidth = 5; roundRectPath(g, 24, 92, 272, 184, 12); g.stroke();
    g.fillStyle = main; roundRectPath(g, 14, 66, 292, 42, 12); g.fill();
    g.fillStyle = '#FFFFFF';
    for (var i = 0; i < 8; i++) g.fillRect(28 + i * 36, 78, 20, 30);
    g.fillStyle = main; roundRectPath(g, 14, 66, 292, 18, 9); g.fill();
    g.fillStyle = dark; roundRectPath(g, 60, 20, 200, 52, 12); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 5; roundRectPath(g, 60, 20, 200, 52, 12); g.stroke();
    g.fillStyle = '#FFFFFF'; g.font = '900 36px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(kind === 'mart' ? 'MART' : 'CAFE', 160, 48);
    // windows & door
    g.fillStyle = kind === 'mart' ? '#9FD3F2' : '#FFE0A8'; roundRectPath(g, 44, 132, 96, 92, 8); g.fill();
    roundRectPath(g, 180, 132, 96, 92, 8); g.fill();
    g.strokeStyle = 'rgba(70,90,120,.4)'; g.lineWidth = 4; roundRectPath(g, 44, 132, 96, 92, 8); g.stroke(); roundRectPath(g, 180, 132, 96, 92, 8); g.stroke();
    g.fillStyle = dark; g.fillRect(146, 152, 28, 124);
    g.fillStyle = '#FFE066'; g.beginPath(); g.arc(166, 216, 4, 0, 6.3); g.fill();
    return c;
  }

  function makePlayground() {
    var c = makeCanvas(400, 280), g = c.getContext('2d');
    g.fillStyle = 'rgba(60,90,60,.2)'; g.beginPath(); g.ellipse(200, 264, 170, 16, 0, 0, 6.3); g.fill();
    // swing frame
    g.strokeStyle = '#4A7BD8'; g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(40, 260); g.lineTo(110, 90); g.lineTo(180, 260); g.stroke();
    g.beginPath(); g.moveTo(70, 100); g.lineTo(150, 100); g.stroke();
    g.strokeStyle = '#C8D4E8'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(95, 100); g.lineTo(95, 190); g.stroke(); g.beginPath(); g.moveTo(125, 100); g.lineTo(125, 190); g.stroke();
    g.fillStyle = '#FF7043'; roundRectPath(g, 84, 186, 52, 16, 8); g.fill();
    // slide
    g.strokeStyle = '#F5B83D'; g.lineWidth = 20; g.lineCap = 'round';
    g.beginPath(); g.moveTo(300, 110); g.quadraticCurveTo(330, 190, 250, 250); g.stroke();
    g.fillStyle = '#4A7BD8'; g.fillRect(282, 104, 44, 12); g.fillRect(292, 110, 10, 100); g.fillRect(312, 110, 10, 100);
    g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(350, 232, 22, 0, 6.3); g.fill();
    g.fillStyle = '#4FC26B'; g.beginPath(); g.arc(30, 236, 30, 0, 6.3); g.fill();
    return c;
  }

  function makeBuoy() {
    var c = makeCanvas(120, 150), g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(60, 132, 46, 12, 0, 0, 6.3); g.fill();
    g.fillStyle = '#E63946'; roundRectPath(g, 28, 74, 64, 56, 18); g.fill();
    g.fillStyle = '#FFFFFF'; g.fillRect(28, 96, 64, 14);
    g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(60, 62, 16, 0, 6.3); g.fill();
    g.strokeStyle = '#9AA6BC'; g.lineWidth = 5; g.beginPath(); g.moveTo(60, 50); g.lineTo(60, 26); g.stroke();
    return c;
  }

  function makeSailboat() {
    var c = makeCanvas(340, 340), g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(170, 314, 130, 16, 0, 0, 6.3); g.fill();
    // hull
    var hg = g.createLinearGradient(0, 250, 0, 310); hg.addColorStop(0, '#FFFFFF'); hg.addColorStop(1, '#C9DDF0');
    g.fillStyle = hg; g.beginPath(); g.moveTo(40, 250); g.lineTo(300, 250); g.lineTo(258, 306); g.lineTo(84, 306); g.closePath(); g.fill();
    g.fillStyle = '#E63946'; g.fillRect(62, 278, 220, 12);
    // mast
    g.fillStyle = '#8A5A2B'; g.fillRect(164, 30, 10, 224);
    // sails
    var sg = g.createLinearGradient(0, 40, 0, 244); sg.addColorStop(0, '#FFFFFF'); sg.addColorStop(1, '#FFE9C4');
    g.fillStyle = sg; g.beginPath(); g.moveTo(176, 44); g.lineTo(176, 240); g.lineTo(300, 240); g.closePath(); g.fill();
    g.fillStyle = '#FFD23F'; g.beginPath(); g.moveTo(160, 80); g.lineTo(160, 240); g.lineTo(70, 240); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,70,40,.3)'; g.lineWidth = 4; g.beginPath(); g.moveTo(176, 44); g.lineTo(300, 240); g.stroke();
    return c;
  }

  function makePylon() {
    var c = makeCanvas(220, 520), g = c.getContext('2d');
    var pg = g.createLinearGradient(0, 0, 220, 0); pg.addColorStop(0, '#E8F1FA'); pg.addColorStop(0.5, '#FFFFFF'); pg.addColorStop(1, '#B9C9DE');
    g.fillStyle = pg; g.fillRect(82, 20, 56, 500);
    g.beginPath(); g.moveTo(60, 520); g.lineTo(110, 420); g.lineTo(160, 520); g.fill();
    g.fillStyle = '#4A9BE8'; g.fillRect(82, 60, 56, 26); g.fillRect(82, 180, 56, 22); g.fillRect(82, 320, 56, 22);
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(110, 22, 16, 0, 6.3); g.fill();
    // cables
    g.strokeStyle = 'rgba(240,248,255,.92)'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(110, 40); g.lineTo(0, 150); g.stroke();
    g.beginPath(); g.moveTo(110, 40); g.lineTo(220, 150); g.stroke();
    g.beginPath(); g.moveTo(110, 40); g.lineTo(0, 330); g.stroke();
    g.beginPath(); g.moveTo(110, 40); g.lineTo(220, 330); g.stroke();
    return c;
  }

  function makeGull() {
    var c = makeCanvas(120, 60), g = c.getContext('2d');
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(12, 40); g.quadraticCurveTo(38, 8, 60, 32); g.quadraticCurveTo(82, 8, 108, 40); g.stroke();
    g.strokeStyle = 'rgba(180,200,220,.7)'; g.lineWidth = 2; g.stroke();
    return c;
  }

  // ------------------------------------------------------------------
  // candy / autumn / desert / neon scenery sprites
  // ------------------------------------------------------------------
  function makeLollipop(c1, c2) {
    var c = makeCanvas(220, 330), g = c.getContext('2d');
    var sg = g.createLinearGradient(102, 0, 118, 0);
    sg.addColorStop(0, '#B07A44'); sg.addColorStop(0.45, '#FFF3E0'); sg.addColorStop(1, '#8E5A2A');
    g.fillStyle = sg; g.fillRect(102, 150, 16, 180);
    g.strokeStyle = 'rgba(80,40,10,.4)'; g.lineWidth = 3; g.strokeRect(102, 150, 16, 180);
    // glossy candy disc
    var cx = 110, cy = 100, R = 92;
    var dg = g.createRadialGradient(cx - 26, cy - 30, 8, cx, cy, R);
    dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.35, c1); dg.addColorStop(1, kartShade(c1, -0.35));
    g.fillStyle = dg; g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R - 2, 0, 6.3); g.clip();
    g.strokeStyle = c2; g.lineWidth = 13; g.lineCap = 'round';
    for (var i = 0; i < 4; i++) {
      g.beginPath();
      for (var a = 0; a <= 22; a++) {
        var ang = a * 0.42 + i * 1.6, rr2 = 8 + a * 3.8;
        var px = cx + Math.cos(ang) * rr2, py = cy + Math.sin(ang) * rr2;
        if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(cx - 34, cy - 42, 26, 13, -0.5, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(90,20,60,.5)'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.stroke();
    return c;
  }
  function makeCandyCane() {
    var W = 170, H = 340;
    // silhouette mask
    var mask = makeCanvas(W, H), mg = mask.getContext('2d');
    mg.lineCap = 'round'; mg.lineWidth = 40;
    mg.beginPath(); mg.moveTo(64, 330); mg.lineTo(64, 114); mg.arc(106, 114, 42, Math.PI, 0); mg.lineTo(148, 168); mg.stroke();
    // striped candy canvas
    var candy = makeCanvas(W, H), cg = candy.getContext('2d');
    cg.fillStyle = '#FFFFFF'; cg.fillRect(0, 0, W, H);
    cg.save(); cg.translate(85, 170); cg.rotate(0.46);
    cg.fillStyle = '#FF3F7A';
    for (var i = -10; i < 10; i++) cg.fillRect(-160, i * 42, 320, 21);
    cg.restore();
    // gloss + shade
    var lg = cg.createLinearGradient(44, 0, 90, 0);
    lg.addColorStop(0, 'rgba(0,0,0,.25)'); lg.addColorStop(0.4, 'rgba(255,255,255,.6)'); lg.addColorStop(0.62, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,.3)');
    cg.fillStyle = lg; cg.fillRect(0, 0, W, H);
    cg.globalCompositeOperation = 'destination-in'; cg.drawImage(mask, 0, 0);
    var c = makeCanvas(W, H), g = c.getContext('2d');
    g.lineCap = 'round'; g.lineWidth = 48; g.strokeStyle = 'rgba(70,14,40,.65)';
    g.beginPath(); g.moveTo(64, 330); g.lineTo(64, 114); g.arc(106, 114, 42, Math.PI, 0); g.lineTo(148, 168); g.stroke();
    g.drawImage(candy, 0, 0);
    return c;
  }
  function makeCupcake() {
    var c = makeCanvas(240, 260), g = c.getContext('2d');
    // wrapper
    var wg = g.createLinearGradient(50, 0, 190, 0);
    wg.addColorStop(0, '#E86AA0'); wg.addColorStop(0.5, '#FFB0D0'); wg.addColorStop(1, '#C94A80');
    g.fillStyle = wg; g.beginPath(); g.moveTo(52, 130); g.lineTo(188, 130); g.lineTo(168, 246); g.lineTo(72, 246); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(100,20,60,.5)'; g.lineWidth = 5; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4;
    for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(70 + i * 26, 138); g.lineTo(78 + i * 20, 240); g.stroke(); }
    // frosting swirl
    for (var k = 0; k < 3; k++) {
      var fy = 118 - k * 30, fw = 78 - k * 14;
      var fg = g.createLinearGradient(0, fy, 0, fy + 42);
      fg.addColorStop(0, '#FFF6FB'); fg.addColorStop(0.5, '#FFC9E6'); fg.addColorStop(1, '#FF8FC4');
      g.fillStyle = fg; g.beginPath(); g.ellipse(120, fy, fw, 26, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(160,40,100,.35)'; g.lineWidth = 4; g.stroke();
    }
    g.fillStyle = '#FF4D6D'; g.beginPath(); g.arc(120, 32, 18, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(113, 25, 6, 0, 6.3); g.fill();
    g.strokeStyle = '#2E8B57'; g.lineWidth = 5; g.beginPath(); g.moveTo(120, 16); g.quadraticCurveTo(136, 4, 148, 12); g.stroke();
    return c;
  }
  function makeCandyArch() {
    var c = makeCanvas(820, 560), g = c.getContext('2d');
    function post(px) {
      var pg = g.createLinearGradient(px - 30, 0, px + 30, 0);
      pg.addColorStop(0, '#C94A8E'); pg.addColorStop(0.4, '#FFC2E6'); pg.addColorStop(1, '#A62E70');
      g.fillStyle = pg; roundRectPath(g, px - 30, 150, 60, 410, 26); g.fill();
      g.strokeStyle = 'rgba(90,10,60,.55)'; g.lineWidth = 6; roundRectPath(g, px - 30, 150, 60, 410, 26); g.stroke();
      for (var i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#FFFFFF' : '#FF6FB5'; roundRectPath(g, px - 26, 170 + i * 54, 52, 25, 10); g.fill(); }
    }
    post(90); post(730);
    // arch band
    g.strokeStyle = '#FF8FC4'; g.lineWidth = 64; g.lineCap = 'round';
    g.beginPath(); g.arc(410, 290, 320, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 26; g.setLineDash([34, 34]);
    g.beginPath(); g.arc(410, 290, 320, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 12;
    g.beginPath(); g.arc(410, 290, 344, Math.PI * 1.12, Math.PI * 1.5); g.stroke();
    // center medallion
    var mg = g.createRadialGradient(390, 44, 4, 410, 56, 62);
    mg.addColorStop(0, '#FFFFFF'); mg.addColorStop(0.4, '#FFE066'); mg.addColorStop(1, '#FF7A1A');
    g.fillStyle = mg; g.beginPath(); g.arc(410, 56, 58, 0, 6.3); g.fill();
    g.strokeStyle = '#B45309'; g.lineWidth = 6; g.stroke();
    return c;
  }
  function makeMapleTree(c1, c2, c3) {
    var c = makeCanvas(220, 320), g = c.getContext('2d');
    var tg = g.createLinearGradient(92, 0, 128, 0);
    tg.addColorStop(0, '#5A3418'); tg.addColorStop(0.5, '#9A6234'); tg.addColorStop(1, '#46260F');
    g.fillStyle = tg; roundRectPath(g, 92, 196, 36, 124, 12); g.fill();
    g.strokeStyle = 'rgba(40,20,6,.5)'; g.lineWidth = 4; roundRectPath(g, 92, 196, 36, 124, 12); g.stroke();
    var blobs = [[110, 120, 92, c2], [66, 160, 62, c3], [158, 158, 60, c3], [110, 66, 64, c1], [78, 104, 52, c1], [146, 108, 50, c1]];
    blobs.forEach(function (b) {
      var bg = g.createRadialGradient(b[0] - b[2] * 0.3, b[1] - b[2] * 0.35, b[2] * 0.1, b[0], b[1], b[2]);
      bg.addColorStop(0, kartShade(b[3], 0.35)); bg.addColorStop(0.55, b[3]); bg.addColorStop(1, kartShade(b[3], -0.3));
      g.fillStyle = bg; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(80,20,0,.28)'; g.lineWidth = 4; g.stroke();
    });
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(84, 74, 26, 14, -0.5, 0, 6.3); g.fill();
    return c;
  }
  function makeMapleArch() {
    var c = makeCanvas(820, 560), g = c.getContext('2d');
    [110, 710].forEach(function (px) {
      var tg = g.createLinearGradient(px - 34, 0, px + 34, 0);
      tg.addColorStop(0, '#4E2C12'); tg.addColorStop(0.5, '#9A6234'); tg.addColorStop(1, '#3A1F0B');
      g.fillStyle = tg; roundRectPath(g, px - 34, 60, 68, 500, 22); g.fill();
      g.strokeStyle = 'rgba(30,14,4,.55)'; g.lineWidth = 6; roundRectPath(g, px - 34, 60, 68, 500, 22); g.stroke();
    });
    var cols = ['#E8412C', '#FF7A1A', '#FFB02E', '#FFD23F', '#D33A2C'];
    for (var i = 0; i < 22; i++) {
      var a = Math.PI * (1.06 + i * 0.041), R = 300 + (i % 3) * 16;
      var x = 410 + Math.cos(a) * R, y = 300 + Math.sin(a) * R * 0.86, r = 46 + (i % 4) * 9;
      var bg = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      bg.addColorStop(0, kartShade(cols[i % cols.length], 0.3)); bg.addColorStop(0.6, cols[i % cols.length]); bg.addColorStop(1, kartShade(cols[i % cols.length], -0.3));
      g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(90,20,0,.3)'; g.lineWidth = 4; g.stroke();
    }
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(410, 34, 22, 0, 6.3); g.fill();
    return c;
  }
  function makeCactus() {
    var c = makeCanvas(200, 310), g = c.getContext('2d');
    function arm(x, y, w, h, r) {
      var ag = g.createLinearGradient(x, 0, x + w, 0);
      ag.addColorStop(0, '#1E7A4B'); ag.addColorStop(0.4, '#63C67F'); ag.addColorStop(1, '#1B6B41');
      g.fillStyle = ag; roundRectPath(g, x, y, w, h, r); g.fill();
      g.strokeStyle = 'rgba(10,50,26,.6)'; g.lineWidth = 5; roundRectPath(g, x, y, w, h, r); g.stroke();
    }
    arm(40, 168, 44, 86, 22); arm(44, 168, 84, 40, 20);
    arm(118, 132, 44, 94, 22); arm(78, 132, 84, 40, 20);
    arm(72, 60, 58, 250, 28);
    g.fillStyle = 'rgba(255,255,255,.28)'; roundRectPath(g, 82, 72, 10, 220, 5); g.fill();
    g.fillStyle = '#FF5FA8'; g.beginPath(); g.arc(101, 58, 13, 0, 6.3); g.fill();
    g.fillStyle = '#FFE066'; g.beginPath(); g.arc(101, 58, 5, 0, 6.3); g.fill();
    return c;
  }
  function makePyramid() {
    var c = makeCanvas(720, 440), g = c.getContext('2d');
    // sunlit face
    var lg = g.createLinearGradient(60, 40, 420, 440);
    lg.addColorStop(0, '#FFE7A8'); lg.addColorStop(0.55, '#EFC070'); lg.addColorStop(1, '#C88F42');
    g.fillStyle = lg; g.beginPath(); g.moveTo(360, 22); g.lineTo(36, 432); g.lineTo(360, 432); g.closePath(); g.fill();
    // shaded face
    var rg = g.createLinearGradient(360, 20, 700, 440);
    rg.addColorStop(0, '#C79352'); rg.addColorStop(0.5, '#A8703A'); rg.addColorStop(1, '#7A4C22');
    g.fillStyle = rg; g.beginPath(); g.moveTo(360, 22); g.lineTo(360, 432); g.lineTo(690, 432); g.closePath(); g.fill();
    // block lines
    g.strokeStyle = 'rgba(90,50,10,.25)'; g.lineWidth = 3;
    for (var i = 1; i < 9; i++) {
      var yy = 432 - i * 45;
      var half = (432 - yy) / 410 * 324;
      g.beginPath(); g.moveTo(360 - half, yy); g.lineTo(360 + half, yy); g.stroke();
      g.beginPath(); g.moveTo(360 + half, yy); g.lineTo(360 + half * 1.02, yy); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(360, 22); g.lineTo(360, 432); g.stroke();
    // cap
    g.fillStyle = '#FFD873'; g.beginPath(); g.moveTo(360, 14); g.lineTo(340, 52); g.lineTo(380, 52); g.closePath(); g.fill();
    return c;
  }
  function makeDesertArch() {
    var c = makeCanvas(820, 520), g = c.getContext('2d');
    function pillar(px) {
      var pg = g.createLinearGradient(px - 50, 0, px + 50, 0);
      pg.addColorStop(0, '#B77F3E'); pg.addColorStop(0.42, '#F6D18E'); pg.addColorStop(1, '#9A652C');
      g.fillStyle = pg; roundRectPath(g, px - 50, 120, 100, 400, 10); g.fill();
      g.strokeStyle = 'rgba(90,50,10,.55)'; g.lineWidth = 6; roundRectPath(g, px - 50, 120, 100, 400, 10); g.stroke();
      for (var i = 0; i < 6; i++) { g.fillStyle = 'rgba(120,70,20,.22)'; g.fillRect(px - 48, 150 + i * 62, 96, 8); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(px - 48, 146 + i * 62, 96, 4); }
      // carved stripe (pharaoh-collar accent)
      g.fillStyle = '#3EC9E0'; g.fillRect(px - 50, 126, 100, 16); g.fillStyle = '#FFD23F'; g.fillRect(px - 50, 142, 100, 8);
    }
    pillar(84); pillar(736);
    var lg = g.createLinearGradient(0, 60, 0, 190);
    lg.addColorStop(0, '#FBE0A8'); lg.addColorStop(0.5, '#E2B46E'); lg.addColorStop(1, '#B07E42');
    g.fillStyle = lg; roundRectPath(g, 20, 70, 780, 100, 14); g.fill();
    g.strokeStyle = 'rgba(90,50,10,.55)'; g.lineWidth = 7; roundRectPath(g, 20, 70, 780, 100, 14); g.stroke();
    g.fillStyle = '#FFD23F'; g.fillRect(26, 78, 768, 12);
    g.fillStyle = '#3EC9E0'; g.fillRect(26, 150, 768, 10);
    // sun disc
    var sg = g.createRadialGradient(410, 120, 6, 410, 120, 54);
    sg.addColorStop(0, '#FFF7D0'); sg.addColorStop(0.5, '#FFD23F'); sg.addColorStop(1, '#E08A10');
    g.fillStyle = sg; g.beginPath(); g.arc(410, 120, 40, 0, 6.3); g.fill();
    g.strokeStyle = '#7A4A12'; g.lineWidth = 5; g.stroke();
    return c;
  }
  function makeNeonTower(idx) {
    var c = makeCanvas(360, 640), g = c.getContext('2d');
    var W = 360, H = 640, bp = idx % 2 ? 54 : 76; // roof step
    var bodyH = H - 100 - bp;
    var pl = ['#0C1030', '#11163F', '#0A0E28', '#151A48'][idx % 4];
    var bgr = g.createLinearGradient(0, bp, W, H);
    bgr.addColorStop(0, kartShade(pl, 0.16)); bgr.addColorStop(0.5, pl); bgr.addColorStop(1, kartShade(pl, -0.4));
    g.fillStyle = bgr; roundRectPath(g, 24, bp, W - 48, bodyH, 10); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 6; roundRectPath(g, 24, bp, W - 48, bodyH, 10); g.stroke();
    // body gloss edge
    g.fillStyle = 'rgba(140,170,255,.22)'; roundRectPath(g, 30, bp + 4, 10, bodyH - 16, 5); g.fill();
    // windows grid
    var cols = 4, rows = 13, gx = (W - 48 - 24) / cols, gy = (bodyH - 40) / rows;
    var pal = [['#FFE066', '#FF8AD8'], ['#5FF2FF', '#FFE066'], ['#FF6FB5', '#9B8CFF'], ['#7CFFB2', '#5FF2FF']][idx % 4];
    for (var r = 0; r < rows; r++) for (var k = 0; k < cols; k++) {
      var lit = ((r * 7 + k * 13 + idx * 5) % 5) < 3;
      var wx = 46 + k * gx + 6, wy = bp + 22 + r * gy + 4, ww = gx - 14, wh2 = gy - 12;
      g.fillStyle = lit ? (r + k + idx) % 2 ? pal[0] : pal[1] : 'rgba(10,14,40,.9)';
      g.globalAlpha = lit ? 0.92 : 1;
      roundRectPath(g, wx, wy, ww, wh2, 3); g.fill();
      if (lit) { g.globalAlpha = 0.13; g.fillStyle = pal[0]; g.beginPath(); g.arc(wx + ww / 2, wy + wh2 / 2, ww * 0.95, 0, 6.3); g.fill(); }
      g.globalAlpha = 1;
    }
    // roof neon sign
    var sc = idx % 2 ? '#FF3FC8' : '#19E3E0';
    g.fillStyle = 'rgba(6,8,26,.9)'; roundRectPath(g, 54, bp - 34, W - 108, 44, 10); g.fill();
    g.strokeStyle = sc; g.lineWidth = 6; roundRectPath(g, 54, bp - 34, W - 108, 44, 10); g.stroke();
    g.shadowColor = sc; g.shadowBlur = 26; g.strokeStyle = sc; g.lineWidth = 5;
    g.beginPath(); g.moveTo(84, bp - 14); g.lineTo(276, bp - 14); g.stroke();
    g.shadowBlur = 0;
    // antenna beacon
    g.fillStyle = '#1a1f3a'; g.fillRect(W / 2 - 4, bp - 74, 8, 42);
    var bg = g.createRadialGradient(W / 2, bp - 78, 1, W / 2, bp - 78, 28);
    bg.addColorStop(0, '#FFFFFF'); bg.addColorStop(0.35, '#FF4D6D'); bg.addColorStop(1, 'rgba(255,60,90,0)');
    g.fillStyle = bg; g.beginPath(); g.arc(W / 2, bp - 78, 28, 0, 6.3); g.fill();
    return c;
  }
  function makeNeonArch() {
    var c = makeCanvas(820, 520), g = c.getContext('2d');
    [96, 724].forEach(function (px, i) {
      var pg = g.createLinearGradient(px - 42, 0, px + 42, 0);
      pg.addColorStop(0, '#0A0E28'); pg.addColorStop(0.5, '#232A66'); pg.addColorStop(1, '#06081C');
      g.fillStyle = pg; roundRectPath(g, px - 42, 80, 84, 440, 12); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 6; roundRectPath(g, px - 42, 80, 84, 440, 12); g.stroke();
      g.shadowColor = i ? '#FF3FC8' : '#19E3E0'; g.shadowBlur = 30;
      g.fillStyle = g.shadowColor; roundRectPath(g, px - 9, 104, 18, 392, 9); g.fill();
      g.shadowBlur = 0;
    });
    // top beam with neon tubes
    g.fillStyle = '#0B1030'; roundRectPath(g, 46, 36, 728, 96, 16); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 7; roundRectPath(g, 46, 36, 728, 96, 16); g.stroke();
    g.shadowColor = '#19E3E0'; g.shadowBlur = 30; g.strokeStyle = '#19E3E0'; g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(84, 62); g.lineTo(736, 62); g.stroke();
    g.shadowColor = '#FF3FC8'; g.strokeStyle = '#FF3FC8';
    g.beginPath(); g.moveTo(84, 106); g.lineTo(736, 106); g.stroke();
    g.shadowBlur = 0;
    for (var k = 0; k < 5; k++) {
      var tx = 190 + k * 110;
      var tg = g.createRadialGradient(tx, 84, 2, tx, 84, 34);
      tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(0.4, k % 2 ? '#FF7AD8' : '#7FF6FF'); tg.addColorStop(1, 'rgba(120,200,255,0)');
      g.fillStyle = tg; g.beginPath(); g.arc(tx, 84, 32, 0, 6.3); g.fill();
    }
    return c;
  }

  var SPR = {};
  function buildSprites() {
    SPR.karts = {};
    KARTS.forEach(function (k) { SPR.karts[k.id] = makeKartSprite(k.pal, k.style); });
    RIVAL_PAL.crimson && (SPR.karts.crimson = makeKartSprite(RIVAL_PAL.crimson, 'gt'));
    SPR.karts.emerald = makeKartSprite(RIVAL_PAL.emerald, 'buggy');
    SPR.karts.sunburst = makeKartSprite(RIVAL_PAL.sunburst, 'rocket');
    SPR.coin = makeCoin();
    SPR.banana = makeBanana();
    SPR.itembox = makeItemBox();
    SPR.balloon = makeBalloon();
    SPR.palm = makePalm();
    SPR.tree = makeRoundTree('#93E66E', '#4FC25B', '#2F9B49');
    SPR.cherry = makeRoundTree('#FFD1E3', '#FF9EC4', '#E86AA0');
    SPR.bush = makeBush();
    SPR.flag = makeFlagPole();
    SPR.tires = makeTireStack();
    SPR.grandstand = makeGrandstand(0);
    SPR.grandstand2 = makeGrandstand(1);
    SPR.billboard = [
      makeBillboard('TURBO!', '#FF3B30', '#FF8A00', '#FFFFFF'),
      makeBillboard('NITRO', '#1E7BFF', '#6C7BFF', '#FFFFFF'),
      makeBillboard('GO! GO!', '#0E9F5A', '#5FE08E', '#FFFFFF')
    ];
    SPR.umbrella = makeUmbrella();
    SPR.lighthouse = makeLighthouse();
    SPR.cloud = makeCloudPuff();
    SPR.goldCloud = makeGoldCloud();
    SPR.rainbowArch = makeRainbowArch();
    SPR.starTotem = makeStarTotem();
    // new themes
    SPR.pine = makePine();
    SPR.snowman = makeSnowman();
    SPR.iceCrystal = makeIceCrystal();
    SPR.iceArch = makeIceArch();
    SPR.volcano = makeVolcano();
    SPR.obsidian = makeObsidianRock();
    SPR.lavaPool = makeLavaPool();
    SPR.goldTower = makeGoldTower();
    SPR.castleArch = makeCastleArch();
    SPR.apt = [makeAptBuilding(0), makeAptBuilding(1), makeAptBuilding(2), makeAptBuilding(3)];
    SPR.shopMart = makeShop('mart');
    SPR.shopCafe = makeShop('cafe');
    SPR.playground = makePlayground();
    SPR.buoy = makeBuoy();
    SPR.sailboat = makeSailboat();
    SPR.pylon = makePylon();
    SPR.gull = makeGull();
    // candy / autumn / desert / neon theme sprites
    SPR.lollipop = [makeLollipop('#FF5FA8', '#FFFFFF'), makeLollipop('#5FD8FF', '#FFF6A8'), makeLollipop('#FFD23F', '#FF8FD0')];
    SPR.candyCane = makeCandyCane();
    SPR.cupcake = makeCupcake();
    SPR.candyArch = makeCandyArch();
    SPR.maple = [makeMapleTree('#FFB02E', '#FF7A1A', '#E8412C'), makeMapleTree('#FFD23F', '#FF9E2C', '#E0632A'), makeMapleTree('#FF8A3D', '#E8412C', '#B3202A')];
    SPR.mapleArch = makeMapleArch();
    SPR.cactus = makeCactus();
    SPR.pyramid = makePyramid();
    SPR.desertArch = makeDesertArch();
    SPR.neonTower = [makeNeonTower(0), makeNeonTower(1), makeNeonTower(2), makeNeonTower(3)];
    SPR.neonArch = makeNeonArch();
  }

  // ------------------------------------------------------------------
  // themes
  // ------------------------------------------------------------------
  var THEMES = {
    park: {
      kind: 'park',
      skyTop: '#0E6FE8', skyMid: '#4FB7FF', skyLow: '#CFEEFF',
      cloud: '#FFFFFF', cloudShade: '#CBE9FF',
      hillFar: '#8CE08C', hillMid: '#58C66E',
      groundA: '#69D152', groundB: '#5CC446',
      roadA: '#3E4558', roadB: '#373E50',
      curbA: '#FF3B30', curbB: '#FFFFFF', lane: '#FFFFFF', haze: '#CFEEFF', grip: 1,
      weather: 'petal', fog: 0.45
    },
    coast: {
      kind: 'coast',
      skyTop: '#0A79EB', skyMid: '#45B8FF', skyLow: '#C4EBFF',
      cloud: '#FFFFFF', cloudShade: '#C4E9FF',
      islandFar: '#63C9C0', islandMid: '#3FB39A',
      groundA: '#F8E5AE', groundB: '#F1DB9B',
      roadA: '#3E4558', roadB: '#373E50',
      curbA: '#FF3B30', curbB: '#FFFFFF', lane: '#FFFFFF', haze: '#C4EBFF', grip: 1,
      weather: 'glint', fog: 0.5
    },
    rainbow: {
      kind: 'rainbow',
      skyTop: '#170E4F', skyMid: '#4A2CC4', skyLow: '#E27BD8',
      cloud: '#FFFFFF', cloudShade: '#CDB8FF', cloudBank: '#E9D9FF',
      groundA: '#F3F0FF', groundB: '#E5E0FF',
      roadA: '#2F3556', roadB: '#292F4E',
      lane: '#FFE9FF', haze: '#E27BD8', grip: 1,
      weather: 'sparkle', fog: 0.4
    },
    ice: {
      kind: 'ice',
      skyTop: '#14235E', skyMid: '#3F63CC', skyLow: '#BFE6FF',
      cloud: '#FFFFFF', cloudShade: '#CDE7FF',
      mountainFar: '#8FB4E8', mountainMid: '#C9E2FA',
      groundA: '#EDF8FF', groundB: '#DDF0FF',
      roadA: '#7AC4EE', roadB: '#6FB8E4',
      curbA: '#FF5A5A', curbB: '#FFFFFF', lane: '#FFFFFF', haze: '#D6F0FF', grip: 0.88, ice: true,
      weather: 'snow', fog: 0.62
    },
    lava: {
      kind: 'lava',
      skyTop: '#1A0B1A', skyMid: '#5A1420', skyLow: '#FF6A1A',
      cloud: '#4A2028', cloudShade: '#2A1018',
      groundA: '#3A1E22', groundB: '#341A1E',
      roadA: '#2C2434', roadB: '#261E2E',
      curbA: '#FF7A1A', curbB: '#3A2020', lane: '#FFD08A', haze: '#FF7A3A', grip: 1,
      weather: 'ember', fog: 0.5
    },
    sky: {
      kind: 'sky',
      skyTop: '#D9503A', skyMid: '#FF9E45', skyLow: '#FFE9B0',
      cloud: '#FFF8E4', cloudShade: '#FFC98A',
      groundA: '#FFF1CF', groundB: '#FFE7B6',
      roadA: '#6B4A6E', roadB: '#604064',
      curbA: '#FFD23F', curbB: '#FFFFFF', lane: '#FFF3C4', haze: '#FFE2A8', grip: 1,
      weather: 'wisp', fog: 0.5
    },
    town: {
      kind: 'town',
      skyTop: '#3E9CEB', skyMid: '#8AD2FF', skyLow: '#FFEBCB',
      cloud: '#FFFFFF', cloudShade: '#D8ECFF',
      hillFar: '#A8DC8C', hillMid: '#7FCB6A',
      groundA: '#8FD96A', groundB: '#7FCC5C',
      roadA: '#4B4F60', roadB: '#444859',
      curbA: '#FFB84D', curbB: '#FFFFFF', lane: '#FFFFFF', haze: '#FFEFD6', grip: 1,
      weather: 'blossom', fog: 0.42
    },
    bridge: {
      kind: 'bridge',
      skyTop: '#0F74E4', skyMid: '#4FBBFF', skyLow: '#D6F4FF',
      cloud: '#FFFFFF', cloudShade: '#C8EAFF',
      waterTop: '#6FE3E0', waterMid: '#1FB6C9', waterDeep: '#0A78B8',
      roadA: '#F2FAFF', roadB: '#E2F2FD',
      curbA: '#3E93E8', curbB: '#FFFFFF', lane: '#63B4EC', haze: '#D6F4FF', grip: 0.97,
      rail: { a: '#4A9BE8', b: '#FFFFFF' }, fog: 0.5, weather: 'spray'
    },
    candy: {
      kind: 'candy',
      skyTop: '#FF9FDD', skyMid: '#FFC8EE', skyLow: '#FFF3E0',
      cloud: '#FFFFFF', cloudShade: '#FFD3EC',
      hillFar: '#FFC4E6', hillMid: '#FF9FD4',
      groundA: '#FFE7F3', groundB: '#FFD9EB',
      roadA: '#B4653F', roadB: '#A5572F', curbA: '#FF5FA8', curbB: '#FFFFFF', lane: '#FFF1DC', haze: '#FFE1F2', grip: 1.03,
      rail: { a: '#FF7CC0', b: '#FFFFFF' }, fog: 0.42, weather: 'sugar'
    },
    autumn: {
      kind: 'autumn',
      skyTop: '#3E7BD6', skyMid: '#93BCEC', skyLow: '#FFE2B4',
      cloud: '#FFF4E4', cloudShade: '#F1D2AC',
      mountainFar: '#CE8A63', mountainMid: '#A8583C',
      groundA: '#CF8342', groundB: '#BC6E31',
      roadA: '#4B4852', roadB: '#43404A', curbA: '#E0632A', curbB: '#FFE7B0', lane: '#FFF3D0', haze: '#FFD9A8', grip: 0.96,
      rail: { a: '#7A4A2A', b: '#C98A55' }, fog: 0.5, weather: 'leaves'
    },
    desert: {
      kind: 'desert',
      skyTop: '#1F86D6', skyMid: '#7FC6F2', skyLow: '#FFE3AA',
      cloud: '#FFF8EA', cloudShade: '#F2D6A8',
      duneFar: '#E3AE64', duneMid: '#F2C780',
      groundA: '#F4CF88', groundB: '#EBC279',
      roadA: '#71655A', roadB: '#685C52', curbA: '#FF9E2C', curbB: '#FFF1CF', lane: '#FFE9B8', haze: '#FFE0A0', grip: 0.94,
      rail: { a: '#D9A557', b: '#FFE6B0' }, fog: 0.55, weather: 'sand'
    },
    neon: {
      kind: 'neon',
      skyTop: '#050923', skyMid: '#131447', skyLow: '#3D1C6B',
      cloud: '#2A2F6A', cloudShade: '#1A1E4A',
      groundA: '#101532', groundB: '#0C1128',
      roadA: '#1C2239', roadB: '#161B31', curbA: '#19E3E0', curbB: '#FF3FC8', lane: '#9BFFFA', haze: '#5B2E9C', grip: 1.0,
      rail: { a: '#19E3E0', b: '#FF3FC8' }, fog: 0.55, weather: 'rain'
    }
  };
  var RAINBOW = ['#FF4D6D', '#FF8A3D', '#FFD23F', '#4FE36B', '#3EC9FF', '#7C7CFF'];

  // ------------------------------------------------------------------
  // track engine constants
  // ------------------------------------------------------------------
  var SEG_LEN = 200;
  var RUMBLE_LEN = 3;
  var ROAD_WIDTH = 2000;
  var ROAD_W = 2000;            // active course road width (changes per track)
  var LANES = 3;
  var CAMERA_HEIGHT = 1000;
  var BASE_FOV = 100;
  var DRAW_DISTANCE = 260;
  var CENTRIFUGAL = 0.19;
  var BASE_DEPTH = 1 / Math.tan((BASE_FOV / 2) * Math.PI / 180);
  var BOOST_DEPTH = 1 / Math.tan(56 * Math.PI / 180);
  var STEP = 1 / 60;
  var MAX_SPEED = SEG_LEN / STEP;              // 12000 units/s
  var ACCEL = MAX_SPEED / 4.2;
  var DECEL_RATE = MAX_SPEED / 1.8;
  var OFFROAD_FACTOR = 0.52;
  var SPIN_DUR = 1.2;
  var COIN_METER = 13;
  var COIN_W = 190;
  var BANANA_W = 200;
  var ITEMBOX_W = 230;
  var BALLOON_W = 240;
  var KART_W = 620;
  var PLAYER_Z = CAMERA_HEIGHT * BASE_DEPTH;   // ~839
  var START_BACK = 2400;
  var JUMP_GRAV = 2100;
  var ICE_GRIP = 0.34;

  // ------------------------------------------------------------------
  // track definitions (12 courses)
  // ------------------------------------------------------------------
  var TRACK_DEFS = [
    {
      id: 'park', name: '서킷 파크', emoji: '🏁', themeId: 'park', level: '초급', stars: 1, isNew: false, roadW: 1.04,
      desc: '초록 공원 기본 서킷',
      padFracs: [0.14, 0.34, 0.54, 0.72, 0.89], rampFracs: [0.26, 0.64], boxFracs: [0.268, 0.50, 0.80],
      coinClusters: 16, bananas: 5, previewFrac: 0.947, attractFrac: 0.205, previewX: 0.0,
      build: function (add) {
        add.s(70);
        add.c(40, 80, 40, 1.9, 16);
        add.s(25);
        add.c(35, 60, 35, -1.9, -16);
        add.c(30, 55, 30, 2.0, 0);
        add.c(30, 55, 30, -2.0, 8);
        add.s(30, 0);
        add.c(40, 80, 40, 2.8, -8);
        add.s(35, 10);
        add.c(40, 80, 40, -2.8, -10);
        add.c(30, 50, 30, 1.6, 0);
        add.s(30);
        add.c(35, 70, 35, 1.8, 6);
        add.c(35, 70, 35, -1.8, -6);
        add.s(64);
      }
    },
    {
      id: 'coast', name: '해안 고속도로', emoji: '🌊', themeId: 'coast', level: '중급', stars: 2, isNew: false, roadW: 1.12,
      desc: '시원한 바다 해안 도로',
      padFracs: [0.12, 0.30, 0.47, 0.63, 0.79, 0.92], rampFracs: [0.21, 0.56, 0.86], boxFracs: [0.09, 0.39, 0.71],
      coinClusters: 18, bananas: 7, previewFrac: 0.085, attractFrac: 0.10, previewX: 0.0,
      build: function (add) {
        add.s(70);
        add.c(50, 110, 50, 2.2, 10);
        add.s(60, -12);
        add.c(45, 100, 45, -2.4, 6);
        add.c(40, 90, 40, 2.0, -10);
        add.s(40);
        add.c(50, 120, 50, -2.6, 14);
        add.s(35, 0);
        add.c(40, 70, 40, 3.0, -8);
        add.c(40, 70, 40, -3.0, 8);
        add.s(60, 0);
        add.c(40, 90, 40, 2.0, 0);
        add.c(40, 90, 40, -2.0, 0);
        add.s(64);
      }
    },
    {
      id: 'rainbow', name: '무지개 스타로드', emoji: '🌈', themeId: 'rainbow', level: '고급', stars: 3, isNew: false, roadW: 0.94,
      desc: '무지개 길 가득한 점프대',
      padFracs: [0.10, 0.22, 0.34, 0.45, 0.56, 0.67, 0.78, 0.90], rampFracs: [0.16, 0.37, 0.59, 0.81], boxFracs: [0.07, 0.29, 0.51, 0.73],
      coinClusters: 18, bananas: 8, previewFrac: 0.26, attractFrac: 0.20, previewX: 0.0,
      build: function (add) {
        add.s(55);
        add.c(35, 60, 35, 2.2, 20);
        add.c(35, 60, 35, -2.2, 12);
        add.c(30, 50, 30, 2.8, -10);
        add.s(30, 0);
        add.c(35, 65, 35, -2.8, -15);
        add.c(30, 55, 30, 2.4, 10);
        add.c(30, 55, 30, -2.4, 10);
        add.s(40, 0);
        add.c(40, 80, 40, 3.0, -12);
        add.c(40, 80, 40, -3.0, -8);
        add.c(30, 50, 30, 1.8, 15);
        add.s(30, 0);
        add.c(35, 70, 35, 2.2, -10);
        add.c(35, 70, 35, -2.2, 0);
        add.s(54);
      }
    },
    {
      id: 'ice', name: '얼음 빙하', emoji: '❄️', themeId: 'ice', level: '중급', stars: 2, isNew: false, roadW: 1.0,
      desc: '미끌 얼음 트랙 · 눈사람',
      padFracs: [0.13, 0.33, 0.52, 0.71, 0.90], rampFracs: [0.24, 0.62, 0.82], boxFracs: [0.09, 0.43, 0.74],
      coinClusters: 18, bananas: 6, previewFrac: 0.12, attractFrac: 0.12, previewX: 0.0, icePatches: true,
      build: function (add) {
        add.s(60, 0);
        add.c(40, 80, 40, 2.0, 14);
        add.s(30, -6);
        add.c(40, 70, 40, -2.6, 10);
        add.c(35, 60, 35, 2.4, -14);
        add.s(40, 8);
        add.c(45, 85, 45, -1.8, 12);
        add.c(30, 50, 30, 3.0, -6);
        add.s(30, 0);
        add.c(40, 70, 40, 2.2, 10);
        add.c(40, 70, 40, -2.2, -10);
        add.s(50, 0);
      }
    },
    {
      id: 'lava', name: '용암 화산', emoji: '🌋', themeId: 'lava', level: '고급', stars: 3, isNew: false, roadW: 0.96,
      desc: '흑요석 다리 위 용암 콸콸',
      padFracs: [0.12, 0.30, 0.48, 0.66, 0.84], rampFracs: [0.19, 0.42, 0.72], boxFracs: [0.08, 0.35, 0.58, 0.88],
      coinClusters: 18, bananas: 7, previewFrac: 0.10, attractFrac: 0.10, previewX: 0.0,
      build: function (add) {
        add.s(55, 6);
        add.c(35, 60, 35, 2.6, 16);
        add.c(30, 50, 30, -3.0, 12);
        add.s(25, 14);
        add.c(40, 75, 40, 2.8, -18);
        add.c(30, 50, 30, -2.4, 8);
        add.s(30, -4);
        add.c(35, 65, 35, 3.2, -10);
        add.c(35, 65, 35, -3.2, 10);
        add.c(30, 50, 30, 2.0, 14);
        add.s(25, 0);
        add.c(40, 70, 40, -2.8, -12);
        add.c(35, 60, 35, 2.4, 0);
        add.s(40, 0);
      }
    },
    {
      id: 'sky', name: '하늘 구름성', emoji: '☁️', themeId: 'sky', level: '고급', stars: 3, isNew: false, roadW: 0.9,
      desc: '노을 구름 위 성 아치길',
      padFracs: [0.10, 0.26, 0.44, 0.62, 0.80, 0.92], rampFracs: [0.18, 0.44, 0.70], boxFracs: [0.07, 0.34, 0.56, 0.86],
      coinClusters: 18, bananas: 6, previewFrac: 0.16, attractFrac: 0.14, previewX: 0.0,
      build: function (add) {
        add.s(50, 0);
        add.c(40, 70, 40, 2.2, 22);
        add.c(35, 60, 35, -2.6, 16);
        add.s(30, -10);
        add.c(40, 75, 40, 3.0, 14);
        add.c(30, 55, 30, -2.2, -18);
        add.s(35, 0);
        add.c(40, 70, 40, 2.6, -16);
        add.c(40, 70, 40, -2.8, 20);
        add.s(30, 0);
        add.c(35, 60, 35, 2.0, -14);
        add.c(35, 60, 35, -2.0, 10);
        add.s(40, 0);
      }
    },
    {
      id: 'town', name: '우리 동네 아파트길', emoji: '🏘️', themeId: 'town', level: '중급', stars: 2, isNew: false, roadW: 1.06,
      desc: '아파트 단지 · 횡단보도 길',
      padFracs: [0.13, 0.32, 0.50, 0.68, 0.86], rampFracs: [0.23, 0.60, 0.80], boxFracs: [0.09, 0.40, 0.72],
      coinClusters: 16, bananas: 5, previewFrac: 0.14, attractFrac: 0.14, previewX: 0.0, crosswalks: [0.18, 0.47, 0.76],
      build: function (add) {
        add.s(60, 0);
        add.c(35, 70, 35, 1.8, 8);
        add.s(40, -4);
        add.c(35, 65, 35, -2.2, 10);
        add.c(30, 55, 30, 2.4, -8);
        add.s(45, 4);
        add.c(40, 75, 40, -2.0, 12);
        add.c(30, 50, 30, 2.6, -10);
        add.s(30, 0);
        add.c(35, 65, 35, -1.8, 6);
        add.c(35, 65, 35, 2.0, -6);
        add.s(50, 0);
      }
    },
    {
      id: 'bridge', name: '바다 위 해상 다리', emoji: '🌉', themeId: 'bridge', level: '중급', stars: 2, isNew: false, roadW: 0.86,
      desc: '에메랄드 바다 위 해상 다리',
      padFracs: [0.12, 0.30, 0.48, 0.66, 0.84], rampFracs: [0.20, 0.45, 0.72], boxFracs: [0.08, 0.36, 0.58, 0.88],
      coinClusters: 18, bananas: 6, previewFrac: 0.12, attractFrac: 0.12, previewX: 0.0, bridgeArches: true,
      build: function (add) {
        add.s(120, 0);
        add.c(40, 70, 40, 1.6, 8);
        add.s(100, -8);
        add.c(40, 70, 40, -1.6, -8);
        add.s(90, 0);
        add.c(30, 50, 30, 1.2, 6);
        add.c(30, 50, 30, -1.2, -6);
        add.s(70, 0);
      }
    },
    {
      id: 'candy', name: '사탕 디저트 월드', emoji: '🍭', themeId: 'candy', level: '초급', stars: 1, isNew: true, roadW: 1.08,
      desc: '롤리팝·컵케이크 달콤 코스',
      padFracs: [0.12, 0.30, 0.48, 0.66, 0.84], rampFracs: [0.24, 0.58, 0.80], boxFracs: [0.08, 0.36, 0.62, 0.90],
      coinClusters: 20, bananas: 4, previewFrac: 0.13, attractFrac: 0.12, previewX: 0.0,
      build: function (add) {
        add.s(56, 0);
        add.c(40, 70, 40, 2.0, 10);
        add.c(40, 70, 40, 2.0, 6);
        add.c(40, 70, 40, -2.0, -6);
        add.c(40, 70, 40, -2.0, -10);
        add.s(46, 0);
        add.c(30, 50, 30, 1.5, 0);
        add.c(30, 50, 30, 1.5, 0);
        add.s(40, 0);
      }
    },
    {
      id: 'autumn', name: '단풍 가을 산길', emoji: '🍁', themeId: 'autumn', level: '고급', stars: 3, isNew: true, roadW: 0.84,
      desc: '급커브 와인딩 · 큰 오르내림',
      padFracs: [0.10, 0.27, 0.44, 0.61, 0.78, 0.92], rampFracs: [0.20, 0.50, 0.74], boxFracs: [0.07, 0.35, 0.58, 0.86],
      coinClusters: 16, bananas: 8, previewFrac: 0.14, attractFrac: 0.13, previewX: 0.0,
      build: function (add) {
        add.s(40, 4);
        add.c(22, 34, 22, 2.0, 18);
        add.c(22, 34, 22, -2.1, 14);
        add.c(22, 34, 22, 2.1, -10);
        add.c(22, 34, 22, -2.0, -14);
        add.s(22, 8);
        add.c(22, 32, 22, 2.2, 14);
        add.c(22, 32, 22, -2.3, 10);
        add.c(22, 32, 22, 2.1, -16);
        add.c(22, 32, 22, -2.0, -8);
        add.s(24, 0);
        add.c(26, 38, 26, 1.9, 6);
        add.c(26, 38, 26, -1.9, 0);
        add.s(26, 0);
      }
    },
    {
      id: 'desert', name: '사막 피라미드', emoji: '🏜️', themeId: 'desert', level: '중급', stars: 2, isNew: true, roadW: 1.02,
      desc: '모래언덕·피라미드 긴 직선',
      padFracs: [0.11, 0.26, 0.42, 0.58, 0.74, 0.90], rampFracs: [0.22, 0.55, 0.82], boxFracs: [0.06, 0.31, 0.54, 0.79],
      coinClusters: 18, bananas: 6, previewFrac: 0.10, attractFrac: 0.09, previewX: 0.0,
      build: function (add) {
        add.s(96, 6);
        add.c(30, 60, 30, 1.75, 14);
        add.s(86, -10);
        add.c(30, 60, 30, 1.75, -12);
        add.s(60, 6);
        add.c(30, 60, 30, 1.75, 8);
        add.s(70, 6);
        add.c(30, 60, 30, 1.75, -6);
        add.s(40, 0);
      }
    },
    {
      id: 'neon', name: '네온 밤 시티', emoji: '🌃', themeId: 'neon', level: '고급', stars: 3, isNew: true, roadW: 0.9,
      desc: '비 오는 네온 빌딩 협곡',
      padFracs: [0.10, 0.24, 0.38, 0.52, 0.66, 0.80, 0.92], rampFracs: [0.18, 0.46, 0.70, 0.88], boxFracs: [0.07, 0.30, 0.50, 0.73, 0.94],
      coinClusters: 18, bananas: 7, previewFrac: 0.16, attractFrac: 0.15, previewX: 0.0,
      build: function (add) {
        add.s(56, 0);
        add.c(12, 16, 12, 3.4, 5); add.s(16, 0);
        add.c(12, 16, 12, -3.4, 0); add.s(16, 0);
        add.c(12, 16, 12, 3.4, -5); add.s(16, 0);
        add.c(12, 16, 12, -3.4, 0); add.s(16, 0);
        add.c(12, 16, 12, 3.4, 4); add.s(16, 0);
        add.c(12, 16, 12, -3.4, 0);
        add.s(40, 0);
        add.c(20, 28, 20, 2.2, 8); add.s(26, 0);
        add.c(20, 28, 20, -2.2, -8); add.s(26, 0);
        add.c(12, 16, 12, 3.2, 0); add.s(14, 0);
        add.c(12, 16, 12, -3.2, 0); add.s(14, 0);
        add.c(12, 16, 12, 3.2, 0); add.s(14, 0);
        add.c(12, 16, 12, -3.2, 0);
        add.s(46, 0);
      }
    }
  ];

  // ------------------------------------------------------------------

  // ------------------------------------------------------------------
  function buildSegments(def) {
    var segs = [];
    function lastY() { return segs.length ? segs[segs.length - 1].p2.world.y : 0; }
    function addSegment(curve, y) {
      var n = segs.length;
      segs.push({
        index: n, curve: curve,
        p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
        p2: { world: { x: 0, y: y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
        sprites: [], items: [], clip: 0, frame: -1, boost: false, checker: false, arch: false, ramp: false, rampStart: false, icePatch: false, crosswalk: false, boxRow: false
      });
    }
    function addRoad(enter, hold, leave, curve, hill) {
      var startY = lastY(), endY = startY + hill * SEG_LEN, total = enter + hold + leave;
      var n;
      for (n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
      for (n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
      for (n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
    var add = {
      s: function (n, hill) { addRoad(0, n, 0, 0, hill || 0); },
      c: function (enter, hold, leave, curve, hill) { addRoad(enter, hold, leave, curve, hill || 0); }
    };
    def.build(add);
    // close elevation so the loop is seamless
    var y = lastY();
    if (Math.abs(y) > 1) addRoad(0, 50, 0, 0, -y / SEG_LEN); else addRoad(0, 50, 0, 0, 0);
    return segs;
  }

  function placeItems(tk, rand) {
    var segs = tk.segs, N = tk.N;
    var f, k, c, b, idx, q;
    // boost pads
    for (f = 0; f < tk.padFracs.length; f++) {
      var center = Math.floor(tk.padFracs[f] * N);
      for (k = -3; k <= 3; k++) segs[(center + k + N) % N].boost = true;
    }
    // neon rainbow jump ramps
    for (f = 0; f < tk.rampFracs.length; f++) {
      var rs = Math.floor(tk.rampFracs[f] * N);
      for (k = 0; k < 9; k++) {
        var si = (rs + k) % N;
        segs[si].ramp = true; segs[si].boost = false;
      }
      segs[rs].rampStart = true;
    }
    // item box rows (5 across the road)
    for (f = 0; f < tk.boxFracs.length; f++) {
      var bi = Math.floor(tk.boxFracs[f] * N) % N;
      if (segs[bi].ramp) bi = (bi + 12) % N;
      segs[bi].boxRow = true;
      var xs = [-0.68, -0.34, 0, 0.34, 0.68];
      for (k = 0; k < xs.length; k++) {
        segs[bi].items.push({ type: 'box', x: xs[k], z: bi * SEG_LEN + 100, phase: rand() * 6.283, alive: true, sx: 0, sy: 0, sw: 0 });
      }
    }
    // ice patches (slippery)
    if (tk.icePatches) {
      for (k = 60; k < N - 30; k++) {
        if ((k % 96) < 26 && !segs[k].ramp && !segs[k].boost && !segs[k].boxRow) segs[k].icePatch = true;
      }
    }
    // crosswalks (town)
    if (tk.crosswalks) {
      for (f = 0; f < tk.crosswalks.length; f++) {
        var ci = Math.floor(tk.crosswalks[f] * N) % N;
        for (k = 0; k < 3; k++) { var cs = (ci + k) % N; if (!segs[cs].ramp) segs[cs].crosswalk = true; }
      }
    }
    // star coins in clusters of 5
    for (c = 0; c < tk.coinClusters; c++) {
      var base = Math.floor(((c + 0.35) / tk.coinClusters) * N + (rand() - 0.5) * 14);
      if (base < 40) base += 40;
      var sign = (c % 3 === 1) ? -1 : 1;
      var x0 = rand() * 1.1 - 0.55;
      for (k = 0; k < 5; k++) {
        idx = (((base + k * 16) % N) + N) % N;
        var xk = clamp(x0 + sign * (k - 2) * 0.09, -0.72, 0.72);
        segs[idx].items.push({ type: 'coin', x: xk, z: idx * SEG_LEN + 100, phase: rand() * 6.283, alive: true, sx: 0, sy: 0, sw: 0 });
      }
    }
    // silly banana peels
    var placed = 0, guard = 0;
    while (placed < tk.bananas && guard < 300) {
      guard++;
      idx = (Math.floor(rand() * (N - 150)) + 95) % N;
      if (segs[idx].boost || segs[idx].ramp) continue;
      var ok = true;
      for (q = 0; q <= tk.bananas; q++) { if (segs[idx].items.length > 1) { ok = false; break; } }
      if (!ok) continue;
      segs[idx].items.push({ type: 'banana', x: rand() * 1.3 - 0.65, z: idx * SEG_LEN + 100, phase: rand() * 6.283, alive: true, sx: 0, sy: 0, sw: 0 });
      placed++;
    }
    tk.allItems = [];
    for (k = 0; k < N; k++) for (b = 0; b < segs[k].items.length; b++) tk.allItems.push(segs[k].items[b]);
  }

  function decorateTrack(tk) {
    var segs = tk.segs, N = tk.N, rand = mulberry32(hashStr(tk.id));
    function put(idx, img, worldW, offset) { segs[(((idx % N) + N) % N)].sprites.push({ img: img, worldW: worldW, offset: offset }); }
    var i, side, r;

    // START / FINISH gantry & checkered line
    segs[0].arch = true;
    segs[0].checker = true; segs[1].checker = true;

    // racing flags along the start straight
    for (i = 8; i <= 54; i += 9) { put(i, SPR.flag, 560, -1.42); put(i + 4, SPR.flag, 560, 1.42); }
    for (i = N - 27; i <= N - 6; i += 9) { put(i, SPR.flag, 560, -1.42); put(i + 4, SPR.flag, 560, 1.42); }

    var kind = tk.theme.kind;
    if (kind === 'park') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      put(38, SPR.grandstand2, 4900, -3.5); put(38, SPR.grandstand, 4900, 3.5);
      for (i = 78; i < N - 8; i += 8) {
        side = ((i / 8) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        if (r < 0.62) put(i, SPR.tree, 1500 + rand() * 420, side * (1.68 + rand() * 1.3));
        else put(i, SPR.bush, 900 + rand() * 300, side * (1.44 + rand() * 0.5));
        if (rand() < 0.34) put(i + 3, r < 0.5 ? SPR.tree : SPR.bush, 1250 + rand() * 350, -side * (1.8 + rand() * 1.2));
      }
      for (i = 120; i < N - 40; i += 31) put(i, SPR.tires, 640, (rand() < 0.5 ? -1 : 1) * 1.32);
      for (i = 110; i < N - 60; i += 205) put(i, SPR.billboard[((i / 205) | 0) % SPR.billboard.length], 2200, (((i / 205) | 0) % 2 === 0 ? -1 : 1) * 2.5);
    } else if (kind === 'coast') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      for (i = 74; i < N - 8; i += 7) {
        side = ((i / 7) | 0) % 2 === 0 ? -1 : 1;
        put(i, SPR.palm, 1380 + rand() * 380, side * (1.78 + rand() * 1.35));
        if (rand() < 0.34) put(i + 3, SPR.palm, 1120 + rand() * 300, -side * (1.95 + rand() * 1.4));
        if (rand() < 0.15) put(i + 2, SPR.umbrella, 980, side * (1.44 + rand() * 0.3));
      }
      put(Math.floor(0.17 * N), SPR.lighthouse, 1200, 3.35);
      put(Math.floor(0.45 * N), SPR.lighthouse, 1200, -3.35);
      put(Math.floor(0.71 * N), SPR.lighthouse, 1200, 3.35);
      for (i = 130; i < N - 60; i += 210) put(i, SPR.billboard[((i / 210) | 0) % SPR.billboard.length], 2200, (((i / 210) | 0) % 2 === 0 ? -1 : 1) * 2.55);
    } else if (kind === 'rainbow') {
      put(14, SPR.grandstand2, 4900, -3.5); put(14, SPR.grandstand, 4900, 3.5);
      for (i = 70; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        put(i, SPR.cloud, 1550 + rand() * 900, side * (1.8 + rand() * 1.4));
        if (rand() < 0.4) put(i + 3, SPR.cloud, 1200 + rand() * 700, -side * (2.05 + rand() * 1.3));
      }
      for (i = 88; i < N - 20; i += 23) put(i, SPR.starTotem, 560 + rand() * 120, (rand() < 0.5 ? -1 : 1) * (1.44 + rand() * 0.25));
      for (i = 150; i < N - 80; i += 175) put(i, SPR.rainbowArch, 6000, 0);
    } else if (kind === 'ice') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      for (i = 70; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        if (r < 0.48) put(i, SPR.pine, 1420 + rand() * 420, side * (1.72 + rand() * 1.3));
        else if (r < 0.72) put(i, SPR.snowman, 720, side * (1.5 + rand() * 0.35));
        else put(i, SPR.iceCrystal, 860 + rand() * 300, side * (1.56 + rand() * 0.9));
        if (rand() < 0.36) put(i + 3, rand() < 0.5 ? SPR.pine : SPR.iceCrystal, 1100 + rand() * 340, -side * (1.9 + rand() * 1.2));
      }
      for (i = 130; i < N - 90; i += 180) put(i, SPR.iceArch, 6400, 0);
    } else if (kind === 'lava') {
      put(14, SPR.grandstand2, 4900, -3.5); put(14, SPR.grandstand, 4900, 3.5);
      for (i = 64; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        if (r < 0.5) put(i, SPR.obsidian, 980 + rand() * 420, side * (1.72 + rand() * 1.2));
        else if (r < 0.82) put(i, SPR.lavaPool, 1050 + rand() * 300, side * (1.5 + rand() * 0.4));
        else put(i, SPR.tires, 640, side * 1.34);
        if (rand() < 0.4) put(i + 3, SPR.obsidian, 820 + rand() * 380, -side * (1.9 + rand() * 1.1));
      }
      put(Math.floor(0.18 * N), SPR.volcano, 6200, -2.9);
      put(Math.floor(0.52 * N), SPR.volcano, 7000, 3.1);
      put(Math.floor(0.80 * N), SPR.volcano, 5600, -3.2);
    } else if (kind === 'sky') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      for (i = 66; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        put(i, SPR.goldCloud, 1550 + rand() * 900, side * (1.8 + rand() * 1.4));
        if (rand() < 0.4) put(i + 3, SPR.goldCloud, 1200 + rand() * 700, -side * (2.05 + rand() * 1.3));
      }
      for (i = 84; i < N - 30; i += 26) put(i, SPR.goldTower, 900 + rand() * 240, (rand() < 0.5 ? -1 : 1) * (1.72 + rand() * 0.5));
      for (i = 140; i < N - 90; i += 170) put(i, SPR.castleArch, 6400, 0);
    } else if (kind === 'town') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      for (i = 64; i < N - 8; i += 5) {
        side = ((i / 5) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        // apartment towers both sides
        if (r < 0.62) put(i, SPR.apt[((i / 5) | 0) % SPR.apt.length], 2500 + rand() * 700, side * (2.5 + rand() * 1.2));
        else if (r < 0.78) put(i, SPR.shopMart, 1350, side * (1.78 + rand() * 0.2));
        else if (r < 0.94) put(i, SPR.shopCafe, 1350, side * (1.78 + rand() * 0.2));
        else put(i, SPR.playground, 1500, side * 1.84);
        // street trees (cherry / green)
        if (rand() < 0.85) put(i + 2, rand() < 0.5 ? SPR.cherry : SPR.tree, 760 + rand() * 180, side * (1.42 + rand() * 0.12));
        if (rand() < 0.5) put(i + 3, rand() < 0.6 ? SPR.apt[(((i / 5) | 0) + 2) % SPR.apt.length] : SPR.shopCafe, 2200 + rand() * 600, -side * (2.6 + rand() * 1.1));
      }
      for (i = 120; i < N - 40; i += 40) put(i, SPR.tires, 560, (rand() < 0.5 ? -1 : 1) * 1.3);
      for (i = 110; i < N - 60; i += 200) put(i, SPR.billboard[((i / 200) | 0) % SPR.billboard.length], 1900, (((i / 200) | 0) % 2 === 0 ? -1 : 1) * 2.3);
    } else if (kind === 'bridge') {
      put(14, SPR.grandstand2, 4900, -3.5); put(14, SPR.grandstand, 4900, 3.5);
      // suspension bridge pylons + cables every stretch, buoys & sailboats on the sea, gulls
      for (i = 40; i < N - 20; i += 58) {
        put(i, SPR.pylon, 2300, -1.86); put(i, SPR.pylon, 2300, 1.86);
      }
      for (i = 60; i < N - 10; i += 7) {
        side = ((i / 7) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        if (r < 0.42) put(i, SPR.buoy, 520, side * (2.1 + rand() * 1.6));
        else if (r < 0.72) put(i, SPR.sailboat, 1900 + rand() * 900, side * (3.2 + rand() * 2.4));
        else put(i, SPR.gull, 700, side * (1.5 + rand() * 1.4));
        if (rand() < 0.35) put(i + 4, SPR.sailboat, 1500 + rand() * 800, -side * (2.8 + rand() * 2.2));
      }
      for (i = 150; i < N - 90; i += 210) put(i, SPR.billboard[((i / 210) | 0) % SPR.billboard.length], 1900, (((i / 210) | 0) % 2 === 0 ? -1 : 1) * 2.6);
    } else if (kind === 'candy') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      for (i = 62; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        if (r < 0.32) put(i, SPR.lollipop[((i / 6) | 0) % SPR.lollipop.length], 1500 + rand() * 500, side * (1.72 + rand() * 1.1));
        else if (r < 0.54) put(i, SPR.candyCane, 1150 + rand() * 220, side * (1.5 + rand() * 0.22));
        else if (r < 0.78) put(i, SPR.cupcake, 1320 + rand() * 320, side * (1.76 + rand() * 0.7));
        else put(i, SPR.tree, 1200 + rand() * 320, side * (1.8 + rand() * 0.9));
        if (rand() < 0.4) put(i + 3, r < 0.5 ? SPR.lollipop[(((i / 6) | 0) + 1) % SPR.lollipop.length] : SPR.cupcake, 1060 + rand() * 320, -side * (1.9 + rand() * 1.1));
      }
      for (i = 120; i < N - 80; i += 170) put(i, SPR.candyArch, 6400, 0);
    } else if (kind === 'autumn') {
      put(14, SPR.grandstand, 4900, -3.5); put(14, SPR.grandstand2, 4900, 3.5);
      for (i = 60; i < N - 8; i += 5) {
        side = ((i / 5) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        put(i, SPR.maple[((i / 5) | 0) % SPR.maple.length], 1350 + rand() * 480, side * (1.62 + rand() * 1.2));
        if (r < 0.4) put(i + 2, rand() < 0.55 ? SPR.maple[(((i / 5) | 0) + 1) % SPR.maple.length] : SPR.bush, 1000 + rand() * 300, -side * (1.72 + rand() * 1.0));
        if (r > 0.62) put(i + 3, SPR.tires, 640, side * 1.3);
      }
      // giant maple arch landmarks on the two big climbs
      put(Math.floor(0.22 * N), SPR.mapleArch, 6200, 0);
      put(Math.floor(0.55 * N), SPR.mapleArch, 6200, 0);
      put(Math.floor(0.84 * N), SPR.mapleArch, 6200, 0);
    } else if (kind === 'desert') {
      put(14, SPR.grandstand2, 4900, -3.5); put(14, SPR.grandstand, 4900, 3.5);
      for (i = 66; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        r = rand();
        if (r < 0.34) put(i, SPR.cactus, 900 + rand() * 300, side * (1.56 + rand() * 0.8));
        else if (r < 0.62) put(i, SPR.palm, 1300 + rand() * 380, side * (1.76 + rand() * 1.0));
        else put(i, SPR.palm, 1200 + rand() * 320, side * (1.82 + rand() * 0.9));
        if (rand() < 0.32) put(i + 3, rand() < 0.5 ? SPR.cactus : SPR.palm, 1000 + rand() * 320, -side * (1.84 + rand() * 1.0));
      }
      put(Math.floor(0.16 * N), SPR.pyramid, 7200, -3.3);
      put(Math.floor(0.42 * N), SPR.pyramid, 5800, 3.6);
      put(Math.floor(0.68 * N), SPR.pyramid, 7600, -3.6);
      put(Math.floor(0.9 * N), SPR.pyramid, 5600, 3.4);
      put(Math.floor(0.2 * N), SPR.desertArch, 6400, 0);
      put(Math.floor(0.54 * N), SPR.desertArch, 6400, 0);
      put(Math.floor(0.82 * N), SPR.desertArch, 6400, 0);
    } else if (kind === 'neon') {
      put(14, SPR.grandstand2, 4900, -3.5); put(14, SPR.grandstand, 4900, 3.5);
      for (i = 56; i < N - 6; i += 4) {
        side = ((i / 4) | 0) % 2 === 0 ? -1 : 1;
        put(i, SPR.neonTower[((i / 4) | 0) % SPR.neonTower.length], 2600 + rand() * 1200, side * (2.85 + rand() * 1.7));
        if (rand() < 0.7) put(i + 2, SPR.neonTower[(((i / 4) | 0) + 2) % SPR.neonTower.length], 2300 + rand() * 1100, -side * (3.0 + rand() * 1.8));
        if (rand() < 0.22) put(i + 3, SPR.neonTower[(((i / 4) | 0) + 1) % SPR.neonTower.length], 1800 + rand() * 400, side * (2.2 + rand() * 0.5));
      }
      for (i = 96; i < N - 70; i += 150) put(i, SPR.neonArch, 6400, 0);
    }
    placeItems(tk, rand);
  }

  function buildMap(tk) {
    var segs = tk.segs, N = tk.N;
    var step = 4, pts = [[0, 0]], x = 0, z = 0, ang = 0;
    for (var i = 0; i < N; i += step) {
      ang += segs[i].curve * 0.030;
      x += Math.sin(ang) * step; z += Math.cos(ang) * step;
      pts.push([x, z]);
    }
    var n = pts.length, ex = pts[n - 1][0], ez = pts[n - 1][1];
    for (var k = 0; k < n; k++) { var f = k / (n - 1); pts[k][0] -= ex * f; pts[k][1] -= ez * f; }
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var j = 0; j < n; j++) { minX = Math.min(minX, pts[j][0]); maxX = Math.max(maxX, pts[j][0]); minZ = Math.min(minZ, pts[j][1]); maxZ = Math.max(maxZ, pts[j][1]); }
    var span = Math.max(maxX - minX, maxZ - minZ) || 1, sc = 0.74 / span;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    tk.map = pts.map(function (p) { return [0.5 + (p[0] - cx) * sc, 0.5 + (p[1] - cz) * sc]; });
  }

  function buildTrackObj(def) {
    var segs = buildSegments(def);
    var N = segs.length;
    var tk = {
      id: def.id, name: def.name, emoji: def.emoji, level: def.level, stars: def.stars, isNew: def.isNew, desc: def.desc,
      theme: THEMES[def.themeId], themeId: def.themeId,
      segs: segs, N: N, L: N * SEG_LEN,
      padFracs: def.padFracs, rampFracs: def.rampFracs, boxFracs: def.boxFracs, coinClusters: def.coinClusters, bananas: def.bananas,
      icePatches: !!def.icePatches, crosswalks: def.crosswalks || null,
      roadW: ROAD_WIDTH * (def.roadW || 1), roadScale: def.roadW || 1,
      previewFrac: def.previewFrac, attractFrac: def.attractFrac || def.previewFrac, previewX: def.previewX || 0, allItems: [], map: null
    };
    decorateTrack(tk);
    buildMap(tk);
    return tk;
  }

  var TRACKS = {};
  var TRACK_LIST = [];

  // ------------------------------------------------------------------
  // Game state
  // ------------------------------------------------------------------
  var G = {
    state: 'title',
    selectedTrackId: store.get('track', 'park'),
    selectedKartId: store.get('kart', 'blue'),
    track: null, kart: KART_BY_ID.blue,
    attractTrack: null, attractT: 0, attractPos: 0,
    ais: [], traveled: 0, playerX: 0.32, vX: 0, speed: 0,
    boostTimer: 0, boostPow: 1, spinTimer: 0, spinDir: 1, padCd: 0, rampCd: 0,
    air: 0, airY: 0, jumpV: 0, landSquash: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftVis: 0, driftTier: 0, driftSpark: 0,
    combo: 0, comboTimer: 0, comboBump: 0,
    item: null, itemCount: 0, roulette: null, rouletteTickT: 0,
    starTimer: 0, magnetTimer: 0, bigTimer: 0, starNoteT: 0,
    balloons: [],
    coins: 0, lapsDone: 0, cpCount: 0, raceTime: 0, raceTimeFinal: 0,
    steerVis: 0, camDepth: BASE_DEPTH, bgX: 0, shake: 0,
    countdownT: 0, cdStep: -1, finishT: 0,
    finalRank: 1, standings: null, newRecord: false, bestTime: null, prevBest: null,
    tAnim: 0, frameNo: 0,
    coinHits: 0, padHits: 0, bananaHits: 0, bumpHits: 0, boxHits: 0, rampJumps: 0, starHits: 0, balloonHits: 0, driftBoosts: 0
  };
  if (!TRACKS[G.selectedTrackId] && ['park', 'coast', 'rainbow', 'ice', 'lava', 'sky', 'town', 'bridge', 'candy', 'autumn', 'desert', 'neon'].indexOf(G.selectedTrackId) < 0) G.selectedTrackId = 'park';
  if (!KART_BY_ID[G.selectedKartId]) G.selectedKartId = 'blue';
  G.kart = KART_BY_ID[G.selectedKartId];

  var particles = [];
  var confetti = [];
  var frameCounter = 0;
  var cdHideTimer = null;
  var toastTimer = null;

  // ------------------------------------------------------------------
  // particles
  // ------------------------------------------------------------------
  function emit(p) { if (particles.length < 300) particles.push(p); }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
      p.vx *= (p.drag == null ? 0.985 : p.drag);
      p.rot = (p.rot || 0) + (p.vr || 0) * dt;
    }
  }
  function drawParticles(g) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = clamp(p.life / p.max, 0, 1);
      if (p.kind === 'smoke') {
        g.globalAlpha = a * 0.5;
        g.fillStyle = p.col || '#FFFFFF';
        g.beginPath(); g.arc(p.x, p.y, p.size * (1.7 - a * 0.7), 0, 6.3); g.fill();
      } else if (p.kind === 'star') {
        g.globalAlpha = a; g.fillStyle = p.col || '#FFE066';
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot || 0); drawStar(g, 0, 0, 4, p.size * (0.6 + a * 0.6), p.size * 0.38 * (0.6 + a * 0.6)); g.fill(); g.restore();
      } else if (p.kind === 'streak') {
        g.globalAlpha = a; g.strokeStyle = p.col || '#FFE066'; g.lineWidth = p.size; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke();
      } else {
        g.globalAlpha = a; g.fillStyle = p.col || '#9FE0FF';
        g.beginPath(); g.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, 6.3); g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  function sparkleBurst(x, y, colors, n, spd) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random() * 0.9);
      emit({ kind: i % 2 ? 'star' : 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, g: spd * 1.1, life: 0.45 + Math.random() * 0.35, max: 0.8, size: 4 + Math.random() * 7, col: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
    }
  }
  function updateConfetti(dt) {
    for (var i = confetti.length - 1; i >= 0; i--) {
      var c = confetti[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 480 * dt; c.vx *= 0.995; c.rot += c.vr * dt; c.life -= dt;
      if (c.life <= 0 || c.y > VIEW.h + 30) confetti.splice(i, 1);
    }
  }
  function spawnConfetti() {
    confetti.length = 0;
    var cols = ['#FFD23F', '#FF4D6D', '#3EC9FF', '#4FE36B', '#FF8A3D', '#FFFFFF', '#C26BFF'];
    for (var i = 0; i < 90; i++) {
      confetti.push({ x: Math.random() * VIEW.w, y: -20 - Math.random() * VIEW.h * 0.5, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 220, rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 12, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, col: cols[i % cols.length], life: 2.2 + Math.random() * 1.8 });
    }
  }
  function drawConfetti(g) {
    for (var i = 0; i < confetti.length; i++) {
      var c = confetti[i];
      g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.globalAlpha = clamp(c.life, 0, 1);
      g.fillStyle = c.col; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * (0.4 + 0.6 * Math.abs(Math.sin(c.rot * 1.3))));
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------
  // Tilt steering (DeviceOrientation)
  // ------------------------------------------------------------------
  function tiltSteerRaw(beta, gamma, a) {
    a = (((a % 360) + 360) % 360);
    if (a === 90) return beta;         // landscape, device top to the left
    if (a === 270) return -beta;       // landscape, device top to the right
    if (a === 180) return -gamma;      // upside-down portrait
    return gamma;                      // portrait
  }

  // ---- tilt sensitivity presets (감도 3단계: 약 / 보통 / 강) ----
  //  dead        : dead zone in degrees (no steering inside)
  //  range       : degrees past the dead zone that reach full deflection
  //  curveExp    : soft curve exponent ( >1 = gentle near the centre )
  //  maxOut      : highest steering output (0..1)
  //  smoothAlpha : low-pass filter factor per 60Hz frame (smaller = calmer)
  var TILT_PRESETS = {
    soft:   { key: 'soft',   label: '약',   dead: 7,   range: 34, curveExp: 1.45, maxOut: 0.68, smoothAlpha: 0.14 },
    mid:    { key: 'mid',    label: '보통', dead: 6,   range: 28, curveExp: 1.25, maxOut: 0.85, smoothAlpha: 0.22 },
    strong: { key: 'strong', label: '강',   dead: 4.5, range: 22, curveExp: 1.0,  maxOut: 1.0,  smoothAlpha: 0.32 }
  };
  var TILT_LEVELS = ['soft', 'mid', 'strong'];
  function tiltPreset(key) { return TILT_PRESETS[key] || TILT_PRESETS.soft; }
  var tiltLevel = (function () { var v = store.get('tiltLevel', 'soft'); return TILT_PRESETS[v] ? v : 'soft'; })();
  function tiltCurve(d, preset) {
    var a = Math.abs(d);
    if (a <= preset.dead) return 0;
    var n = clamp((a - preset.dead) / preset.range, 0, 1);
    var out = Math.pow(n, preset.curveExp) * preset.maxOut;
    return d < 0 ? -out : out;
  }

  var Tilt = (function () {
    var status = 'off';           // off | waiting | calibrating | on
    var value = 0, neutral = null, samples = [], calibStart = 0;
    var smoothVal = 0, lastEventT = 0;   // low-pass filter state
    var listening = false, watchdog = null;
    var listeners = [];
    function resetFilter() { smoothVal = 0; lastEventT = 0; value = 0; }
    function fire() { for (var i = 0; i < listeners.length; i++) { try { listeners[i](); } catch (e) { /* ignore */ } } }
    function setStatus(s) { if (status === s) return; status = s; fire(); }
    function angle() {
      var a = 0;
      if (screen.orientation && typeof screen.orientation.angle === 'number') a = screen.orientation.angle;
      else if (typeof window.orientation === 'number') a = window.orientation;
      a = ((a % 360) + 360) % 360;
      return a;
    }
    function rawFromEvent(e) {
      var beta = typeof e.beta === 'number' ? e.beta : 0;
      var gamma = typeof e.gamma === 'number' ? e.gamma : 0;
      return tiltSteerRaw(beta, gamma, angle());
    }
    function onOrient(e) {
      if (!listening) return;
      if (e.beta == null && e.gamma == null) return;
      var now = performance.now();
      if (status === 'waiting') { calibStart = now; samples = []; setStatus('calibrating'); }
      if (status === 'calibrating') {
        samples.push(rawFromEvent(e));
        var slow = (now - calibStart) > 900;
        if (samples.length >= 10 || (slow && samples.length >= 1)) {
          var sum = 0; for (var i = 0; i < samples.length; i++) sum += samples[i];
          neutral = sum / samples.length;
          resetFilter(); lastEventT = now;
          setStatus('on');
        } else { value = 0; return; }
      }
      if (status === 'on') {
        var preset = tiltPreset(tiltLevel);
        var target = tiltCurve(rawFromEvent(e) - neutral, preset);
        // low-pass filter: frame-rate independent exponential smoothing so that hand
        // tremors and sudden spikes never reach the kart at full strength
        var dt = lastEventT ? (now - lastEventT) / 1000 : 1 / 60;
        lastEventT = now;
        dt = clamp(dt, 1 / 240, 0.1);
        var alpha = 1 - Math.pow(1 - preset.smoothAlpha, dt * 60);
        smoothVal += (target - smoothVal) * alpha;
        if (target === 0 && Math.abs(smoothVal) < 0.004) smoothVal = 0;
        value = clamp(smoothVal, -1, 1);
      }
    }
    function startListening() {
      if (listening) return;
      window.addEventListener('deviceorientation', onOrient);
      listening = true;
    }
    function stopListening() {
      if (!listening) return;
      window.removeEventListener('deviceorientation', onOrient);
      listening = false;
    }
    function begin() {
      startListening();
      neutral = null; samples = []; resetFilter();
      setStatus('waiting');
      clearTimeout(watchdog);
      watchdog = setTimeout(function () {
        if (status === 'waiting') { stopListening(); value = 0; setStatus('off'); if (Tilt.onBlocked) Tilt.onBlocked(); }
      }, 1600);
    }
    function enable() {
      return new Promise(function (resolve) {
        var D = window.DeviceOrientationEvent;
        if (typeof D === 'undefined') { resolve(false); return; }
        if (typeof D.requestPermission === 'function') {
          var p;
          try { p = D.requestPermission(); } catch (err) { resolve(false); return; }
          Promise.resolve(p).then(function (res) {
            if (res === 'denied') { resolve(false); return; }
            begin(); resolve(true);
          }).catch(function () { resolve(false); });
        } else { begin(); resolve(true); }
      });
    }
    function disable() { clearTimeout(watchdog); stopListening(); neutral = null; samples = []; resetFilter(); setStatus('off'); }
    function recalibrate() { if (status === 'on' || status === 'calibrating' || status === 'waiting') { samples = []; neutral = null; calibStart = performance.now(); resetFilter(); setStatus('calibrating'); } }
    window.addEventListener('orientationchange', function () { setTimeout(recalibrate, 260); });
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', function () { setTimeout(recalibrate, 260); });
    return {
      enable: enable, disable: disable, onChange: function (fn) { listeners.push(fn); },
      status: function () { return status; }, value: function () { return status === 'on' ? value : 0; },
      angle: angle, onBlocked: null
    };
  })();

  // ------------------------------------------------------------------
  // Input
  // ------------------------------------------------------------------
  var input = { left: false, right: false, drift: false };
  function bindHold(node, onDown, onUp) {
    var activeId = null;
    node.addEventListener('pointerdown', function (e) {
      e.preventDefault(); if (activeId !== null) return; activeId = e.pointerId;
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      node.classList.add('down'); onDown();
    });
    function end(e) {
      if (activeId === null || (e && e.pointerId !== activeId)) return;
      activeId = null; node.classList.remove('down'); onUp();
    }
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    node.addEventListener('lostpointercapture', end);
  }
  bindHold(el.btnLeft, function () { input.left = true; }, function () { input.left = false; });
  bindHold(el.btnRight, function () { input.right = true; }, function () { input.right = false; });
  bindHold(el.btnDrift, function () { input.drift = true; }, function () { input.drift = false; });
  el.btnItem.addEventListener('pointerdown', function (e) {
    e.preventDefault(); el.btnItem.classList.add('down'); useItem();
    setTimeout(function () { el.btnItem.classList.remove('down'); }, 140);
  });
  el.btnItem.addEventListener('pointerup', function () { el.btnItem.classList.remove('down'); });
  el.btnItem.addEventListener('pointercancel', function () { el.btnItem.classList.remove('down'); });
  window.addEventListener('pointerdown', function () { Sound.resume(); }, { passive: true });

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      if (G.state === 'title') { cycleKart(-1); e.preventDefault(); return; }
      input.left = true; e.preventDefault();
    } else if (k === 'ArrowRight') {
      if (G.state === 'title') { cycleKart(1); e.preventDefault(); return; }
      input.right = true; e.preventDefault();
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      if (G.state === 'title') { cycleTrack(k === 'ArrowUp' ? -1 : 1); e.preventDefault(); }
    } else if (k === 'Shift' || k === 'd' || k === 'D') {
      input.drift = true; e.preventDefault();
    } else if (k === ' ' || k === 'Spacebar' || e.code === 'Space' || k === 'e' || k === 'E' || k === 'f' || k === 'F') {
      if (G.state === 'racing') { useItem(); e.preventDefault(); }
      else if (G.state === 'title') { startRace(G.selectedTrackId, G.selectedKartId); e.preventDefault(); }
    } else if (k === 'Enter') {
      if (G.state === 'title') startRace(G.selectedTrackId, G.selectedKartId);
      else if (G.state === 'results') startRace(G.track.id, G.kart.id);
    }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') input.left = false;
    else if (k === 'ArrowRight') input.right = false;
    else if (k === 'Shift' || k === 'd' || k === 'D') input.drift = false;
  });
  window.addEventListener('blur', function () { input.left = false; input.right = false; input.drift = false; });

  // ------------------------------------------------------------------
  // UI helpers: toast, countdown pop, tilt UI
  // ------------------------------------------------------------------
  function showToast(msg, ms) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 4200);
  }
  function popCount(text, cls, dur) {
    el.countText.textContent = text;
    el.countText.className = 'pop' + (cls ? ' ' + cls : '');
    el.countText.style.setProperty('--dur', dur + 's');
    el.countText.style.animation = 'none';
    void el.countText.offsetWidth;
    el.countText.style.animation = '';
    el.countdown.classList.add('show');
    clearTimeout(cdHideTimer);
    cdHideTimer = setTimeout(function () { if (el.countText.textContent === text) el.countdown.classList.remove('show'); }, dur * 1000 + 40);
  }
  function updateTiltUI() {
    var st = Tilt.status();
    el.tiltBtn.classList.toggle('on', st === 'on');
    el.tiltBtn.classList.toggle('cal', st === 'waiting' || st === 'calibrating');
    el.tiltBtn.setAttribute('aria-pressed', st === 'off' ? 'false' : 'true');
    el.tiltState.textContent = st === 'off' ? 'OFF' : (st === 'on' ? 'ON' : '…');
    updateTiltLevelUI();
  }
  function nextTiltLevel(key) {
    var i = TILT_LEVELS.indexOf(key);
    return TILT_LEVELS[(i + 1) % TILT_LEVELS.length];
  }
  function updateTiltLevelUI() {
    var p = tiltPreset(tiltLevel);
    var nx = tiltPreset(nextTiltLevel(tiltLevel));
    el.tiltLvlTxt.textContent = p.label;
    el.tiltLvlBtn.dataset.level = tiltLevel;
    el.tiltLvlBtn.classList.toggle('tilt-off', Tilt.status() === 'off');
    el.tiltLvlBtn.setAttribute('aria-label', '기울기 감도 ' + p.label + ' · 누르면 ' + nx.label);
  }
  function setTiltLevel(key) {
    if (!TILT_PRESETS[key]) return;
    tiltLevel = key;
    store.set('tiltLevel', key);
    updateTiltLevelUI();
  }
  var TILT_LEVEL_TOAST = {
    soft: '기울기 감도 약 · 아주 부드럽게 조종해요',
    mid: '기울기 감도 보통 · 적당히 부드럽게 조종해요',
    strong: '기울기 감도 강 · 민감하게 꺾여요'
  };
  var lastTiltStatus = 'off';
  Tilt.onChange(function () {
    var st = Tilt.status();
    if (st === 'on' && lastTiltStatus !== 'on') showToast('📱 기울기 핸들 켜짐! 감도 \'' + tiltPreset(tiltLevel).label + '\' · 살짝 기울여 꺾어요', 2200);
    lastTiltStatus = st; updateTiltUI();
  });
  Tilt.onBlocked = function () {
    updateTiltUI();
    showToast('이 화면에선 기울기 센서가 막혀 있어요 · 터치 버튼으로 달려요!', 3200);
  };
  el.tiltBtn.addEventListener('click', function () {
    Sound.resume();
    if (Tilt.status() === 'off') {
      Tilt.enable().then(function (ok) {
        if (!ok) showToast('이 화면에선 기울기 센서가 막혀 있어요 · 터치 버튼으로 달려요!', 3200);
        updateTiltUI();
      });
    } else { Tilt.disable(); updateTiltUI(); }
  });
  el.tiltLvlBtn.addEventListener('click', function () {
    Sound.resume();
    setTiltLevel(nextTiltLevel(tiltLevel));
    showToast(TILT_LEVEL_TOAST[tiltLevel], 1500);
  });
  function refreshMuteIcon() { el.muteBtn.textContent = Sound.isMuted() ? '🔇' : '🔊'; el.muteBtn.setAttribute('aria-pressed', Sound.isMuted() ? 'true' : 'false'); }
  el.muteBtn.addEventListener('click', function () { Sound.setMuted(!Sound.isMuted()); refreshMuteIcon(); });

  // ------------------------------------------------------------------
  // race setup
  // ------------------------------------------------------------------
  function makeAI(id, name, pal, base, traveled, x, laneBase, laneFreq, lanePhase) {
    return { id: id, name: name, pal: pal, base: base, traveled: traveled, x: x, speed: 0, laneBase: laneBase, laneFreq: laneFreq, lanePhase: lanePhase, laneT: 0, bumpCd: 0, phase: lanePhase * 2, spinTimer: 0, spinMax: 1.6 };
  }
  function resetRace() {
    var tk = G.track;
    G.traveled = 0; G.playerX = 0.32; G.vX = 0; G.speed = 0; G.boostTimer = 0; G.boostPow = G.kart.boostMul; G.spinTimer = 0; G.spinDir = 1; G.padCd = 0; G.rampCd = 0;
    G.air = 0; G.airY = 0; G.jumpV = 0; G.landSquash = 0;
    G.drifting = false; G.driftDir = 0; G.driftCharge = 0; G.driftVis = 0; G.driftTier = 0; G.driftSpark = 0;
    G.combo = 0; G.comboTimer = 0; G.comboBump = 0;
    G.item = null; G.itemCount = 0; G.roulette = null; G.rouletteTickT = 0;
    G.starTimer = 0; G.magnetTimer = 0; G.bigTimer = 0; G.starNoteT = 0; G.balloons = [];
    G.coins = 0; G.lapsDone = 0; G.cpCount = 0; G.raceTime = 0; G.raceTimeFinal = 0;
    G.steerVis = 0; G.camDepth = BASE_DEPTH; G.bgX = 0; G.shake = 0;
    G.countdownT = 0; G.cdStep = -1; G.finishT = 0; G.newRecord = false; G.finalRank = 1; G.standings = null;
    G.coinHits = 0; G.padHits = 0; G.bananaHits = 0; G.bumpHits = 0; G.boxHits = 0; G.rampJumps = 0; G.starHits = 0; G.balloonHits = 0; G.driftBoosts = 0;
    particles.length = 0; confetti.length = 0;
    for (var i = 0; i < tk.allItems.length; i++) tk.allItems[i].alive = true;
    G.ais = [
      makeAI('crimson', '빨강 카트', 'crimson', 0.955, 650, -0.42, -0.38, 0.62, 0.4),
      makeAI('emerald', '초록 카트', 'emerald', 0.93, 420, 0.42, 0.36, 0.74, 2.1),
      makeAI('sunburst', '노랑 카트', 'sunburst', 0.905, 190, -0.40, -0.10, 0.88, 4.0)
    ];
  }

  function startRace(trackId, kartId) {
    if (!TRACKS[trackId]) trackId = 'park';
    if (kartId && KART_BY_ID[kartId]) G.selectedKartId = kartId;
    G.kart = KART_BY_ID[G.selectedKartId] || KART_BY_ID.blue;
    G.track = TRACKS[trackId];
    G.selectedTrackId = trackId;
    store.set('track', trackId);
    store.set('kart', G.kart.id);
    resetRace();
    G.state = 'countdown';
    el.hud.classList.remove('hidden');
    el.selectScreen.classList.add('hidden');
    el.resultScreen.classList.add('hidden');
    el.countdown.classList.remove('show');
    input.left = false; input.right = false; input.drift = false;
    Sound.resume();
    Sound.engineStart();
    hudCache.invalidate = true;
    updateHud(true);
  }

  function finishRace() {
    G.state = 'finishing';
    G.finishT = 0;
    G.raceTimeFinal = G.raceTime;
    popCount('FINISH!', 'go', 1.0);
    var list = [{ id: 'player', name: '내 카트', pal: G.kart.id, traveled: G.traveled, isPlayer: true }];
    for (var i = 0; i < G.ais.length; i++) list.push({ id: G.ais[i].id, name: G.ais[i].name, pal: G.ais[i].pal, traveled: G.ais[i].traveled, isPlayer: false });
    list.sort(function (a, b) { return b.traveled - a.traveled; });
    for (var k = 0; k < list.length; k++) list[k].rank = k + 1;
    G.standings = list;
    G.finalRank = 1;
    for (var q = 0; q < list.length; q++) if (list[q].isPlayer) G.finalRank = list[q].rank;

    var key = 'best.' + G.track.id;
    var prev = store.get(key, null);
    G.prevBest = prev;
    var t = Math.round(G.raceTimeFinal * 100) / 100;
    G.newRecord = !prev || t < prev.time;
    G.bestTime = G.newRecord ? t : prev.time;
    if (G.newRecord) store.set(key, { time: t, coins: G.coins, win: G.finalRank === 1 || (prev && prev.win) });
    else store.set(key, { time: prev.time, coins: Math.max(G.coins, prev.coins || 0), win: G.finalRank === 1 || (prev && prev.win) });

    Sound.engineStop();
    Sound.fanfare(G.finalRank);
  }

  function showResults() {
    G.state = 'results';
    el.hud.classList.add('hidden');
    var st = G.standings, rank = G.finalRank, tk = G.track;
    var titles = { 1: '우와! 1위! 🏆', 2: '2위! 아주 좋아요!', 3: '3위! 잘 달렸어요!', 4: '4위! 다음엔 더 빨리!' };
    el.resTitle.textContent = titles[rank];
    el.resTitle.className = 'result-title r' + rank;
    el.resTrack.textContent = tk.emoji + ' ' + tk.name + ' · ' + G.kart.name;
    el.resTime.textContent = fmtTime(G.raceTimeFinal);
    el.resCoins.textContent = '★ ' + G.coins;
    el.resBest.textContent = fmtTime(G.bestTime);
    el.newRecord.classList.toggle('hidden', !G.newRecord);

    var order = [st[1], st[0], st[2], st[3]];
    el.podium.innerHTML = '';
    order.forEach(function (r) {
      if (!r) return;
      var col = document.createElement('div');
      col.className = 'pod-col pod-' + r.rank + (r.isPlayer ? ' pod-me' : '');
      var block = document.createElement('div'); block.className = 'pod-block';
      var rk = document.createElement('span'); rk.className = 'pod-rank'; rk.textContent = r.rank + '위';
      var nm = document.createElement('span'); nm.className = 'pod-name'; nm.textContent = r.name;
      block.appendChild(rk); block.appendChild(nm);
      var cv = document.createElement('canvas'); cv.className = 'pod-kart'; cv.width = 260; cv.height = 200;
      cv.getContext('2d').drawImage(SPR.karts[r.pal], 0, 0, 260, 200);
      col.appendChild(cv); col.appendChild(block);
      el.podium.appendChild(col);
    });
    spawnConfetti();
    el.resultScreen.classList.remove('hidden');
  }

  function backToSelect() {
    G.state = 'title';
    el.resultScreen.classList.add('hidden');
    el.hud.classList.add('hidden');
    el.selectScreen.classList.remove('hidden');
    el.countdown.classList.remove('show');
    Sound.engineStop();
    updateBestLabels();
    updateHeaderChips();
  }

  // ------------------------------------------------------------------
  // boost, coins, banana, items
  // ------------------------------------------------------------------
  function padBoost() {
    G.boostTimer = Math.max(G.boostTimer, 1.5);
    G.boostPow = Math.max(G.boostPow, G.kart.boostMul);
    G.speed = Math.max(G.speed, MAX_SPEED * G.kart.topMul * 1.08);
    G.padCd = 0.9; G.padHits++;
    G.shake = Math.max(G.shake, 5);
    Sound.boost();
    var m = heroMetrics(VIEW.w, VIEW.h);
    sparkleBurst(m.cx, m.by - m.kh * 0.15, RAINBOW, 18, 1000);
  }
  var magnetCoinCd = 0;
  function collectCoin(it, viaMagnet) {
    it.alive = false;
    G.coins++; G.coinHits++;
    Sound.coin();
    var m = heroMetrics(VIEW.w, VIEW.h);
    if (viaMagnet) {
      var sx = it.sx || (m.cx + (Math.random() - 0.5) * VIEW.w * 0.4), sy = it.sy || m.by - 120;
      for (var i = 0; i < 3; i++) {
        var t = 0.12 + i * 0.05;
        emit({ kind: 'streak', x: sx + (Math.random() - 0.5) * 20, y: sy, vx: (m.cx - sx) / t, vy: (m.by - m.kh * 0.4 - sy) / t, g: 0, drag: 1, life: 0.28 + Math.random() * 0.14, max: 0.42, size: 3 + Math.random() * 3, col: i % 2 ? '#FFE066' : '#FFFFFF' });
      }
    } else if (it.sx || it.sy) sparkleBurst(it.sx, it.sy, ['#FFE066', '#FFFFFF', '#FFD23F'], 10, 480);
    else sparkleBurst(m.cx, m.by - m.kh * 0.7, ['#FFE066', '#FFFFFF', '#FFD23F'], 10, 480);
  }
  function hitBanana(it) {
    it.alive = false;
    G.spinTimer = SPIN_DUR; G.spinDir = (G.playerX >= it.x) ? 1 : -1;
    G.speed *= 0.62; G.shake = 12; G.bananaHits++;
    Sound.banana();
    var m = heroMetrics(VIEW.w, VIEW.h);
    sparkleBurst(m.cx, m.by - m.kh * 0.35, ['#FFE066', '#FFD23F', '#FFF3AE'], 12, 620);
  }
  function hitItemBox(it) {
    it.alive = false;
    G.boxHits++;
    Sound.itemGet();
    var m = heroMetrics(VIEW.w, VIEW.h);
    sparkleBurst(it.sx || m.cx, it.sy || m.by - m.kh, RAINBOW, 16, 720);
    var r = Math.random();
    var type = r < 0.24 ? 'star' : (r < 0.54 ? 'balloon' : (r < 0.78 ? 'mushroom' : 'magnet'));
    G.roulette = { t: 0.95, dur: 0.95, type: type, shown: Math.floor(Math.random() * 4) };
    G.rouletteTickT = 0;
  }
  function grantItem(type) {
    G.item = type;
    G.itemCount = ITEMS[type].count || 1;
    Sound.itemGet();
    showToast(ITEMS[type].icon + ' ' + ITEMS[type].name + (G.itemCount > 1 ? ' ' + G.itemCount + '개' : '') + ' 획득! · ITEM 버튼으로 쓰세요', 1150);
  }
  function balloonSplash(bl) {
    var m = heroMetrics(VIEW.w, VIEW.h);
    var x = m.cx + (bl.x - G.playerX) * m.kw * 0.8;
    var y = m.by - m.kh * 0.55;
    sparkleBurst(x, y, ['#9FE0FF', '#FFFFFF', '#5FC0FF', '#D6F4FF'], 18, 760);
    Sound.splash();
  }
  function useItem() {
    if (G.state !== 'racing') return;
    if (G.roulette) return;
    if (!G.item) { Sound.deny(); el.btnItem.classList.remove('ready'); void el.btnItem.offsetWidth; el.btnItem.classList.add('ready'); return; }
    var type = G.item;
    var m = heroMetrics(VIEW.w, VIEW.h);
    if (type === 'star') {
      G.item = null; G.itemCount = 0;
      G.starTimer = 5.0; G.boostTimer = Math.max(G.boostTimer, 5.0); G.boostPow = Math.max(G.kart.boostMul, 1.5);
      G.speed = Math.max(G.speed, MAX_SPEED * G.kart.topMul * 1.2);
      G.shake = Math.max(G.shake, 8);
      Sound.starStart();
      sparkleBurst(m.cx, m.by - m.kh * 0.4, RAINBOW, 28, 900);
      showToast('⭐ 무적 스타! 5초 동안 최고 속도 질주!', 1200);
    } else if (type === 'balloon') {
      G.balloons.push({ trav: G.traveled + 520, x: clamp(G.playerX, -0.82, 0.82), t: 0 });
      Sound.balloon();
      G.itemCount--; if (G.itemCount <= 0) { G.item = null; G.itemCount = 0; }
    } else if (type === 'mushroom') {
      G.item = null; G.itemCount = 0;
      G.boostTimer = Math.max(G.boostTimer, 2.5); G.boostPow = Math.max(G.boostPow, Math.max(G.kart.boostMul, 1.57));
      G.bigTimer = 2.5;
      G.speed = Math.max(G.speed, MAX_SPEED * G.kart.topMul * 1.25);
      G.shake = Math.max(G.shake, 10);
      Sound.boost(); Sound.itemGet();
      sparkleBurst(m.cx, m.by - m.kh * 0.4, ['#FF7043', '#FFE066', '#FFFFFF'], 20, 860);
      showToast('🍄 대왕 버섯! 엄청난 터보!', 1100);
    } else if (type === 'magnet') {
      G.item = null; G.itemCount = 0;
      G.magnetTimer = 6.0; Sound.magnetOn();
      showToast('🧲 코인 자석! 코인이 따라와요!', 1100);
    }
  }
  var DRIFT_T1 = 0.75, DRIFT_T2 = 1.55;
  function wrapDelta(d, L) { d = ((d % L) + L) % L; if (d > L / 2) d -= L; return d; }

  // ------------------------------------------------------------------
  // AI update
  // ------------------------------------------------------------------
  function updateAI(ai, dt) {
    var tk = G.track, L = tk.L;
    var z = (((L - START_BACK + ai.traveled) % L) + L) % L;
    var seg = tk.segs[Math.floor(z / SEG_LEN) % tk.N];
    var curve = seg.curve;
    var diff = ai.traveled - G.traveled;
    var target = MAX_SPEED * ai.base;
    if (diff > 0) target *= 1 - clamp(diff / (L * 0.24), 0, 1) * 0.115;
    else target *= 1 + clamp(-diff / (L * 0.24), 0, 1) * 0.08;
    target = Math.min(target, MAX_SPEED * 1.005);
    target *= 1 - Math.min(Math.abs(curve) * 0.016, 0.085);
    target *= 1 + Math.sin(ai.laneT * 0.9 + ai.phase) * 0.02;
    if (ai.spinTimer > 0) { ai.spinTimer -= dt; target *= 0.3; }
    var rate = MAX_SPEED * 0.85;
    if (ai.speed < target) ai.speed = Math.min(target, ai.speed + rate * dt);
    else ai.speed = Math.max(target, ai.speed - rate * dt);
    ai.traveled += ai.speed * dt;
    ai.laneT += dt;
    var tx = ai.laneBase + Math.sin(ai.laneT * ai.laneFreq + ai.lanePhase) * 0.26 - curve * 0.045;
    if (ai.spinTimer > 0) tx = ai.x + Math.sin(ai.spinTimer * 14) * 0.1;
    var dz = ai.traveled - G.traveled;
    if (ai.spinTimer <= 0 && Math.abs(dz) < 440 && Math.abs(G.playerX - tx) < 0.44) tx = G.playerX + (tx >= G.playerX ? 1 : -1) * 0.48;
    tx = clamp(tx, -0.82, 0.82);
    ai.x += (tx - ai.x) * Math.min(1, dt * 2.1);
    if (ai.bumpCd > 0) ai.bumpCd -= dt;
  }

  // ------------------------------------------------------------------
  // main update (fixed step)
  // ------------------------------------------------------------------
  var engineTick = 0;
  function update(dt) {
    if (G.frozen) return;
    G.tAnim += dt; G.frameNo++;
    G.shake = Math.max(0, G.shake - dt * 28);
    if (G.padCd > 0) G.padCd -= dt;
    if (G.comboBump > 0) G.comboBump -= dt;

    if (G.state === 'title') {
      updateParticles(dt);
      return;
    }
    if (G.state === 'countdown') {
      G.countdownT += dt;
      var step = Math.floor(G.countdownT / 0.9);
      if (step !== G.cdStep) {
        G.cdStep = step;
        if (step === 0) { popCount('3', '', 0.86); Sound.beep(); }
        else if (step === 1) { popCount('2', '', 0.86); Sound.beep(); }
        else if (step === 2) { popCount('1', '', 0.86); Sound.beep(); }
        else {
          popCount('출발!', 'go', 0.8); Sound.go();
          G.state = 'racing'; G.raceTime = 0; G.speed = MAX_SPEED * 0.22 * G.kart.topMul;
        }
      }
      updateParticles(dt);
      return;
    }
    if (G.state === 'racing') {
      G.raceTime += dt;
      if (G.boostTimer > 0) { G.boostTimer -= dt; if (G.boostTimer <= 0 && G.starTimer <= 0) { G.boostTimer = 0; G.boostPow = G.kart.boostMul; } }
      if (G.spinTimer > 0) G.spinTimer -= dt;
      if (G.starTimer > 0) {
        G.starTimer -= dt;
        G.starNoteT -= dt;
        if (G.starNoteT <= 0 && G.starTimer > 0) { G.starNoteT = 0.26; Sound.starNote((Math.floor(G.tAnim * 4)) % 4); }
        if (G.starTimer <= 0) { G.starTimer = 0; G.boostTimer = Math.min(G.boostTimer, 0.35); G.boostPow = G.kart.boostMul; }
      }
      if (G.magnetTimer > 0) G.magnetTimer -= dt;
      if (G.bigTimer > 0) G.bigTimer -= dt;
      if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0; }
      if (G.roulette) {
        G.roulette.t -= dt; G.rouletteTickT -= dt;
        if (G.rouletteTickT <= 0) { G.rouletteTickT = 0.075; G.roulette.shown = (G.roulette.shown + 1) % 4; Sound.roulette(); }
        if (G.roulette.t <= 0) { var tp = G.roulette.type; G.roulette = null; grantItem(tp); }
      }

      var steer = 0;
      if (input.left) steer -= 1;
      if (input.right) steer += 1;
      if (Math.abs(steer) < 0.05 && Tilt.status() === 'on') steer = Tilt.value();
      G.steerVis += (steer - G.steerVis) * Math.min(1, dt * 12);

      var tk = G.track, L = tk.L, N = tk.N, kart = G.kart;
      var kartZ = (((L - START_BACK + G.traveled) % L) + L) % L;
      var pIdx = Math.floor(kartZ / SEG_LEN) % N;
      var pSeg = tk.segs[pIdx];
      var speedPct = G.speed / MAX_SPEED;
      var spinning = G.spinTimer > 0;
      var starOn = G.starTimer > 0;
      var grip = pSeg.icePatch ? ICE_GRIP : (tk.theme.grip || 1);

      // ---- drift mechanic
      var canDrift = input.drift && !spinning && !G.air && speedPct > 0.45;
      if (canDrift && !G.drifting && Math.abs(steer) > 0.15) {
        G.drifting = true; G.driftDir = steer > 0 ? 1 : -1; G.driftCharge = 0; G.driftSpark = 0;
      }
      if (G.drifting) {
        if (!canDrift || (steer * G.driftDir) < -0.2) {
          var ch = G.driftCharge;
          G.drifting = false; G.driftDir = 0; G.driftCharge = 0; G.driftSpark = 0;
          if (ch >= DRIFT_T1) {
            var tier = ch >= DRIFT_T2 ? 2 : 1;
            G.boostTimer = Math.max(G.boostTimer, tier === 2 ? 1.55 : 0.85);
            G.boostPow = Math.max(G.boostPow, kart.boostMul * (tier === 2 ? 1.06 : 0.97));
            G.speed = Math.max(G.speed, MAX_SPEED * kart.topMul * (tier === 2 ? 1.16 : 1.07));
            G.combo++; G.comboTimer = 5.0; G.comboBump = 1; G.driftBoosts++;
            G.shake = Math.max(G.shake, tier === 2 ? 7 : 4);
            Sound.miniTurbo(tier);
            var mD = heroMetrics(VIEW.w, VIEW.h);
            sparkleBurst(mD.cx, mD.by - mD.kh * 0.1, tier === 2 ? ['#FFB02E', '#FFE066', '#FF6A1A', '#FFFFFF'] : ['#5FC0FF', '#BFEAFF', '#FFFFFF'], tier === 2 ? 20 : 12, 820);
          }
        } else {
          var dirSteer = steer * G.driftDir;
          if (speedPct > 0.5 && dirSteer > 0.1) G.driftCharge = Math.min(2.4, G.driftCharge + dt * kart.chargeRate * (0.7 + 0.5 * speedPct));
          var stage = G.driftCharge >= DRIFT_T2 ? 2 : (G.driftCharge >= DRIFT_T1 ? 1 : 0);
          if (stage > G.driftSpark) { G.driftSpark = stage; Sound.driftSpark(stage); }
        }
      }
      G.driftVis += ((G.drifting ? 1 : 0) - G.driftVis) * Math.min(1, dt * 10);
      G.driftTier = G.drifting ? (G.driftCharge >= DRIFT_T2 ? 2 : (G.driftCharge >= DRIFT_T1 ? 1 : 0)) : 0;

      // ---- lateral movement
      var steerMul = kart.steerMul * (G.drifting ? 1.04 : 1);
      var targetV = steer * 2.1 * speedPct * steerMul - 2.1 * speedPct * speedPct * pSeg.curve * CENTRIFUGAL;
      if (G.air) targetV *= 0.25;
      if (spinning) targetV *= 0.3;
      var resp = 14 * grip * (G.drifting ? kart.driftGrip : 1) * (G.air ? 0.5 : 1);
      G.vX += (targetV - G.vX) * Math.min(1, dt * resp);
      G.playerX += G.vX * dt;
      G.playerX = clamp(G.playerX, -1.9, 1.9);

      var offroad = Math.abs(G.playerX) > 1.02;
      var top = MAX_SPEED * kart.topMul * (G.boostTimer > 0 ? G.boostPow : 1) * (spinning ? 0.5 : 1) * (offroad && !starOn ? OFFROAD_FACTOR : 1);
      if (G.speed < top) G.speed = Math.min(top, G.speed + (G.boostTimer > 0 ? ACCEL * 2.0 : ACCEL) * dt);
      else G.speed = Math.max(top, G.speed - DECEL_RATE * dt);

      // ---- jump ramp launch
      if (G.rampCd > 0) G.rampCd -= dt;
      if (pSeg.rampStart && G.rampCd <= 0 && !G.air && G.speed > MAX_SPEED * 0.35 && !spinning) {
        G.air = 1; G.airY = 0; G.jumpV = 520 + 220 * clamp(speedPct, 0, 1.2); G.rampCd = 0.9; G.rampJumps++;
        Sound.jump();
        var mm = heroMetrics(VIEW.w, VIEW.h);
        sparkleBurst(mm.cx, mm.by - mm.kh * 0.2, RAINBOW, 16, 700);
      }
      if (G.air) {
        G.airY += G.jumpV * dt; G.jumpV -= JUMP_GRAV * dt;
        if (G.airY <= 0 && G.jumpV < 0) {
          G.air = 0; G.airY = 0; G.jumpV = 0; G.landSquash = 1;
          G.boostTimer = Math.max(G.boostTimer, 0.7); G.boostPow = Math.max(G.boostPow, kart.boostMul);
          G.shake = Math.max(G.shake, 5);
          Sound.land();
          var ml = heroMetrics(VIEW.w, VIEW.h);
          for (var dq = 0; dq < 10; dq++) emit({ kind: 'smoke', x: ml.cx + (Math.random() - 0.5) * ml.kw, y: ml.by, vx: (Math.random() - 0.5) * 260, vy: -30 - Math.random() * 90, g: 60, drag: 0.94, life: 0.4 + Math.random() * 0.3, max: 0.7, size: 9 + Math.random() * 10, col: '#FFFFFF' });
        }
      }
      if (G.landSquash > 0) G.landSquash = Math.max(0, G.landSquash - dt * 4.2);

      if (offroad) G.shake = Math.max(G.shake, 2.6);
      else if (Math.abs(G.playerX) > 0.92) G.shake = Math.max(G.shake, 1.1);

      var prevTraveled = G.traveled;
      G.traveled += G.speed * dt;
      G.bgX -= pSeg.curve * speedPct * dt * 140;

      // ---- checkpoints & laps (s = distance since the start line = traveled + START_BACK)
      var sPrev = prevTraveled + START_BACK, sNow = G.traveled + START_BACK;
      var fNow = (sNow % L) / L;
      if (sNow % L < sPrev % L) {
        if (G.cpCount >= 2) {
          G.lapsDone++;
          G.cpCount = 0;
          for (var ri = 0; ri < tk.allItems.length; ri++) tk.allItems[ri].alive = true;
          Sound.lap();
          if (G.lapsDone >= 3) { finishRace(); return; }
          popCount(G.lapsDone === 2 ? '마지막 바퀴!' : (G.lapsDone + 1) + '바퀴째!', 'msg', 0.92);
        } else {
          G.cpCount = 0;
        }
      } else {
        if (G.cpCount === 0 && fNow >= 0.33) G.cpCount = 1;
        if (G.cpCount === 1 && fNow >= 0.66) G.cpCount = 2;
      }

      // ---- magnet pulls coins from across the road
      if (G.magnetTimer > 0) {
        magnetCoinCd -= dt;
        for (var mi = 0; mi < tk.allItems.length; mi++) {
          var cit = tk.allItems[mi];
          if (cit.type !== 'coin' || !cit.alive) continue;
          var cdz = wrapDelta(cit.z - kartZ, L);
          if (cdz > -220 && cdz < 1600 && magnetCoinCd <= 0) { collectCoin(cit, true); magnetCoinCd = 0.03; }
        }
      }

      // ---- items & boost pads near the kart
      for (var d = -1; d <= 1; d++) {
        var seg = tk.segs[(pIdx + d + N) % N];
        if (seg.boost && G.padCd <= 0 && Math.abs(G.playerX) < 0.78 && !G.air) padBoost();
        for (var ii = 0; ii < seg.items.length; ii++) {
          var it = seg.items[ii];
          if (!it.alive) continue;
          var dz = wrapDelta(it.z - kartZ, L);
          if (dz < -170 || dz > 170) continue;
          if (it.type === 'coin') { if (Math.abs(it.x - G.playerX) < 0.27) collectCoin(it, false); }
          else if (it.type === 'box') { if (Math.abs(it.x - G.playerX) < 0.22 && G.roulette == null) hitItemBox(it); }
          else if (it.type === 'banana') { if (Math.abs(it.x - G.playerX) < 0.25 && !G.air && !starOn && G.spinTimer <= 0) hitBanana(it); }
        }
      }

      // ---- water balloons flying forward
      for (var bi = G.balloons.length - 1; bi >= 0; bi--) {
        var bl = G.balloons[bi];
        bl.t += dt;
        bl.trav += (Math.max(G.speed * 1.4, MAX_SPEED * 1.1) + 1800) * dt;
        var hit = false;
        for (var ai2 = 0; ai2 < G.ais.length; ai2++) {
          var rv2 = G.ais[ai2];
          if (rv2.spinTimer > 0) continue;
          if (Math.abs(rv2.traveled - bl.trav) < 320 && Math.abs(rv2.x - bl.x) < 0.36) {
            hit = true;
            rv2.spinTimer = 1.6; rv2.speed *= 0.45; rv2.x = clamp(rv2.x + (rv2.x >= bl.x ? 0.12 : -0.12), -0.85, 0.85);
            G.balloonHits++; Sound.spinOut();
            balloonSplash(bl);
            break;
          }
        }
        if (hit || bl.t > 2.2) { if (!hit) balloonSplash(bl); G.balloons.splice(bi, 1); }
      }

      // ---- AIs & bumps
      for (var a = 0; a < G.ais.length; a++) {
        var ai = G.ais[a];
        updateAI(ai, dt);
        var adz = ai.traveled - G.traveled;
        if (Math.abs(adz) < 260 && Math.abs(ai.x - G.playerX) < 0.32) {
          if (starOn) {
            if (ai.spinTimer <= 0) {
              ai.spinTimer = 1.5; ai.speed *= 0.5; ai.x = clamp(ai.x + (ai.x >= G.playerX ? 0.22 : -0.22), -0.9, 0.9);
              G.starHits++; Sound.bump();
              var mS = heroMetrics(VIEW.w, VIEW.h);
              sparkleBurst(mS.cx + (ai.x - G.playerX) * mS.kw, mS.by - mS.kh * 0.9, RAINBOW, 14, 700);
            }
          } else if (ai.bumpCd <= 0 && G.spinTimer <= 0 && !G.air) {
            var dir = G.playerX >= ai.x ? 1 : -1;
            G.playerX = clamp(G.playerX + dir * 0.06, -1.9, 1.9);
            ai.x = clamp(ai.x - dir * 0.06, -0.9, 0.9);
            ai.bumpCd = 0.6;
            G.speed *= 0.965; G.shake = Math.max(G.shake, 6); G.bumpHits++;
            Sound.bump();
          }
        }
      }

      // ---- particles & fx
      var m = heroMetrics(VIEW.w, VIEW.h);
      if (G.boostTimer > 0) {
        for (var fi = 0; fi < 2; fi++) {
          var fx = m.cx + (fi === 0 ? -0.1 : 0.1) * m.kw, fy = m.by - 0.05 * m.kh;
          emit({ kind: 'spark', x: fx + (Math.random() - 0.5) * 14, y: fy, vx: (Math.random() - 0.5) * 130, vy: 220 + Math.random() * 260, g: 0, drag: 0.96, life: 0.3 + Math.random() * 0.3, max: 0.6, size: 3 + Math.random() * 5, col: starOn ? RAINBOW[(Math.floor(Math.random() * 6))] : (fi ? '#FFC24A' : '#9FE0FF') });
        }
      }
      if (G.drifting && speedPct > 0.5) {
        var dcol = G.driftCharge >= DRIFT_T2 ? ['#FFB02E', '#FFE066', '#FF6A1A'] : (G.driftCharge >= DRIFT_T1 ? ['#5FC0FF', '#BFEAFF', '#FFFFFF'] : ['#D8E6F5', '#FFFFFF']);
        for (var sp2 = 0; sp2 < 2; sp2++) {
          var wx2 = m.cx - G.driftDir * m.kw * (0.26 + Math.random() * 0.1);
          emit({ kind: Math.random() < 0.5 ? 'star' : 'spark', x: wx2 + (Math.random() - 0.5) * 16, y: m.by - 6 - Math.random() * 8, vx: -G.driftDir * (120 + Math.random() * 220) + (Math.random() - 0.5) * 80, vy: -120 - Math.random() * 200, g: 460, drag: 0.99, life: 0.24 + Math.random() * 0.2, max: 0.44, size: 3 + Math.random() * 5, col: dcol[(Math.floor(Math.random() * dcol.length))], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16 });
        }
      }
      if (offroad && G.speed > MAX_SPEED * 0.15 && Math.random() < 0.55) {
        emit({ kind: 'smoke', x: m.cx + (Math.random() - 0.5) * m.kw * 0.8, y: m.by - 4, vx: (Math.random() - 0.5) * 120, vy: 60 + Math.random() * 140, g: -80, drag: 0.97, life: 0.5 + Math.random() * 0.3, max: 0.8, size: 10 + Math.random() * 12, col: '#E9D9A8' });
      }
      if (!offroad && Math.abs(G.playerX) > 0.93 && speedPct > 0.5 && Math.random() < 0.3) {
        emit({ kind: 'spark', x: m.cx + (G.playerX > 0 ? 1 : -1) * m.kw * 0.36, y: m.by - 8, vx: -G.playerX * 140 + (Math.random() - 0.5) * 90, vy: -80 - Math.random() * 120, g: 420, drag: 0.99, life: 0.25 + Math.random() * 0.2, max: 0.45, size: 3 + Math.random() * 3, col: '#FFE066' });
      }
      if (tk.theme.kind === 'lava' && Math.random() < 0.55) {
        var ex2 = Math.random() * VIEW.w;
        emit({ kind: 'spark', x: ex2, y: VIEW.h + 6, vx: (Math.random() - 0.5) * 60 + pSeg.curve * 14, vy: -110 - Math.random() * 170, g: -30, drag: 0.995, life: 1.1 + Math.random() * 0.9, max: 2.0, size: 2 + Math.random() * 3.5, col: Math.random() < 0.5 ? '#FF8A2A' : '#FFE066' });
      }
      if (tk.theme.kind === 'ice' && G.speed > MAX_SPEED * 0.6 && Math.random() < 0.35) {
        emit({ kind: 'spark', x: Math.random() * VIEW.w, y: VIEW.horizonY + Math.random() * (VIEW.h - VIEW.horizonY) * 0.6, vx: (Math.random() - 0.5) * 140, vy: -20 - Math.random() * 60, g: 0, drag: 0.99, life: 0.5 + Math.random() * 0.4, max: 0.9, size: 2 + Math.random() * 2.5, col: '#FFFFFF' });
      }

      // ---- camera depth (FOV kick while boosting)
      var targetDepth = G.boostTimer > 0 ? BOOST_DEPTH : BASE_DEPTH;
      G.camDepth += (targetDepth - G.camDepth) * Math.min(1, dt * 6);

      // ---- engine hum
      engineTick++;
      if (engineTick % 5 === 0) Sound.engineSet(clamp(speedPct, 0, 1.4), G.boostTimer > 0);

      updateParticles(dt);
      return;
    }
    if (G.state === 'finishing') {
      G.finishT += dt;
      G.speed *= Math.max(0, 1 - dt * 1.1);
      G.traveled += G.speed * dt;
      if (G.spinTimer > 0) G.spinTimer -= dt;
      if (G.boostTimer > 0) G.boostTimer -= dt;
      if (G.starTimer > 0) G.starTimer -= dt;
      if (G.magnetTimer > 0) G.magnetTimer -= dt;
      if (G.bigTimer > 0) G.bigTimer -= dt;
      G.drifting = false; G.driftCharge = 0; G.driftVis += (0 - G.driftVis) * Math.min(1, dt * 8);
      G.steerVis += (0 - G.steerVis) * Math.min(1, dt * 6);
      G.camDepth += (BASE_DEPTH - G.camDepth) * Math.min(1, dt * 5);
      for (var b = 0; b < G.ais.length; b++) { var ab = G.ais[b]; if (ab.spinTimer > 0) ab.spinTimer -= dt; ab.traveled += ab.speed * dt * Math.max(0, 1 - G.finishT * 0.7); }
      updateParticles(dt);
      if (G.finishT >= 1.25) showResults();
      return;
    }
    // results
    updateConfetti(dt);
    updateParticles(dt);
  }

  // ------------------------------------------------------------------
  // rendering helpers
  // ------------------------------------------------------------------
  function project(p, camX, camY, camZ, camDepth, w, horizonY, unitX, unitY) {
    var cz = p.world.z - camZ;
    p.camera.x = p.world.x - camX;
    p.camera.y = p.world.y - camY;
    p.camera.z = cz;
    var scale = camDepth / cz;
    p.screen.scale = scale;
    p.screen.x = Math.round(w / 2 + scale * p.camera.x * unitX);
    p.screen.y = Math.round(horizonY - scale * p.camera.y * unitY);
    p.screen.w = Math.round(scale * ROAD_W * unitX);
  }
  function quad(g, ax, ay, bx, by, cx, cy, dx, dy, color) {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.lineTo(dx, dy); g.closePath(); g.fill();
  }
  function bil(u, v, x1, y1, w1, x2, y2, w2) {
    var lx = lerp(x1 - w1, x2 - w2, v), rx = lerp(x1 + w1, x2 + w2, v), yy = lerp(y1, y2, v);
    return [lerp(lx, rx, u), yy];
  }

  // ---- sky & backdrop ----
  var CLOUDS = [
    { x: 0.06, y: 0.18, s: 0.95, sp: 1.0 }, { x: 0.30, y: 0.34, s: 0.70, sp: 1.3 }, { x: 0.52, y: 0.12, s: 1.15, sp: 0.8 },
    { x: 0.72, y: 0.30, s: 0.80, sp: 1.1 }, { x: 0.90, y: 0.20, s: 1.0, sp: 0.9 }, { x: 0.42, y: 0.46, s: 0.55, sp: 1.5 }
  ];
  var STARS = (function () {
    var r = mulberry32(777), arr = [];
    for (var i = 0; i < 80; i++) arr.push({ x: r(), y: r(), s: 0.5 + r() * 1.6, ph: r() * 6.28 });
    return arr;
  })();

  function cloudShape(g, x, y, s, col, shade) {
    g.fillStyle = shade;
    g.beginPath();
    g.arc(x, y, 22 * s, 0, 6.3); g.arc(x + 26 * s, y - 10 * s, 28 * s, 0, 6.3); g.arc(x + 60 * s, y, 22 * s, 0, 6.3); g.arc(x + 30 * s, y + 10 * s, 24 * s, 0, 6.3);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.arc(x + 2 * s, y - 3 * s, 19 * s, 0, 6.3); g.arc(x + 26 * s, y - 13 * s, 25 * s, 0, 6.3); g.arc(x + 58 * s, y - 3 * s, 19 * s, 0, 6.3); g.arc(x + 30 * s, y + 4 * s, 21 * s, 0, 6.3);
    g.fill();
  }
  function drawClouds(g, w, hy, t, bg, th) {
    for (var i = 0; i < CLOUDS.length; i++) {
      var c = CLOUDS[i];
      var u = (((c.x + t * 0.005 * c.sp - bg * 0.00012 * c.sp) % 1) + 1) % 1;
      var px = u * (w + 320) - 160;
      var py = hy * c.y;
      cloudShape(g, px, py, (w / 1280) * 1.3 * c.s, th.cloud, th.cloudShade);
    }
  }
  function hillLayer(g, w, hy, color, baseH, amp, freq, offset) {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, hy + 2);
    for (var x = 0; x <= w + 8; x += 8) {
      var u = (x + offset) * freq * 3;
      var y = hy - baseH - amp * (0.58 + 0.32 * Math.sin(u) + 0.13 * Math.sin(u * 2.3 + 1.3));
      g.lineTo(x, y);
    }
    g.lineTo(w, hy + 2); g.closePath(); g.fill();
  }
  function drawRainbowArcs(g, w, hy, t, bg) {
    var cols = RAINBOW;
    var cx = w * 0.24 - (bg * 0.02 % (w * 0.1));
    var cy = hy + 4, R = w * 0.2;
    g.save(); g.globalAlpha = 0.78;
    for (var i = 0; i < cols.length; i++) {
      g.strokeStyle = cols[i]; g.lineWidth = w * 0.011;
      g.beginPath(); g.arc(cx, cy, R - i * w * 0.011, Math.PI, 0); g.stroke();
    }
    g.restore();
    var cx2 = w * 0.82 - (bg * 0.015 % (w * 0.08));
    g.save(); g.globalAlpha = 0.5;
    for (var k = 0; k < cols.length; k++) {
      g.strokeStyle = cols[k]; g.lineWidth = w * 0.008;
      g.beginPath(); g.arc(cx2, cy, R * 0.72 - k * w * 0.008, Math.PI, 0); g.stroke();
    }
    g.restore();
  }
  function ridge(g, w, hy, col, baseY, amp, seed, freq) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, hy + 2); g.lineTo(0, baseY);
    for (var x = 0; x <= w + 10; x += 10) {
      var y = baseY - amp * (0.5 + 0.5 * Math.abs(Math.sin((x + seed) * freq) * Math.cos((x + seed) * freq * 0.61)));
      g.lineTo(x, y);
    }
    g.lineTo(w, baseY); g.lineTo(w, hy + 2); g.closePath(); g.fill();
  }

  function drawSky(g, w, h, sc, th) {
    var hy = sc.horizonY, t = sc.t, bg = sc.bgX;
    var grad = g.createLinearGradient(0, 0, 0, hy);
    grad.addColorStop(0, th.skyTop); grad.addColorStop(0.62, th.skyMid); grad.addColorStop(1, th.skyLow);
    g.fillStyle = grad; g.fillRect(0, 0, w, hy + 2);
    var sx, sy, sg;

    if (th.kind === 'park') {
      sx = w * 0.80 - ((bg * 0.03) % (w * 0.06)); sy = hy * 0.28;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.17);
      sg.addColorStop(0, 'rgba(255,250,210,.98)'); sg.addColorStop(0.24, 'rgba(255,244,170,.6)'); sg.addColorStop(1, 'rgba(255,240,150,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.17, 0, 6.3); g.fill();
      g.fillStyle = '#FFF8CF'; g.beginPath(); g.arc(sx, sy, w * 0.034, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      hillLayer(g, w, hy, th.hillFar, h * 0.05, h * 0.07, 0.0026, bg * 0.18 + 200);
      hillLayer(g, w, hy, th.hillMid, h * 0.018, h * 0.045, 0.0040, bg * 0.3 + 900);
    } else if (th.kind === 'coast') {
      sx = w * 0.20 - ((bg * 0.02) % (w * 0.05)); sy = hy * 0.32;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.15);
      sg.addColorStop(0, 'rgba(255,252,220,.98)'); sg.addColorStop(0.25, 'rgba(255,244,170,.58)'); sg.addColorStop(1, 'rgba(255,240,150,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.15, 0, 6.3); g.fill();
      g.fillStyle = '#FFF8CF'; g.beginPath(); g.arc(sx, sy, w * 0.036, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      var seaH = Math.max(26, h * 0.085), seaTop = hy - seaH;
      var seaG = g.createLinearGradient(0, seaTop, 0, hy + 2);
      seaG.addColorStop(0, '#8AE9FB'); seaG.addColorStop(0.3, '#27C0E8'); seaG.addColorStop(1, '#0B8EC0');
      g.fillStyle = seaG; g.fillRect(0, seaTop, w, seaH + 2);
      var island = function (ix, iw, ih, col) {
        g.fillStyle = col; g.beginPath(); g.moveTo(ix - iw, seaTop + 1);
        g.quadraticCurveTo(ix - iw * 0.5, seaTop - ih, ix, seaTop - ih * 0.72);
        g.quadraticCurveTo(ix + iw * 0.45, seaTop - ih * 1.05, ix + iw, seaTop + 1);
        g.closePath(); g.fill();
      };
      island(w * 0.18 - ((bg * 0.04) % (w * 0.1) + w * 0.1) % (w * 0.1), w * 0.09, h * 0.04, th.islandFar);
      island(w * 0.62 - ((bg * 0.05) % (w * 0.1) + w * 0.1) % (w * 0.1), w * 0.13, h * 0.055, th.islandMid);
      island(w * 0.88 - ((bg * 0.035) % (w * 0.08) + w * 0.08) % (w * 0.08), w * 0.07, h * 0.032, th.islandFar);
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineCap = 'round'; g.lineWidth = Math.max(1, w * 0.0014);
      for (var i = 0; i < 30; i++) {
        var px = (((i * 173.3 + t * 16 + bg * 0.25) % (w + 60)) + (w + 60)) % (w + 60) - 30;
        var py = seaTop + 4 + ((i * 37) % (seaH - 6));
        var len = w * 0.010 * (0.7 + 0.7 * Math.sin(t * 3 + i * 1.7));
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.abs(len) + 3, py); g.stroke();
      }
    } else if (th.kind === 'rainbow') {
      for (var s = 0; s < STARS.length; s++) {
        var st = STARS[s];
        var al = 0.35 + 0.6 * Math.abs(Math.sin(t * 1.7 + st.ph));
        g.fillStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')';
        g.beginPath(); g.arc(st.x * w, st.y * hy * 0.92, st.s * (w / 1280) + 0.8, 0, 6.3); g.fill();
      }
      drawRainbowArcs(g, w, hy, t, bg);
      drawClouds(g, w, hy, t, bg, th);
      g.fillStyle = th.cloudBank;
      for (var i2 = 0; i2 < 14; i2++) {
        var px2 = ((((i2 * w * 0.085 - bg * 0.10) % (w + 200)) + (w + 200)) % (w + 200)) - 100;
        g.beginPath(); g.arc(px2, hy + 2, w * 0.05, Math.PI, 0); g.fill();
      }
    } else if (th.kind === 'ice') {
      for (var s2 = 0; s2 < 46; s2++) {
        var st2 = STARS[s2 * 2 % STARS.length];
        var al2 = 0.3 + 0.65 * Math.abs(Math.sin(t * 1.4 + st2.ph));
        g.fillStyle = 'rgba(230,246,255,' + al2.toFixed(3) + ')';
        g.beginPath(); g.arc(st2.x * w, st2.y * hy * 0.78, st2.s * (w / 1280) + 0.7, 0, 6.3); g.fill();
      }
      // aurora ribbons
      for (var b = 0; b < 3; b++) {
        var ag = g.createLinearGradient(0, hy * 0.06, 0, hy * 0.72);
        ag.addColorStop(0, b === 1 ? 'rgba(180,140,255,0)' : 'rgba(110,255,190,0)');
        ag.addColorStop(0.45, b === 1 ? 'rgba(190,150,255,.42)' : 'rgba(110,255,196,.46)');
        ag.addColorStop(1, 'rgba(110,255,190,0)');
        g.fillStyle = ag; g.beginPath();
        var baseY = hy * (0.16 + b * 0.11), amp = hy * (0.09 + b * 0.035);
        g.moveTo(0, baseY);
        for (var ax = 0; ax <= w; ax += 16) {
          g.lineTo(ax, baseY + Math.sin(ax * 0.0042 + t * (0.5 + b * 0.17) + b * 1.7) * amp + Math.sin(ax * 0.011 - t * 0.6) * amp * 0.35);
        }
        g.lineTo(w, baseY + hy * 0.3);
        for (var bx = w; bx >= 0; bx -= 16) {
          g.lineTo(bx, baseY + hy * 0.24 + Math.sin(bx * 0.0042 + t * (0.5 + b * 0.17) + b * 1.7) * amp * 1.1);
        }
        g.closePath(); g.fill();
      }
      drawClouds(g, w, hy, t, bg, th);
      ridge(g, w, hy, th.mountainFar, hy - h * 0.02, h * 0.16, bg * 0.2 + 60, 0.0052);
      ridge(g, w, hy, th.mountainMid, hy + 1, h * 0.09, bg * 0.32 + 500, 0.0075);
    } else if (th.kind === 'lava') {
      var glow = g.createLinearGradient(0, hy * 0.5, 0, hy + 2);
      glow.addColorStop(0, 'rgba(255,90,20,0)'); glow.addColorStop(1, 'rgba(255,120,30,.65)');
      g.fillStyle = glow; g.fillRect(0, hy * 0.5, w, hy * 0.5 + 2);
      sx = w * 0.68 - ((bg * 0.02) % (w * 0.05)); sy = hy * 0.36;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.15);
      sg.addColorStop(0, 'rgba(255,220,150,.95)'); sg.addColorStop(0.3, 'rgba(255,120,50,.6)'); sg.addColorStop(1, 'rgba(255,80,20,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.15, 0, 6.3); g.fill();
      g.fillStyle = '#FFD08A'; g.beginPath(); g.arc(sx, sy, w * 0.036, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // distant volcanoes with glow
      function miniVolcano(vx, vw, vh) {
        g.fillStyle = '#2A161E'; g.beginPath(); g.moveTo(vx - vw, hy + 2); g.lineTo(vx - vw * 0.16, hy - vh); g.lineTo(vx + vw * 0.16, hy - vh); g.lineTo(vx + vw, hy + 2); g.closePath(); g.fill();
        var vg = g.createRadialGradient(vx, hy - vh, 3, vx, hy - vh, vw * 0.5);
        vg.addColorStop(0, 'rgba(255,230,130,.95)'); vg.addColorStop(0.4, 'rgba(255,110,30,.7)'); vg.addColorStop(1, 'rgba(255,80,0,0)');
        g.fillStyle = vg; g.beginPath(); g.arc(vx, hy - vh, vw * 0.5, 0, 6.3); g.fill();
      }
      miniVolcano(w * 0.2 + ((bg * 0.02) % 40), w * 0.11, h * 0.12);
      miniVolcano(w * 0.52 - ((bg * 0.03) % 30), w * 0.09, h * 0.09);
      miniVolcano(w * 0.88 + ((bg * 0.025) % 30), w * 0.13, h * 0.14);
    } else if (th.kind === 'sky') {
      sx = w * 0.5 - ((bg * 0.015) % (w * 0.05)); sy = hy * 0.6;
      sg = g.createRadialGradient(sx, sy, 6, sx, sy, w * 0.34);
      sg.addColorStop(0, 'rgba(255,250,215,1)'); sg.addColorStop(0.22, 'rgba(255,226,150,.72)'); sg.addColorStop(1, 'rgba(255,190,100,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.34, 0, 6.3); g.fill();
      g.fillStyle = '#FFF6D2'; g.beginPath(); g.arc(sx, sy, w * 0.052, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // far floating castle silhouettes
      g.fillStyle = 'rgba(214,120,110,.55)';
      for (var ci = 0; ci < 5; ci++) {
        var cx5 = (((ci * w * 0.24 - bg * 0.05) % (w + 200)) + (w + 200)) % (w + 200) - 100;
        var cw = w * (0.035 + (ci % 2) * 0.016), chh = h * (0.09 + (ci % 3) * 0.03);
        g.fillRect(cx5 - cw / 2, hy - chh, cw, chh);
        g.beginPath(); g.moveTo(cx5 - cw * 0.7, hy - chh); g.lineTo(cx5, hy - chh - cw * 1.3); g.lineTo(cx5 + cw * 0.7, hy - chh); g.closePath(); g.fill();
      }
      g.fillStyle = th.cloudShade;
      for (var i3 = 0; i3 < 16; i3++) {
        var px3 = ((((i3 * w * 0.075 - bg * 0.10) % (w + 220)) + (w + 220)) % (w + 220)) - 110;
        g.beginPath(); g.arc(px3, hy + 2, w * 0.052, Math.PI, 0); g.fill();
      }
      g.fillStyle = th.cloud;
      for (var i4 = 0; i4 < 16; i4++) {
        var px4 = ((((i4 * w * 0.075 - bg * 0.10 + 26) % (w + 220)) + (w + 220)) % (w + 220)) - 110;
        g.beginPath(); g.arc(px4, hy + 4, w * 0.044, Math.PI, 0); g.fill();
      }
    } else if (th.kind === 'town') {
      sx = w * 0.78 - ((bg * 0.03) % (w * 0.06)); sy = hy * 0.26;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.16);
      sg.addColorStop(0, 'rgba(255,250,215,.98)'); sg.addColorStop(0.26, 'rgba(255,236,170,.6)'); sg.addColorStop(1, 'rgba(255,230,150,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.16, 0, 6.3); g.fill();
      g.fillStyle = '#FFF8CF'; g.beginPath(); g.arc(sx, sy, w * 0.036, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // far apartment skyline
      g.fillStyle = 'rgba(150,180,215,.6)';
      for (var ti = 0; ti < 12; ti++) {
        var tx = (((ti * w * 0.095 - bg * 0.05) % (w + 160)) + (w + 160)) % (w + 160) - 80;
        var tw = w * 0.042, thh = h * (0.11 + ((ti * 7) % 5) * 0.022);
        g.fillRect(tx, hy - thh, tw, thh);
      }
      hillLayer(g, w, hy, th.hillFar, h * 0.03, h * 0.05, 0.0030, bg * 0.2 + 120);
      hillLayer(g, w, hy, th.hillMid, h * 0.01, h * 0.03, 0.0044, bg * 0.3 + 700);
    } else if (th.kind === 'bridge') {
      sx = w * 0.22 - ((bg * 0.02) % (w * 0.05)); sy = hy * 0.3;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.15);
      sg.addColorStop(0, 'rgba(255,255,235,.98)'); sg.addColorStop(0.25, 'rgba(220,248,255,.6)'); sg.addColorStop(1, 'rgba(200,240,255,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.15, 0, 6.3); g.fill();
      g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(sx, sy, w * 0.034, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // far islands
      function farIsland(ix, iw, ih) {
        g.fillStyle = 'rgba(60,160,170,.8)'; g.beginPath(); g.moveTo(ix - iw, hy + 1);
        g.quadraticCurveTo(ix - iw * 0.5, hy - ih, ix, hy - ih * 0.7); g.quadraticCurveTo(ix + iw * 0.5, hy - ih, ix + iw, hy + 1); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,240,190,.8)'; g.fillRect(ix - iw * 0.98, hy - 1, iw * 1.96, 3);
      }
      farIsland(w * 0.14 - ((bg * 0.03) % (w * 0.08) + w * 0.08) % (w * 0.08), w * 0.10, h * 0.035);
      farIsland(w * 0.70 - ((bg * 0.035) % (w * 0.09) + w * 0.09) % (w * 0.09), w * 0.13, h * 0.045);
      // gulls in the sky
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(2, w * 0.0028); g.lineCap = 'round';
      for (var gi = 0; gi < 5; gi++) {
        var gx = ((((gi * w * 0.23 + t * 26 + bg * 0.05) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
        var gy = hy * (0.2 + (gi % 3) * 0.12) + Math.sin(t * 2 + gi) * 8;
        var gs = w * (0.009 + (gi % 2) * 0.004);
        g.beginPath(); g.moveTo(gx - gs, gy); g.quadraticCurveTo(gx - gs * 0.4, gy - gs * 0.9, gx, gy - gs * 0.1); g.quadraticCurveTo(gx + gs * 0.4, gy - gs * 0.9, gx + gs, gy); g.stroke();
      }
      // sparkling turquoise ocean
      var wg = g.createLinearGradient(0, hy, 0, h);
      wg.addColorStop(0, th.waterTop); wg.addColorStop(0.30, th.waterMid); wg.addColorStop(1, th.waterDeep);
      g.fillStyle = wg; g.fillRect(0, hy, w, h - hy);
      // wave bands
      for (var wi = 0; wi < 26; wi++) {
        var wy = hy + (h - hy) * Math.pow(wi / 26, 1.6);
        var wob = Math.sin(t * 1.8 + wi * 0.9) * 0.5 + 0.5;
        g.strokeStyle = 'rgba(255,255,255,' + (0.10 + wob * 0.22).toFixed(3) + ')';
        g.lineWidth = Math.max(1, (wi / 26) * w * 0.004);
        g.beginPath();
        for (var wx = 0; wx <= w + 20; wx += 24) {
          var yy = wy + Math.sin(wx * 0.02 + t * 2.2 + wi) * (2 + wi * 0.3);
          if (wx === 0) g.moveTo(wx, yy); else g.lineTo(wx, yy);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.65)';
      for (var si = 0; si < 34; si++) {
        var spx = (((si * 197.3 + t * 40 + bg * 0.4) % (w + 60)) + (w + 60)) % (w + 60) - 30;
        var spy = hy + 6 + ((si * 53) % Math.max(10, (h - hy) * 0.8));
        var ssp = Math.abs(Math.sin(t * 4 + si * 1.9));
        g.fillRect(spx, spy, 4 + ssp * w * 0.012, Math.max(1.5, w * 0.0018));
      }
    } else if (th.kind === 'candy') {
      // cotton-candy sky: soft pink sun + icing hills + drifting candy clouds
      sx = w * 0.74 - ((bg * 0.025) % (w * 0.05)); sy = hy * 0.3;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.2);
      sg.addColorStop(0, 'rgba(255,252,235,.98)'); sg.addColorStop(0.28, 'rgba(255,226,150,.6)'); sg.addColorStop(1, 'rgba(255,200,220,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.2, 0, 6.3); g.fill();
      g.fillStyle = '#FFFBE8'; g.beginPath(); g.arc(sx, sy, w * 0.036, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // icing hill layers
      hillLayer(g, w, hy, th.hillFar, h * 0.06, h * 0.08, 0.0022, bg * 0.2 + 120);
      hillLayer(g, w, hy, th.hillMid, h * 0.02, h * 0.05, 0.0036, bg * 0.32 + 640);
      // sprinkles on the far icing
      for (var ci2 = 0; ci2 < 26; ci2++) {
        var spx2 = (((ci2 * 137.7 - bg * 0.3) % (w + 40)) + (w + 40)) % (w + 40) - 20;
        var spy2 = hy - h * 0.035 - ((ci2 * 29) % Math.max(6, h * 0.05));
        g.fillStyle = ['#FF5FA8', '#5FD8FF', '#FFD23F', '#7CFFB2', '#FFFFFF'][ci2 % 5];
        g.save(); g.translate(spx2, spy2); g.rotate(ci2 * 1.3 + t * 0.2); g.fillRect(-w * 0.007, -w * 0.0022, w * 0.014, w * 0.0044); g.restore();
      }
    } else if (th.kind === 'autumn') {
      sx = w * 0.2 - ((bg * 0.02) % (w * 0.05)); sy = hy * 0.34;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.19);
      sg.addColorStop(0, 'rgba(255,250,220,.98)'); sg.addColorStop(0.25, 'rgba(255,220,150,.6)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.19, 0, 6.3); g.fill();
      g.fillStyle = '#FFF7D4'; g.beginPath(); g.arc(sx, sy, w * 0.036, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // layered autumn mountains (parallax)
      ridge(g, w, hy, th.mountainFar, hy - h * 0.01, h * 0.17, bg * 0.16 + 60, 0.0044);
      ridge(g, w, hy, th.mountainMid, hy + 1, h * 0.09, bg * 0.24 + 420, 0.0066);
      hillLayer(g, w, hy, th.groundA, h * 0.012, h * 0.04, 0.0052, bg * 0.4 + 900);
    } else if (th.kind === 'desert') {
      sx = w * 0.5 - ((bg * 0.018) % (w * 0.05)); sy = hy * 0.3;
      sg = g.createRadialGradient(sx, sy, 6, sx, sy, w * 0.3);
      sg.addColorStop(0, 'rgba(255,252,220,1)'); sg.addColorStop(0.2, 'rgba(255,230,150,.7)'); sg.addColorStop(1, 'rgba(255,200,110,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.3, 0, 6.3); g.fill();
      g.fillStyle = '#FFFBE0'; g.beginPath(); g.arc(sx, sy, w * 0.042, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // far dunes + mid dunes with shadowed lee side
      hillLayer(g, w, hy, th.duneFar, h * 0.05, h * 0.085, 0.0018, bg * 0.2 + 200);
      hillLayer(g, w, hy, th.duneMid, h * 0.02, h * 0.05, 0.0030, bg * 0.3 + 800);
      // tiny far pyramids on the horizon
      for (var pi = 0; pi < 3; pi++) {
        var pxx = (((pi * w * 0.36 - bg * 0.07) % (w + 300)) + (w + 300)) % (w + 300) - 150 + w * 0.12;
        var phw = w * (0.045 + pi * 0.012), phh = h * (0.07 + (pi % 2) * 0.02);
        g.fillStyle = 'rgba(214,168,100,.85)';
        g.beginPath(); g.moveTo(pxx, hy - phh); g.lineTo(pxx - phw, hy + 2); g.lineTo(pxx, hy + 2); g.closePath(); g.fill();
        g.fillStyle = 'rgba(170,124,66,.9)';
        g.beginPath(); g.moveTo(pxx, hy - phh); g.lineTo(pxx, hy + 2); g.lineTo(pxx + phw, hy + 2); g.closePath(); g.fill();
      }
    } else if (th.kind === 'neon') {
      // night sky: stars, big moon with glow, then layered neon skyline
      for (var s3 = 0; s3 < 60; s3++) {
        var st3 = STARS[s3 % STARS.length];
        var al3 = 0.25 + 0.6 * Math.abs(Math.sin(t * 1.3 + st3.ph + s3));
        g.fillStyle = 'rgba(220,232,255,' + al3.toFixed(3) + ')';
        g.beginPath(); g.arc((st3.x * 1.37 + s3 * 0.19) % 1 * w, (st3.y * 0.83) * hy, st3.s * (w / 1280) + 0.6, 0, 6.3); g.fill();
      }
      sx = w * 0.78 - ((bg * 0.015) % (w * 0.04)); sy = hy * 0.24;
      sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.17);
      sg.addColorStop(0, 'rgba(230,240,255,.98)'); sg.addColorStop(0.22, 'rgba(150,190,255,.5)'); sg.addColorStop(1, 'rgba(90,120,255,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.17, 0, 6.3); g.fill();
      g.fillStyle = '#EAF2FF'; g.beginPath(); g.arc(sx, sy, w * 0.032, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(190,205,235,.55)'; g.beginPath(); g.arc(sx - w * 0.01, sy - w * 0.005, w * 0.007, 0, 6.3); g.fill(); g.beginPath(); g.arc(sx + w * 0.012, sy + w * 0.008, w * 0.005, 0, 6.3); g.fill();
      // horizon neon glow
      var ng = g.createLinearGradient(0, hy * 0.55, 0, hy + 2);
      ng.addColorStop(0, 'rgba(255,60,200,0)'); ng.addColorStop(0.72, 'rgba(255,60,200,.22)'); ng.addColorStop(1, 'rgba(90,220,255,.5)');
      g.fillStyle = ng; g.fillRect(0, hy * 0.55, w, hy * 0.45 + 2);
      // far skyline layer
      var layer = function (col, spd, bw, bh, seed) {
        g.fillStyle = col;
        for (var ti = 0; ti < 26; ti++) {
          var tx = (((ti * bw * 1.35 - bg * spd) % (w + 240)) + (w + 240)) % (w + 240) - 120;
          var hh2 = bh * (0.55 + ((ti * 7 + seed) % 9) * 0.11);
          g.fillRect(tx, hy - hh2, bw, hh2 + 2);
        }
      };
      layer('rgba(30,36,90,.9)', 0.05, w * 0.036, h * 0.2, 1);
      layer('rgba(14,18,54,.96)', 0.09, w * 0.05, h * 0.14, 4);
      // lit windows on the near skyline layer
      for (var wi2 = 0; wi2 < 90; wi2++) {
        var wx2 = (((wi2 * 97.3 - bg * 0.09) % (w + 60)) + (w + 60)) % (w + 60) - 30;
        var wy2 = hy - h * 0.02 - ((wi2 * 31) % Math.max(8, h * 0.13));
        var flick = 0.55 + 0.45 * Math.sin(t * 2 + wi2);
        g.fillStyle = ['rgba(255,224,102,', 'rgba(95,242,255,', 'rgba(255,111,181,'][wi2 % 3] + (0.35 + flick * 0.5).toFixed(2) + ')';
        g.fillRect(wx2, wy2, Math.max(2, w * 0.0035), Math.max(2, w * 0.005));
      }
    }
  }

  // ---- road segment ----
  function drawSegment(g, w, seg, th, t) {
    var p1 = seg.p1.screen, p2 = seg.p2.screen;
    var y1 = p1.y, y2 = p2.y;
    if (y1 <= y2) return;
    var x1 = p1.x, x2 = p2.x, w1 = p1.w, w2 = p2.w;
    var alt = (Math.floor(seg.index / RUMBLE_LEN) & 1) === 0;

    // ground (the bridge course floats over water painted by the sky)
    if (th.kind !== 'bridge') {
      g.fillStyle = alt ? th.groundA : th.groundB;
      g.fillRect(0, y2, w, y1 - y2 + 1);
      if (th.kind === 'lava' && w1 > 3) {
        // glowing magma rivers on both sides
        var la = (0.68 + 0.22 * Math.sin(seg.index * 0.5 + t * 3)).toFixed(2);
        var lavaA = 'hsla(' + (18 + 8 * Math.sin(seg.index * 0.3 + t * 2)).toFixed(0) + ', 100%, 55%, ' + la + ')';
        var lavaB = 'hsla(' + (40 + 6 * Math.sin(t * 2.4)).toFixed(0) + ', 100%, 62%, ' + la + ')';
        quad(g, x1 - w1 * 3.0, y1, x1 - w1 * 1.16, y1, x2 - w2 * 1.16, y2, x2 - w2 * 3.0, y2, alt ? lavaA : lavaB);
        quad(g, x1 + w1 * 1.16, y1, x1 + w1 * 3.0, y1, x2 + w2 * 3.0, y2, x2 + w2 * 1.16, y2, alt ? lavaB : lavaA);
        // white-hot streaks
        if (alt) quad(g, x1 - w1 * 2.2, y1, x1 - w1 * 1.85, y1, x2 - w2 * 1.85, y2, x2 - w2 * 2.2, y2, 'rgba(255,240,170,.55)');
      }
      if (th.kind === 'town' && w1 > 6) {
        // sidewalk strip
        quad(g, x1 - w1 * 1.42, y1, x1 - w1 * 1.15, y1, x2 - w2 * 1.15, y2, x2 - w2 * 1.42, y2, alt ? '#E8E2D6' : '#DDD6C8');
        quad(g, x1 + w1 * 1.15, y1, x1 + w1 * 1.42, y1, x2 + w2 * 1.42, y2, x2 + w2 * 1.15, y2, alt ? '#E8E2D6' : '#DDD6C8');
      }
    }

    // curbs — raised 3D rumble blocks: contact shadow, block face, bevel highlight, inner seam
    var curbCol;
    if (th.kind === 'rainbow') curbCol = RAINBOW[((seg.index + Math.floor(t * 9)) % RAINBOW.length + RAINBOW.length) % RAINBOW.length];
    else curbCol = alt ? th.curbA : th.curbB;
    if (w1 > 4) {
      // soft drop shadow on the ground outside the curb
      quad(g, x1 - w1 * 1.30, y1, x1 - w1 * 1.15, y1, x2 - w2 * 1.15, y2, x2 - w2 * 1.30, y2, 'rgba(0,0,0,.20)');
      quad(g, x1 + w1 * 1.15, y1, x1 + w1 * 1.30, y1, x2 + w2 * 1.30, y2, x2 + w2 * 1.15, y2, 'rgba(0,0,0,.20)');
    }
    quad(g, x1 - w1 * 1.15, y1, x1 + w1 * 1.15, y1, x2 + w2 * 1.15, y2, x2 - w2 * 1.15, y2, curbCol);
    if (w1 > 10) {
      // outer bevel (sun side) + inner seam shadow next to the asphalt
      quad(g, x1 - w1 * 1.15, y1, x1 - w1 * 1.085, y1, x2 - w2 * 1.085, y2, x2 - w2 * 1.15, y2, 'rgba(255,255,255,.42)');
      quad(g, x1 + w1 * 1.085, y1, x1 + w1 * 1.15, y1, x2 + w2 * 1.15, y2, x2 + w2 * 1.085, y2, th.kind === 'neon' ? 'rgba(0,0,0,.35)' : 'rgba(0,0,0,.26)');
      quad(g, x1 - w1 * 1.022, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 * 1.022, y2, 'rgba(0,0,0,.30)');
      quad(g, x1 + w1, y1, x1 + w1 * 1.022, y1, x2 + w2 * 1.022, y2, x2 + w2, y2, 'rgba(0,0,0,.34)');
    }

    // asphalt (glossy top-to-bottom sheen for the near segments)
    quad(g, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? th.roadA : th.roadB);
    if (w1 > 18 && th.kind !== 'bridge') {
      // faint lane-wide sheen band down the middle of the road
      quad(g, x1 - w1 * 0.52, y1, x1 + w1 * 0.52, y1, x2 + w2 * 0.52, y2, x2 - w2 * 0.52, y2, th.kind === 'neon' ? 'rgba(120,200,255,.06)' : (th.kind === 'ice' ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.045)'));
      // tyre skid streaks + grain specks
      var hsh = (seg.index * 2654435761) >>> 0;
      for (var gi2 = 0; gi2 < 3; gi2++) {
        var gu0 = (((hsh >> (gi2 * 5)) & 31) / 31) * 1.5 - 0.75, gu1 = gu0 + 0.10 + (((hsh >> (gi2 * 3 + 2)) & 7) / 7) * 0.22;
        var gv0 = ((hsh >> (gi2 * 4 + 1)) & 15) / 15 * 0.62, gv1 = gv0 + 0.3;
        var gA2 = bil(gu0, gv0, x1, y1, w1, x2, y2, w2), gB2 = bil(gu1, gv0, x1, y1, w1, x2, y2, w2), gC2 = bil(gu1, gv1, x1, y1, w1, x2, y2, w2), gD2 = bil(gu0, gv1, x1, y1, w1, x2, y2, w2);
        quad(g, gA2[0], gA2[1], gB2[0], gB2[1], gC2[0], gC2[1], gD2[0], gD2[1], gi2 === 1 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.10)');
      }
      if ((hsh & 3) === 0) {
        var sk = ((hsh >> 9) & 1) ? 0.36 : -0.52;
        var sA2 = bil(sk, 0.05, x1, y1, w1, x2, y2, w2), sB2 = bil(sk + 0.09, 0.05, x1, y1, w1, x2, y2, w2), sC2 = bil(sk + 0.09, 0.95, x1, y1, w1, x2, y2, w2), sD2 = bil(sk, 0.95, x1, y1, w1, x2, y2, w2);
        quad(g, sA2[0], sA2[1], sB2[0], sB2[1], sC2[0], sC2[1], sD2[0], sD2[1], 'rgba(0,0,0,.13)');
      }
    }

    // theme-specific road surface details
    if (w1 > 14) {
      var kh2;
      if (th.kind === 'candy' && (seg.index % 3) === 0) {
        for (var cdi = 0; cdi < 4; cdi++) {
          var cu = ((seg.index * 7 + cdi * 29) % 17) / 17 * 1.6 - 0.8, cv = (cdi * 0.27 + 0.2) % 1;
          var cp = bil(cu, cv, x1, y1, w1, x2, y2, w2);
          g.fillStyle = ['#FF8FD0', '#FFF6A8', '#7FE3FF', '#FFFFFF'][cdi];
          g.beginPath(); g.arc(cp[0], cp[1], Math.max(1, w1 * 0.022), 0, 6.3); g.fill();
        }
      } else if (th.kind === 'autumn' && (seg.index % 2) === 0) {
        for (var ldi = 0; ldi < 3; ldi++) {
          var lu = ((seg.index * 11 + ldi * 37) % 19) / 19 * 1.7 - 0.85, lv = (ldi * 0.31 + 0.15) % 1;
          var lp = bil(lu, lv, x1, y1, w1, x2, y2, w2);
          g.fillStyle = ['#FF8A2A', '#E8412C', '#FFC53A'][ldi];
          g.save(); g.translate(lp[0], lp[1]); g.rotate(seg.index * 0.7 + ldi); g.fillRect(-w1 * 0.03, -w1 * 0.012, w1 * 0.06, w1 * 0.024); g.restore();
        }
      } else if (th.kind === 'neon') {
        // wet reflections: neon streaks mirrored on the wet asphalt
        var ncol = ['rgba(25,227,224,', 'rgba(255,63,200,', 'rgba(255,224,102,'][seg.index % 3];
        var nv = 0.05 + 0.05 * Math.abs(Math.sin(t * 2 + seg.index));
        kh2 = Math.round(w1 * 0.16);
        quad(g, x1 - w1 * 0.72, y1, x1 - w1 * 0.72 + kh2, y1, x2 - w2 * 0.72 + kh2 * 0.4, y2, x2 - w2 * 0.72, y2, ncol + nv.toFixed(3) + ')');
        quad(g, x1 + w1 * 0.42, y1, x1 + w1 * 0.42 + kh2, y1, x2 + w2 * 0.42 + kh2 * 0.4, y2, x2 + w2 * 0.42, y2, ncol + (nv * 0.7).toFixed(3) + ')');
      } else if (th.kind === 'desert' && alt) {
        // wind-blown sand creeping over the road edges
        quad(g, x1 - w1, y1, x1 - w1 * 0.80, y1, x2 - w2 * 0.80, y2, x2 - w2, y2, 'rgba(244,207,136,.40)');
        quad(g, x1 + w1 * 0.86, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 * 0.86, y2, 'rgba(244,207,136,.34)');
      }
    }

    // guard rails (per-theme): bridge / neon / autumn / desert / candy
    if (th.rail && w1 > 8) {
      var ra = alt ? th.rail.a : th.rail.b, rb = alt ? th.rail.b : th.rail.a;
      if (th.kind === 'neon') {
        quad(g, x1 - w1 * 1.40, y1 - 1, x1 - w1 * 1.24, y1 - 1, x2 - w2 * 1.24, y2, x2 - w2 * 1.40, y2, alt ? 'rgba(25,227,224,.20)' : 'rgba(255,63,200,.20)');
        quad(g, x1 + w1 * 1.24, y1 - 1, x1 + w1 * 1.40, y1 - 1, x2 + w2 * 1.40, y2, x2 + w2 * 1.24, y2, alt ? 'rgba(255,63,200,.20)' : 'rgba(25,227,224,.20)');
      }
      quad(g, x1 - w1 * 1.24, y1 - 1, x1 - w1 * 1.15, y1 - 1, x2 - w2 * 1.15, y2, x2 - w2 * 1.24, y2, ra);
      quad(g, x1 + w1 * 1.15, y1 - 1, x1 + w1 * 1.24, y1 - 1, x2 + w2 * 1.24, y2, x2 + w2 * 1.15, y2, rb);
      if (w1 > 20) {
        quad(g, x1 - w1 * 1.24, y1 - 1, x1 - w1 * 1.205, y1 - 1, x2 - w2 * 1.205, y2, x2 - w2 * 1.24, y2, 'rgba(255,255,255,.50)');
        quad(g, x1 + w1 * 1.205, y1 - 1, x1 + w1 * 1.24, y1 - 1, x2 + w2 * 1.24, y2, x2 + w2 * 1.205, y2, 'rgba(255,255,255,.40)');
      }
    }

    // subtle white edge lines
    if (w1 > 8) {
      var ew1 = Math.max(0.5, w1 * 0.02), ew2 = Math.max(0.5, w2 * 0.02);
      quad(g, x1 - w1 + ew1, y1, x1 - w1 + ew1 * 2.4, y1, x2 - w2 + ew2 * 2.4, y2, x2 - w2 + ew2, y2, th.kind === 'bridge' ? 'rgba(90,160,220,.55)' : 'rgba(255,255,255,.55)');
      quad(g, x1 + w1 - ew1 * 2.4, y1, x1 + w1 - ew1, y1, x2 + w2 - ew2, y2, x2 + w2 - ew2 * 2.4, y2, th.kind === 'bridge' ? 'rgba(90,160,220,.55)' : 'rgba(255,255,255,.55)');
    }

    // lane dashes
    if (alt) {
      var lw1 = Math.max(0.55, w1 * 0.02), lw2 = Math.max(0.55, w2 * 0.02);
      for (var i = 1; i < LANES; i++) {
        var r = -1 + (2 * i) / LANES;
        quad(g, x1 + r * w1 - lw1, y1, x1 + r * w1 + lw1, y1, x2 + r * w2 + lw2, y2, x2 + r * w2 - lw2, y2, th.lane);
      }
    }

    // ice patch (slippery sheen)
    if (seg.icePatch && w1 > 6) {
      g.save();
      var ig = g.createLinearGradient(x2 - w2, 0, x2 + w2, 0);
      ig.addColorStop(0, 'rgba(210,246,255,.20)'); ig.addColorStop(0.45, 'rgba(235,252,255,.62)'); ig.addColorStop(0.55, 'rgba(190,238,255,.50)'); ig.addColorStop(1, 'rgba(210,246,255,.20)');
      quad(g, x1 - w1 * 0.98, y1, x1 + w1 * 0.98, y1, x2 + w2 * 0.98, y2, x2 - w2 * 0.98, y2, ig);
      if (alt) {
        var gl = bil(0.30 + 0.1 * Math.sin(seg.index * 0.7 + t * 2), 0.2, x1, y1, w1, x2, y2, w2);
        var gl2 = bil(0.62, 0.8, x1, y1, w1, x2, y2, w2);
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, w1 * 0.02); g.lineCap = 'round';
        g.beginPath(); g.moveTo(gl[0], gl[1]); g.lineTo(gl2[0], gl2[1]); g.stroke();
      }
      g.restore();
    }

    // crosswalk stripes (town)
    if (seg.crosswalk) {
      var colsX = 7, stripes = 4;
      for (var sc2 = 0; sc2 < stripes; sc2++) {
        var v0 = sc2 / stripes + 0.03, v1x = (sc2 + 0.62) / stripes;
        for (var cx2 = 0; cx2 < colsX; cx2++) {
          var u0 = -0.86 + (cx2 / colsX) * 1.72 + 0.03, u1 = -0.86 + ((cx2 + 0.62) / colsX) * 1.72;
          var A = bil(u0, v0, x1, y1, w1, x2, y2, w2), B = bil(u1, v0, x1, y1, w1, x2, y2, w2),
            C = bil(u1, v1x, x1, y1, w1, x2, y2, w2), D = bil(u0, v1x, x1, y1, w1, x2, y2, w2);
          quad(g, A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1], 'rgba(255,255,255,.92)');
        }
      }
    }

    // checkered start/finish line
    if (seg.checker) {
      var cols = 12, rows = 2;
      for (var rr2 = 0; rr2 < rows; rr2++) for (var cc = 0; cc < cols; cc++) {
        var v0c = rr2 / rows, v1c = (rr2 + 1) / rows, u0c = cc / cols, u1c = (cc + 1) / cols;
        var A2 = bil(u0c, v0c, x1, y1, w1, x2, y2, w2), B2 = bil(u1c, v0c, x1, y1, w1, x2, y2, w2),
          C2 = bil(u1c, v1c, x1, y1, w1, x2, y2, w2), D2 = bil(u0c, v1c, x1, y1, w1, x2, y2, w2);
        quad(g, A2[0], A2[1], B2[0], B2[1], C2[0], C2[1], D2[0], D2[1], ((rr2 + cc) & 1) ? '#FFFFFF' : '#151A28');
      }
    }

    // neon rainbow jump ramp
    if (seg.ramp) {
      var h2 = (seg.index * 26 + t * 220) % 360;
      var rg = g.createLinearGradient(x2 - w2, 0, x2 + w2, 0);
      for (var cs = 0; cs <= 5; cs++) rg.addColorStop(cs / 5, 'hsla(' + Math.round((h2 + cs * 52) % 360) + ', 96%, 60%, 0.88)');
      quad(g, x1 - w1 * 0.98, y1, x1 + w1 * 0.98, y1, x2 + w2 * 0.98, y2, x2 - w2 * 0.98, y2, rg);
      // glowing side rails
      quad(g, x1 - w1 * 1.06, y1, x1 - w1 * 0.98, y1, x2 - w2 * 0.98, y2, x2 - w2 * 1.06, y2, 'rgba(255,255,255,.92)');
      quad(g, x1 + w1 * 0.98, y1, x1 + w1 * 1.06, y1, x2 + w2 * 1.06, y2, x2 + w2 * 0.98, y2, 'rgba(255,255,255,.92)');
      // white chevrons pointing forward (apex is further up the road), one per rumble group
      if (w1 > 10 && (seg.index % 3) === 0) {
        var lw = Math.max(1.5, w1 * 0.022);
        g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = lw; g.lineJoin = 'miter'; g.lineCap = 'butt';
        var P0 = bil(0.28, -0.15, x1, y1, w1, x2, y2, w2), P1 = bil(0.5, 0.95, x1, y1, w1, x2, y2, w2), P2 = bil(0.72, -0.15, x1, y1, w1, x2, y2, w2);
        g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.lineTo(P2[0], P2[1]); g.stroke();
      }
    }

    // rainbow boost pad
    if (seg.boost) {
      var k = 0.82;
      var nlx = x1 - w1 * k, nrx = x1 + w1 * k, frx = x2 + w2 * k, flx = x2 - w2 * k;
      var hue = (seg.index * 15 + t * 250) % 360;
      g.fillStyle = 'hsla(' + hue.toFixed(0) + ', 92%, 52%, 0.84)';
      g.beginPath(); g.moveTo(nlx, y1); g.lineTo(nrx, y1); g.lineTo(frx, y2); g.lineTo(flx, y2); g.closePath(); g.fill();
      function P(u, v) {
        var lx = lerp(nlx, flx, v), rx = lerp(nrx, frx, v), yy = lerp(y1, y2, v);
        return [lerp(lx, rx, u), yy];
      }
      g.fillStyle = 'rgba(255,255,255,0.94)';
      var pts = [P(0.06, 0.12), P(0.5, 0.5), P(0.94, 0.12), P(0.94, 0.44), P(0.5, 0.9), P(0.06, 0.44)];
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (var pi = 1; pi < pts.length; pi++) g.lineTo(pts[pi][0], pts[pi][1]);
      g.closePath(); g.fill();
    }
  }

  // ---- gantry arch ----
  function drawArch(g, p1) {
    if (p1.w < 3) return;
    var span = p1.w * 1.26;
    var xL = p1.x - span, xR = p1.x + span;
    var baseY = p1.y;
    var AH = p1.w * 0.66;
    var topY = baseY - AH;
    var postW = Math.max(3, p1.w * 0.13);
    var postG = g.createLinearGradient(0, topY, 0, baseY);
    postG.addColorStop(0, '#F2F5FA'); postG.addColorStop(1, '#98A3BA');
    g.fillStyle = postG;
    g.fillRect(xL - postW / 2, topY, postW, AH);
    g.fillRect(xR - postW / 2, topY, postW, AH);
    g.strokeStyle = 'rgba(10,16,40,.5)'; g.lineWidth = Math.max(1, postW * 0.12);
    g.strokeRect(xL - postW / 2, topY, postW, AH); g.strokeRect(xR - postW / 2, topY, postW, AH);
    g.fillStyle = '#FF3B30';
    g.fillRect(xL - postW / 2, baseY - AH * 0.16, postW, AH * 0.16);
    g.fillRect(xR - postW / 2, baseY - AH * 0.16, postW, AH * 0.16);

    var bh = AH * 0.42;
    var cols = 18, rows = 2, cw = (xR - xL) / cols, chh = bh / rows;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      g.fillStyle = ((r + c) & 1) ? '#FFFFFF' : '#141926';
      g.fillRect(xL + c * cw, topY + r * chh, cw + 0.6, chh + 0.6);
    }
    g.fillStyle = '#FF3B30';
    g.fillRect(xL - postW * 0.7, topY - bh * 0.18, (xR - xL) + postW * 1.4, bh * 0.22);
    g.fillRect(xL - postW * 0.7, topY + bh - 2, (xR - xL) + postW * 1.4, bh * 0.12);
    var plateW = (xR - xL) * 0.44, plateH = bh * 0.86;
    if (plateW > 30) {
      roundRectPath(g, p1.x - plateW / 2, topY + bh / 2 - plateH / 2, plateW, plateH, plateH * 0.3);
      g.fillStyle = '#FF3B30'; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, plateH * 0.09); g.stroke();
      g.fillStyle = '#FFFFFF';
      g.font = '900 ' + Math.max(8, plateH * 0.62) + 'px "Arial Black", Impact, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('START', p1.x, topY + bh / 2 + plateH * 0.04);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
  }

  // ---- sprites ----
  function drawSpriteImg(g, img, worldW, cx, baseY, halfRoadPx, clipY, alpha) {
    var destW = (worldW / ROAD_W) * halfRoadPx;
    if (destW < 1.2) return;
    var destH = destW * (img.height / img.width);
    var destX = cx - destW / 2;
    var destY = baseY - destH;
    if (destX > VIEW.w + 4 || destX + destW < -4) return;
    var clipH = (clipY && clipY < baseY) ? Math.max(0, destY + destH - clipY) : 0;
    if (clipH >= destH) return;
    if (alpha != null && alpha < 1) { g.save(); g.globalAlpha = alpha; }
    g.drawImage(img, 0, 0, img.width, img.height - (img.height * clipH / destH), destX, destY, destW, destH - clipH);
    if (alpha != null && alpha < 1) g.restore();
  }
  function drawCoin(g, p1, cx, it, t, clipY) {
    var destW0 = (COIN_W / ROAD_W) * p1.w;
    if (destW0 < 1.5 || destW0 > VIEW.w * 0.22) return;
    var destH = destW0;
    var bob = Math.sin(t * 3 + it.phase) * destH * 0.10;
    var spin = Math.abs(Math.cos(t * 3.4 + it.phase));
    var destW = Math.max(destW0 * 0.16, destW0 * (0.24 + 0.76 * spin));
    var baseY = p1.y;
    var cy = baseY - destH * 0.86 - bob;
    it.sx = cx; it.sy = cy; it.sw = destW0;
    g.fillStyle = 'rgba(0,0,0,.24)';
    g.beginPath(); g.ellipse(cx, baseY, destW0 * 0.30, destW0 * 0.085, 0, 0, 6.3); g.fill();
    var top = cy - destH / 2, bot = cy + destH / 2;
    if (clipY && clipY < bot) { if (clipY <= top) return; g.save(); g.beginPath(); g.rect(0, 0, VIEW.w, clipY); g.clip(); }
    g.drawImage(SPR.coin, cx - destW / 2, cy - destH / 2, destW, destH);
    if (clipY && clipY < bot) g.restore();
  }
  function drawBanana(g, p1, cx, it, t, clipY) {
    var destW = (BANANA_W / ROAD_W) * p1.w;
    if (destW < 1.5 || destW > VIEW.w * 0.26) return;
    var destH = destW * (SPR.banana.height / SPR.banana.width);
    var baseY = p1.y;
    var top = baseY - destH, bot = baseY;
    if (clipY && clipY < bot) { if (clipY <= top) return; g.save(); g.beginPath(); g.rect(0, 0, VIEW.w, clipY); g.clip(); }
    g.save();
    g.translate(cx, baseY - destH * 0.44);
    g.rotate(Math.sin(t * 2.2 + it.phase) * 0.07);
    g.drawImage(SPR.banana, -destW / 2, -destH / 2, destW, destH);
    g.restore();
    if (clipY && clipY < bot) g.restore();
  }
  function drawItemBox(g, p1, cx, it, t, clipY) {
    var destW = (ITEMBOX_W / ROAD_W) * p1.w;
    if (destW < 2 || destW > VIEW.w * 0.26) return;
    var destH = destW;
    var bob = Math.sin(t * 3.2 + it.phase) * destH * 0.12;
    var baseY = p1.y;
    var cy = baseY - destH * 0.82 - bob;
    it.sx = cx; it.sy = cy; it.sw = destW;
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.beginPath(); g.ellipse(cx, baseY, destW * 0.34, destW * 0.09, 0, 0, 6.3); g.fill();
    var top = cy - destH / 2, bot = cy + destH / 2;
    if (clipY && clipY < bot) { if (clipY <= top) return; g.save(); g.beginPath(); g.rect(0, 0, VIEW.w, clipY); g.clip(); }
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.sin(t * 2.4 + it.phase) * 0.12);
    var pulse = 1 + Math.sin(t * 5 + it.phase) * 0.05;
    g.drawImage(SPR.itembox, -destW / 2 * pulse, -destH / 2 * pulse, destW * pulse, destH * pulse);
    g.restore();
    if (clipY && clipY < bot) g.restore();
  }
  function drawRival(g, r, seg, pct) {
    var a = seg.p1.screen, b = seg.p2.screen;
    var sx = lerp(a.x, b.x, pct), sy = lerp(a.y, b.y, pct), sw = lerp(a.w, b.w, pct);
    if (sw <= 0.6) return;
    var img = r.sprite;
    var destW = ((r.worldW || KART_W) / ROAD_W) * sw;
    var destH = destW * (img.height / img.width);
    var cx = sx + r.x * sw;
    var by = sy;
    var clipY = seg.clip;
    var topY = by - destH;
    var clipH = (clipY && clipY < by) ? Math.max(0, topY + destH - clipY) : 0;
    if (clipH >= destH) return;
    if (cx + destW / 2 < -20 || cx - destW / 2 > VIEW.w + 20) return;
    g.save();
    g.translate(cx, by);
    g.rotate(r.lean || 0);
    if (!r.spin) {
      g.save(); g.globalAlpha = 0.26; g.fillStyle = '#000';
      g.beginPath(); g.ellipse(0, 0, destW * 0.44, destH * 0.10, 0, 0, 6.3); g.fill(); g.restore();
    }
    if (r.spin) {
      g.translate(0, -destH * 0.45); g.rotate(r.spin * Math.PI * 2); g.translate(0, destH * 0.45);
      g.globalAlpha = 0.92;
    }
    g.drawImage(img, 0, 0, img.width, img.height * (1 - clipH / destH), -destW / 2, -destH, destW, destH - clipH);
    g.restore();
  }

  // ---- hero kart & fx ----
  function heroMetrics(w, h) {
    var narrow = w < 620 && h > w;
    var sprite = SPR.karts[G.kart ? G.kart.id : 'blue'] || SPR.karts.blue;
    var kw = narrow ? clamp(w * 0.38, 118, 220) : clamp(Math.min(w * 0.25, h * 0.36), 150, 320);
    var kh = kw * (sprite.height / sprite.width);
    var by = narrow ? h - clamp(h * 0.16, 104, 140) : h - Math.max(64, h * 0.095) - kh * 0.04;
    return { kw: kw, kh: kh, cx: w / 2, by: by, sprite: sprite };
  }
  function drawExhaustFlames(g, kw, kh, meta) {
    var rainbow = G.starTimer > 0;
    var exs = (meta && meta.exhausts && meta.exhausts.length) ? meta.exhausts : [[208, 380, 44], [312, 380, 44]];
    for (var s = 0; s < exs.length; s++) {
      var fx = (exs[s][0] / 520 - 0.5) * kw, fy = (exs[s][1] / 400 - 1) * kh + kh * 0.02;
      var ew = exs[s][2] || 44;
      var len = kh * (0.22 + Math.random() * 0.2) * (G.bigTimer > 0 ? 1.5 : 1);
      var fw = kw * (ew / 520) * 0.42 * (G.bigTimer > 0 ? 1.35 : 1);
      var lg = g.createLinearGradient(0, fy, 0, fy + len);
      if (rainbow) {
        var h0 = (G.tAnim * 400 + s * 90) % 360;
        lg.addColorStop(0, 'rgba(255,255,255,.98)'); lg.addColorStop(0.25, 'hsla(' + h0 + ',100%,66%,.95)'); lg.addColorStop(0.6, 'hsla(' + ((h0 + 80) % 360) + ',100%,58%,.85)'); lg.addColorStop(1, 'hsla(' + ((h0 + 160) % 360) + ',100%,60%,0)');
      } else {
        lg.addColorStop(0, 'rgba(255,255,255,.98)'); lg.addColorStop(0.2, 'rgba(255,226,120,.96)'); lg.addColorStop(0.55, 'rgba(255,120,30,.86)'); lg.addColorStop(1, 'rgba(255,60,0,0)');
      }
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(fx - fw, fy);
      g.quadraticCurveTo(fx - fw * 0.55, fy + len * 0.6, fx + (Math.random() - 0.5) * fw, fy + len);
      g.quadraticCurveTo(fx + fw * 0.55, fy + len * 0.6, fx + fw, fy);
      g.closePath(); g.fill();
      g.fillStyle = rainbow ? 'rgba(255,255,255,.92)' : 'rgba(170,228,255,.94)';
      g.beginPath(); g.ellipse(fx, fy + len * 0.16, fw * 0.46, len * 0.2, 0, 0, 6.3); g.fill();
      // hot spark at the tip
      if (Math.random() < 0.5) {
        g.fillStyle = rainbow ? 'rgba(255,255,255,.9)' : 'rgba(255,200,90,.9)';
        g.beginPath(); g.arc(fx + (Math.random() - 0.5) * fw * 1.6, fy + len * (0.5 + Math.random() * 0.5), Math.max(1, fw * 0.12), 0, 6.3); g.fill();
      }
    }
  }
  // per-frame kart dynamics in sprite space (520x400): spinning tread sheen, brake glow, boost heat
  function drawKartDynamics(g, meta, o) {
    if (!meta) return;
    var sp = o.speedPct;
    // spinning treads: moving sheen bars clipped to each tire
    for (var i = 0; i < meta.tires.length; i++) {
      var tb = meta.tires[i], x = tb[0], y = tb[1], w = tb[2], h = tb[3], r = tb[4];
      g.save();
      roundRectPath(g, x, y, w, h, r); g.clip();
      var step = h * 0.2;
      var off = ((o.t * (0.35 + sp * 1.35) * h * 0.85) % step + step) % step;
      for (var k = -1; k < Math.ceil(h / step) + 1; k++) {
        var yy = y + off + k * step;
        g.fillStyle = 'rgba(255,255,255,.085)';
        g.beginPath(); g.moveTo(x, yy + step * 0.34); g.lineTo(x + w * 0.5, yy - step * 0.06); g.lineTo(x + w, yy + step * 0.34); g.lineTo(x + w, yy + step * 0.34 + step * 0.34); g.lineTo(x + w * 0.5, yy - step * 0.06 + step * 0.34); g.lineTo(x, yy + step * 0.34 + step * 0.34); g.closePath(); g.fill();
        g.fillStyle = 'rgba(0,0,0,.22)';
        g.beginPath(); g.moveTo(x, yy + step * 0.68); g.lineTo(x + w * 0.5, yy + step * 0.28); g.lineTo(x + w, yy + step * 0.68); g.lineTo(x + w, yy + step * 0.68 + step * 0.2); g.lineTo(x + w * 0.5, yy + step * 0.28 + step * 0.2); g.lineTo(x, yy + step * 0.68 + step * 0.2); g.closePath(); g.fill();
      }
      g.restore();
    }
    // tail lights: brighter when drifting or boosting, soft pulse otherwise
    var glow = 0.26 + (o.drifting ? 0.42 : 0) + (o.boost ? 0.3 : 0) + Math.sin(o.t * 6) * 0.05;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (var li = 0; li < meta.lights.length; li++) {
      var lt = meta.lights[li], cx = lt[0] + lt[2] / 2, cy = lt[1] + lt[3] / 2, rad = Math.max(lt[2], lt[3]) * 1.5;
      var rg = g.createRadialGradient(cx, cy, 2, cx, cy, rad);
      rg.addColorStop(0, 'rgba(255,90,60,' + Math.min(0.95, glow).toFixed(3) + ')');
      rg.addColorStop(0.45, 'rgba(255,50,40,' + (Math.min(0.95, glow) * 0.42).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(255,40,30,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(cx, cy, rad, rad * 0.8, 0, 0, 6.3); g.fill();
    }
    // boost heat shimmer at the exhaust tips
    if (o.boost) {
      for (var ei = 0; ei < meta.exhausts.length; ei++) {
        var ex = meta.exhausts[ei], ex2 = ex[0], ey2 = ex[1], er = (ex[2] || 44) * 0.9;
        var eg = g.createRadialGradient(ex2, ey2, 1, ex2, ey2, er);
        eg.addColorStop(0, 'rgba(255,190,90,.55)'); eg.addColorStop(1, 'rgba(255,110,20,0)');
        g.fillStyle = eg; g.beginPath(); g.arc(ex2, ey2, er, 0, 6.3); g.fill();
      }
    }
    g.restore();
  }
  function drawStarAura(g, m, t) {
    g.save();
    g.translate(m.cx, m.by - m.kh * 0.45);
    g.globalAlpha = 0.85;
    for (var i = 0; i < 6; i++) {
      g.strokeStyle = RAINBOW[i]; g.lineWidth = Math.max(4, m.kw * 0.032);
      g.beginPath(); g.ellipse(0, 0, m.kw * (0.64 - i * 0.012), m.kh * (0.60 - i * 0.012), 0, (t * 3 + i * 0.3) % 6.28, (t * 3 + i * 0.3) % 6.28 + 2.2); g.stroke();
    }
    for (var k = 0; k < 7; k++) {
      var a = t * 4 + k * (Math.PI * 2 / 7);
      var rx = Math.cos(a) * m.kw * 0.64, ry = Math.sin(a) * m.kh * 0.52;
      g.fillStyle = RAINBOW[k % 6];
      g.save(); g.translate(rx, ry); g.rotate(t * 3 + k); drawStar(g, 0, 0, 5, m.kw * 0.075, m.kw * 0.034); g.fill(); g.restore();
    }
    g.restore();
  }
  function drawMagnetRing(g, m, t) {
    g.save();
    g.translate(m.cx, m.by - m.kh * 0.4);
    for (var i = 0; i < 3; i++) {
      var p = ((t * 1.4 + i * 0.33) % 1);
      g.globalAlpha = (1 - p) * 0.75;
      g.strokeStyle = i % 2 ? '#FF5A5A' : '#5FC0FF'; g.lineWidth = Math.max(3, m.kw * 0.022);
      g.beginPath(); g.ellipse(0, 0, m.kw * (0.4 + p * 0.6), m.kh * (0.36 + p * 0.55), 0, 0, 6.3); g.stroke();
    }
    g.restore();
  }
  function drawHero(g, w, h, t) {
    var m = heroMetrics(w, h);
    var meta = m.sprite.kartMeta || null;
    var moving = G.state === 'racing' || G.state === 'finishing';
    var speedPct = clamp(G.speed / MAX_SPEED, 0, 1.5);
    var steerRoll = G.steerVis * 0.055 + G.driftVis * G.driftDir * 0.30;
    var rot = steerRoll;
    var ox = G.steerVis * w * 0.010 + G.driftVis * G.driftDir * w * 0.016;
    if (G.spinTimer > 0) {
      var prog = 1 - G.spinTimer / SPIN_DUR;
      rot += prog * Math.PI * 2 * G.spinDir;
      ox += Math.sin(prog * Math.PI) * w * 0.02 * G.spinDir;
    }
    var lift = G.air ? G.airY * 1.15 * (h / 800) : 0;
    // contact shadow on the road (softens and shrinks with air time)
    if (moving) {
      var shScale = G.air ? clamp(1 - G.airY / 240, 0.34, 1) : 1;
      g.save();
      g.globalAlpha = (G.air ? 0.30 : 0.34) * shScale;
      var shg = g.createRadialGradient(0, 0, m.kw * 0.05, 0, 0, m.kw * 0.52);
      shg.addColorStop(0, 'rgba(0,0,0,1)'); shg.addColorStop(0.62, 'rgba(0,0,0,.6)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
      g.translate(m.cx + ox, m.by + 3); g.scale(1, 0.26);
      g.fillStyle = shg; g.beginPath(); g.arc(0, 0, m.kw * 0.52 * shScale, 0, 6.3); g.fill();
      g.restore();
      // wheel dust / motion smear while fast
      if (speedPct > 0.55 && !G.air) {
        g.save(); g.globalAlpha = 0.16; g.fillStyle = '#FFFFFF';
        var sm = m.kw * 0.1 * (speedPct - 0.5);
        g.beginPath(); g.ellipse(m.cx - ox * 2 - m.kw * 0.34, m.by - m.kh * 0.2, sm, m.kh * 0.16, 0, 0, 6.3); g.fill();
        g.beginPath(); g.ellipse(m.cx - ox * 2 + m.kw * 0.34, m.by - m.kh * 0.2, sm, m.kh * 0.16, 0, 0, 6.3); g.fill();
        g.restore();
      }
    }
    if (G.starTimer > 0) drawStarAura(g, m, t);
    if (G.magnetTimer > 0) drawMagnetRing(g, m, t);
    var bounce = moving ? Math.sin(t * 36) * 1.4 * (0.3 + clamp(speedPct, 0, 1.4)) : Math.sin(t * 2.2) * 1.2;
    var scale = 1 + (G.air ? 0.07 * clamp(G.airY / 90, 0, 1) : 0);
    if (G.bigTimer > 0) scale *= 1.3;
    var sy = 1 - G.landSquash * 0.16, sx = 1 + G.landSquash * 0.12;
    // suspension roll: pivot at the ground contact so the body leans on its tires
    g.save();
    g.translate(m.cx + ox, m.by + bounce - lift);
    g.rotate(rot);
    g.scale(sx * scale, sy * scale);
    g.drawImage(m.sprite, -m.kw / 2, -m.kh, m.kw, m.kh);
    g.save();
    g.scale(m.kw / 520, m.kh / 400);
    g.translate(-260, -400);
    drawKartDynamics(g, meta, { t: t, speedPct: clamp(speedPct, 0, 1.3), drifting: G.drifting || Math.abs(G.steerVis) > 0.6, boost: G.boostTimer > 0 || G.starTimer > 0 });
    g.restore();
    if ((G.boostTimer > 0 || G.starTimer > 0) && moving) drawExhaustFlames(g, m.kw, m.kh, meta);
    g.restore();
  }

  function drawSpeedLines(g, w, h, horizonY, intensity) {
    var cx = w / 2, cy = horizonY + (h - horizonY) * 0.42;
    var wide = w > h;
    g.save(); g.lineCap = 'round';
    var n = Math.floor(32 * intensity);
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var c = Math.cos(ang), s = Math.sin(ang);
      var x1, y1, x2, y2;
      if (wide) {
        var maxR = w;
        var r0 = (0.22 + Math.random() * 0.48) * maxR, len = (0.07 + Math.random() * 0.16) * maxR;
        x1 = cx + c * r0; y1 = cy + s * r0 * 0.72;
        x2 = cx + c * (r0 + len); y2 = cy + s * (r0 + len) * 0.72;
      } else {
        var rx = w * 0.8, ry = Math.max(w * 0.8, (h - horizonY) * 0.5);
        var k0 = 0.32 + Math.random() * 0.68, k1 = k0 + 0.2 + Math.random() * 0.3;
        x1 = cx + c * rx * k0; y1 = cy + s * ry * k0;
        x2 = cx + c * rx * k1; y2 = cy + s * ry * k1;
      }
      g.strokeStyle = 'rgba(255,255,255,' + (0.18 + Math.random() * 0.42).toFixed(3) + ')';
      g.lineWidth = 1.5 + Math.random() * 3.5;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    var maxR2 = Math.max(w, h);
    var rg = g.createRadialGradient(cx, cy, maxR2 * 0.22, cx, cy, maxR2 * 0.72);
    rg.addColorStop(0, 'rgba(110,190,255,0)'); rg.addColorStop(1, 'rgba(110,190,255,' + (0.24 * intensity).toFixed(3) + ')');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.restore();
  }

  // ------------------------------------------------------------------
  // render scene
  // ------------------------------------------------------------------
  function renderScene(g, w, h, sc) {
    var tk = sc.track, segs = tk.segs, N = tk.N, L = tk.L, th = tk.theme;
    frameCounter++;
    var frame = frameCounter;
    var baseIdx = Math.floor(sc.camPos / SEG_LEN) % N;
    var base = segs[baseIdx];
    var basePct = (sc.camPos % SEG_LEN) / SEG_LEN;
    var pSegIdx = Math.floor(sc.kartZ / SEG_LEN) % N;
    var pSeg = segs[pSegIdx];
    var pPct = (sc.kartZ % SEG_LEN) / SEG_LEN;
    var playerY = lerp(pSeg.p1.world.y, pSeg.p2.world.y, pPct);
    var unitX = w / 2, unitY = sc.unitY;
    var horizonY = sc.horizonY;

    drawSky(g, w, h, sc, th);

    var maxy = h * 1.3;
    var x = 0, dx = -(base.curve * basePct);
    var n, seg;
    for (n = 0; n < DRAW_DISTANCE; n++) {
      seg = segs[(baseIdx + n) % N];
      var looped = seg.index < baseIdx;
      seg.clip = maxy;
      seg.frame = frame;
      var camZ = sc.camPos - (looped ? L : 0);
      project(seg.p1, sc.playerX * ROAD_W - x, playerY + CAMERA_HEIGHT, camZ, sc.camDepth, w, horizonY, unitX, unitY);
      project(seg.p2, sc.playerX * ROAD_W - x - dx, playerY + CAMERA_HEIGHT, camZ, sc.camDepth, w, horizonY, unitX, unitY);
      x += dx; dx += seg.curve;
      if (seg.p1.camera.z <= sc.camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      drawSegment(g, w, seg, th, sc.t);
      maxy = seg.p2.screen.y;
    }

    // glossy road sheen: sun glare / ice glare / wet neon reflections
    drawRoadSheen(g, w, h, horizonY, th, sc.t);

    // atmospheric fog: layered horizon haze
    var fogW = clamp(th.fog == null ? 0.5 : th.fog, 0.3, 0.8);
    var hz = g.createLinearGradient(0, horizonY - 2, 0, horizonY + h * 0.2);
    hz.addColorStop(0, hexA(th.haze, fogW)); hz.addColorStop(0.38, hexA(th.haze, fogW * 0.42)); hz.addColorStop(1, hexA(th.haze, 0));
    g.fillStyle = hz; g.fillRect(0, horizonY - 2, w, h * 0.2 + 2);

    // rival buckets by segment index
    var bucket = {};
    if (sc.rivals && sc.rivals.length) {
      for (var ri = 0; ri < sc.rivals.length; ri++) {
        var rv = sc.rivals[ri];
        if (rv.delta < 700) continue;
        var rIdx = Math.floor(rv.z / SEG_LEN) % N;
        if (!bucket[rIdx]) bucket[rIdx] = [];
        bucket[rIdx].push(rv);
      }
    }
    var bucketB = {};
    if (sc.balloons && sc.balloons.length) {
      for (var bbi = 0; bbi < sc.balloons.length; bbi++) {
        var bb = sc.balloons[bbi];
        if (bb.delta < 60) continue;
        var bIdx = Math.floor(bb.z / SEG_LEN) % N;
        if (!bucketB[bIdx]) bucketB[bIdx] = [];
        bucketB[bIdx].push(bb);
      }
    }

    // sprites, back to front
    for (n = DRAW_DISTANCE - 1; n >= 1; n--) {
      seg = segs[(baseIdx + n) % N];
      if (seg.frame !== frame) continue;
      var p1 = seg.p1.screen;
      if (p1.w <= 0) continue;
      var clipY = seg.clip;
      var sp = seg.sprites;
      for (var si = 0; si < sp.length; si++) {
        drawSpriteImg(g, sp[si].img, sp[si].worldW, p1.x + sp[si].offset * p1.w, p1.y, p1.w, clipY);
      }
      if (seg.arch) drawArch(g, p1);
      var its = seg.items;
      for (var itk = 0; itk < its.length; itk++) {
        var it = its[itk];
        if (!it.alive) continue;
        var cx = p1.x + it.x * p1.w;
        if (it.type === 'coin') drawCoin(g, p1, cx, it, sc.t, clipY);
        else if (it.type === 'box') drawItemBox(g, p1, cx, it, sc.t, clipY);
        else drawBanana(g, p1, cx, it, sc.t, clipY);
      }
      var rl = bucket[seg.index];
      if (rl) {
        for (var rj = 0; rj < rl.length; rj++) {
          var r = rl[rj];
          var pct = (r.z % SEG_LEN) / SEG_LEN;
          drawRival(g, r, seg, pct);
        }
      }
      var bl2 = bucketB[seg.index];
      if (bl2) {
        for (var bj = 0; bj < bl2.length; bj++) {
          var br = bl2[bj];
          var bpct = (br.z % SEG_LEN) / SEG_LEN;
          drawRival(g, br, seg, bpct);
        }
      }
    }
    // far fog veil over sprites near the horizon (depth)
    var fv = g.createLinearGradient(0, horizonY - 2, 0, horizonY + h * 0.085);
    fv.addColorStop(0, hexA(th.haze, fogW * 0.46)); fv.addColorStop(1, hexA(th.haze, 0));
    g.fillStyle = fv; g.fillRect(0, horizonY - 2, w, h * 0.085 + 2);
  }

  // glossy road reflection sheet, clipped to the road corridor
  function drawRoadSheen(g, w, h, horizonY, th, t) {
    g.save();
    g.beginPath();
    g.moveTo(w * 0.5 - w * 0.035, horizonY);
    g.lineTo(w * 0.5 + w * 0.035, horizonY);
    g.lineTo(w * 1.02, h);
    g.lineTo(-w * 0.02, h);
    g.closePath(); g.clip();
    var kind = th.kind, i, k;
    if (kind === 'neon') {
      var cols = ['rgba(25,227,224,', 'rgba(255,63,200,', 'rgba(255,224,102,', 'rgba(120,140,255,'];
      for (i = 0; i < 12; i++) {
        var x = w * (0.14 + ((i * 0.137 + Math.sin(i * 1.7) * 0.05 + 1) % 0.72));
        var wd = w * (0.012 + (i % 3) * 0.008);
        var shim = 0.11 + 0.06 * Math.sin(t * 2.2 + i * 1.3);
        var lg = g.createLinearGradient(0, horizonY, 0, h);
        lg.addColorStop(0, cols[i % 4] + (shim * 0.5).toFixed(3) + ')');
        lg.addColorStop(0.35, cols[i % 4] + shim.toFixed(3) + ')');
        lg.addColorStop(1, cols[i % 4] + '0)');
        g.fillStyle = lg; g.fillRect(x, horizonY, wd, h - horizonY);
      }
      var wg2 = g.createLinearGradient(0, horizonY, 0, h);
      wg2.addColorStop(0, 'rgba(150,200,255,0)'); wg2.addColorStop(0.7, 'rgba(150,200,255,.10)'); wg2.addColorStop(1, 'rgba(150,200,255,.04)');
      g.fillStyle = wg2; g.fillRect(0, horizonY, w, h - horizonY);
    } else if (kind === 'ice') {
      var ig = g.createLinearGradient(0, horizonY, 0, h);
      ig.addColorStop(0, 'rgba(255,255,255,0)'); ig.addColorStop(0.45, 'rgba(225,246,255,.22)'); ig.addColorStop(1, 'rgba(255,255,255,.05)');
      g.fillStyle = ig; g.fillRect(0, horizonY, w, h - horizonY);
      for (k = 0; k < 5; k++) {
        var gx = w * (0.22 + k * 0.14 + Math.sin(t * 0.6 + k) * 0.02);
        var glg = g.createLinearGradient(gx - w * 0.02, 0, gx + w * 0.02, 0);
        glg.addColorStop(0, 'rgba(255,255,255,0)'); glg.addColorStop(0.5, 'rgba(255,255,255,.16)'); glg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = glg; g.fillRect(gx - w * 0.02, horizonY, w * 0.04, h - horizonY);
      }
    } else {
      var sg2 = g.createLinearGradient(0, horizonY, 0, h);
      sg2.addColorStop(0, 'rgba(255,250,220,.20)'); sg2.addColorStop(0.4, 'rgba(255,250,220,.07)'); sg2.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = sg2;
      g.beginPath(); g.moveTo(w * 0.40, horizonY); g.lineTo(w * 0.60, horizonY); g.lineTo(w * 0.86, h); g.lineTo(w * 0.14, h); g.closePath(); g.fill();
    }
    g.restore();
  }

  // course weather particles (light-weight, deterministic, no allocations)
  function drawWeather(g, w, h, t, th, speedPct) {
    var kind = th && th.weather;
    if (!kind) return;
    var i, x, y, r, a, sp = 0.55 + clamp(speedPct || 0, 0, 1.3) * 0.75;
    g.save();
    if (kind === 'rain') {
      g.lineCap = 'round';
      for (i = 0; i < 70; i++) {
        x = ((i * 197.3 - t * 90 * sp) % (w + 90) + (w + 90)) % (w + 90) - 40;
        y = ((i * 113.7 + t * (1350 + (i % 5) * 150) * sp) % (h + 140)) - 70;
        var len = 18 + (i % 4) * 8;
        g.strokeStyle = 'rgba(190,225,255,' + (0.13 + (i % 3) * 0.055).toFixed(3) + ')';
        g.lineWidth = 1 + (i % 3) * 0.5;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * 0.22, y + len); g.stroke();
      }
      for (i = 0; i < 12; i++) {
        var rx = ((i * 173.1 + 37) % w), ry = h * 0.60 + ((i * 61) % Math.max(10, h * 0.36));
        var rr3 = ((t * 1.6 + i * 0.37) % 1);
        g.strokeStyle = 'rgba(200,235,255,' + (0.30 * (1 - rr3)).toFixed(3) + ')';
        g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(rx, ry, rr3 * w * 0.03, rr3 * w * 0.012, 0, 0, 6.3); g.stroke();
      }
    } else if (kind === 'snow') {
      for (i = 0; i < 80; i++) {
        var spd = 0.5 + (i % 6) * 0.16;
        y = ((i * 131.7 + t * 120 * spd * sp) % (h + 40)) - 20;
        x = ((i * 211.3 + Math.sin(t * 1.1 + i * 1.3) * 34 * (0.4 + spd) + t * 26) % (w + 40) + (w + 40)) % (w + 40) - 20;
        r = 1.3 + (i % 5) * 0.75;
        g.fillStyle = 'rgba(245,252,255,' + (0.45 + (i % 4) * 0.12).toFixed(3) + ')';
        g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      }
      var mist = g.createLinearGradient(0, h * 0.55, 0, h);
      mist.addColorStop(0, 'rgba(225,244,255,0)'); mist.addColorStop(1, 'rgba(225,244,255,.16)');
      g.fillStyle = mist; g.fillRect(0, h * 0.55, w, h * 0.45);
    } else if (kind === 'leaves') {
      var lcols2 = ['#FF8A2A', '#E8412C', '#FFC53A', '#D3541E'];
      for (i = 0; i < 28; i++) {
        var lsp = 0.6 + (i % 4) * 0.2;
        y = ((i * 173.9 + t * 150 * lsp * sp) % (h + 60)) - 30;
        x = ((i * 239.1 - t * (90 + (i % 5) * 40) * sp + Math.sin(t * 1.6 + i) * 40) % (w + 60) + (w + 60)) % (w + 60) - 30;
        g.save(); g.translate(x, y); g.rotate(t * 2.2 * (i % 2 ? 1 : -1) + i);
        g.fillStyle = lcols2[i % 4]; g.globalAlpha = 0.8;
        g.beginPath(); g.moveTo(0, -7 - (i % 3) * 2); g.lineTo(6, 0); g.lineTo(0, 7); g.lineTo(-6, 0); g.closePath(); g.fill();
        g.globalAlpha = 0.35; g.fillStyle = '#FFF3C4'; g.fillRect(-0.8, -5, 1.6, 9);
        g.restore();
      }
    } else if (kind === 'sand') {
      for (i = 0; i < 34; i++) {
        var ssp = 0.6 + (i % 5) * 0.14;
        x = ((i * 241.7 + t * 420 * ssp * sp) % (w + 200)) - 100;
        y = h * 0.38 + ((i * 79) % Math.floor(h * 0.6));
        var sLen = 16 + (i % 5) * 12;
        g.strokeStyle = 'rgba(244,214,160,' + (0.12 + (i % 3) * 0.05).toFixed(3) + ')';
        g.lineWidth = 1.2 + (i % 3);
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + sLen, y + 2); g.stroke();
      }
      var dg2 = g.createLinearGradient(0, h * 0.6, 0, h);
      dg2.addColorStop(0, 'rgba(244,207,136,0)'); dg2.addColorStop(1, 'rgba(244,207,136,.2)');
      g.fillStyle = dg2; g.fillRect(0, h * 0.6, w, h * 0.4);
    } else if (kind === 'ember') {
      for (i = 0; i < 44; i++) {
        var esp = 0.5 + (i % 5) * 0.16;
        y = h - ((i * 97.3 + t * 190 * esp * sp) % (h + 80));
        x = ((i * 209.7 + Math.sin(t * 2 + i) * 26) % (w + 40) + (w + 40)) % (w + 40) - 20;
        a = 0.35 + 0.55 * Math.abs(Math.sin(t * 3 + i * 1.7));
        g.fillStyle = i % 3 === 0 ? 'rgba(255,230,140,' + a.toFixed(3) + ')' : 'rgba(255,120,40,' + a.toFixed(3) + ')';
        g.beginPath(); g.arc(x, y, 1.2 + (i % 4) * 0.7, 0, 6.3); g.fill();
      }
    } else if (kind === 'sparkle' || kind === 'sugar') {
      var scol = kind === 'sugar' ? ['#FFFFFF', '#FFC2E6', '#FFF6A8', '#B8F1FF'] : ['#FFFFFF', '#FFE774', '#FFB0F0', '#9FE8FF'];
      var n2 = kind === 'sugar' ? 54 : 40;
      for (i = 0; i < n2; i++) {
        x = ((i * 227.9 + Math.sin(t * 0.8 + i * 2.1) * 26 + t * 18) % (w + 30) + (w + 30)) % (w + 30) - 15;
        y = ((i * 149.3 + t * 34 + Math.cos(t * 0.7 + i) * 12) % (h + 30)) - 15;
        a = 0.3 + 0.6 * Math.abs(Math.sin(t * 2.4 + i * 1.9));
        r = 1.4 + (i % 4) * 0.8;
        g.fillStyle = scol[i % scol.length]; g.globalAlpha = a;
        if (i % 3 === 0) { g.save(); g.translate(x, y); drawStar(g, 0, 0, 4, r * 2.6, r * 0.7); g.fill(); g.restore(); }
        else { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
      }
      g.globalAlpha = 1;
    } else if (kind === 'spray') {
      for (i = 0; i < 26; i++) {
        var psp = 0.6 + (i % 4) * 0.2;
        var ph2 = ((t * psp * 1.5 + i * 0.21) % 1);
        var side = i % 2 ? 1 : -1;
        x = w / 2 + side * (w * 0.2 + ph2 * w * 0.34);
        y = h * 0.86 - Math.sin(ph2 * Math.PI) * h * 0.13 + (i % 5) * 6;
        r = (1 - ph2) * (2 + (i % 3));
        g.fillStyle = 'rgba(225,250,255,' + (0.55 * (1 - ph2)).toFixed(3) + ')';
        g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      }
    } else if (kind === 'glint' || kind === 'blossom' || kind === 'petal') {
      var pcol = ['#FFC2DA', '#FFE3F0', '#FFFFFF', '#FFB0C8'];
      for (i = 0; i < 30; i++) {
        var psp2 = 0.5 + (i % 5) * 0.17;
        y = ((i * 163.1 + t * 90 * psp2 * sp) % (h + 40)) - 20;
        x = ((i * 203.7 - t * (40 + (i % 4) * 30) * sp + Math.sin(t * 1.4 + i * 1.1) * 30) % (w + 40) + (w + 40)) % (w + 40) - 20;
        g.save(); g.translate(x, y); g.rotate(t * 1.3 * (i % 2 ? 1 : -1) + i);
        g.globalAlpha = 0.75; g.fillStyle = pcol[i % 4];
        g.beginPath(); g.ellipse(0, 0, 4.5 + (i % 3), 2.2 + (i % 2), 0, 0, 6.3); g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
    } else if (kind === 'wisp') {
      for (i = 0; i < 16; i++) {
        var wx3 = ((i * 197.9 + t * (20 + (i % 4) * 8)) % (w + 240)) - 120;
        var wy3 = h * (0.08 + ((i * 13) % 7) * 0.05);
        g.strokeStyle = 'rgba(255,250,225,' + (0.16 + (i % 3) * 0.05).toFixed(3) + ')';
        g.lineWidth = 2 + (i % 3);
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(wx3, wy3); g.quadraticCurveTo(wx3 + 40, wy3 - 8, wx3 + 84 + (i % 4) * 14, wy3 + 2); g.stroke();
      }
      for (i = 0; i < 20; i++) {
        a = 0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i * 1.3));
        g.fillStyle = 'rgba(255,238,170,' + a.toFixed(3) + ')';
        g.beginPath(); g.arc((i * 173.3 + t * 22) % w, h * (0.2 + ((i * 7) % 6) * 0.08), 1.4 + (i % 3) * 0.6, 0, 6.3); g.fill();
      }
    }
    g.restore();
  }

  // subtle edge speed streaks while flat-out (no boost)
  function drawEdgeSpeedLines(g, w, h, t, intensity) {
    g.save();
    g.lineCap = 'round';
    var n = Math.floor(14 * intensity);
    for (var i = 0; i < n; i++) {
      var side = i % 2 ? 1 : -1;
      var px = w / 2 + side * (w * 0.34 + ((i * 53) % (w * 0.16)));
      var py = h * (0.34 + ((i * 37) % Math.floor(h * 0.5)) / h);
      var len = h * (0.05 + (i % 3) * 0.025);
      g.strokeStyle = 'rgba(255,255,255,' + (0.05 + (i % 3) * 0.025).toFixed(3) + ')';
      g.lineWidth = 1.5 + (i % 2);
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + side * len * 0.16, py + len); g.stroke();
    }
    g.restore();
  }

  // ------------------------------------------------------------------
  // scenes
  // ------------------------------------------------------------------
  function makeRaceScene(t) {
    var tk = G.track, L = tk.L;
    ROAD_W = tk.roadW || ROAD_WIDTH;
    var kartZ = (((L - START_BACK + G.traveled) % L) + L) % L;
    var camPos = (((kartZ - PLAYER_Z) % L) + L) % L;
    var rivals = [];
    if (G.ais) {
      for (var i = 0; i < G.ais.length; i++) {
        var ai = G.ais[i];
        var delta = ai.traveled - G.traveled;
        if (delta < 700 || delta > DRAW_DISTANCE * SEG_LEN * 0.96) continue;
        rivals.push({
          z: ((((L - START_BACK + ai.traveled) % L) + L) % L), delta: delta, x: ai.x, sprite: SPR.karts[ai.pal], lean: 0,
          spin: ai.spinTimer > 0 ? (1 - ai.spinTimer / ai.spinMax) : 0
        });
      }
    }
    var balloons = [];
    for (var b = 0; b < G.balloons.length; b++) {
      var bl = G.balloons[b];
      var bd = bl.trav - G.traveled;
      if (bd < 60 || bd > DRAW_DISTANCE * SEG_LEN * 0.96) continue;
      balloons.push({ z: ((((L - START_BACK + bl.trav) % L) + L) % L), delta: bd, x: bl.x, sprite: SPR.balloon, lean: 0, worldW: BALLOON_W });
    }
    return { track: tk, camPos: camPos, kartZ: kartZ, playerX: G.playerX, camDepth: G.camDepth, horizonY: VIEW.horizonY, unitY: VIEW.unitY, t: t, bgX: G.bgX, rivals: rivals, balloons: balloons };
  }

  function draw(t) {
    var w = VIEW.w, h = VIEW.h;
    ctx.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
    if (G.state === 'title') return;   // select screen covers the canvas
    var sc = makeRaceScene(t);
    ctx.save();
    if (G.shake > 0.05) ctx.translate((Math.random() - 0.5) * G.shake * 2, (Math.random() - 0.5) * G.shake * 2);
    renderScene(ctx, w, h, sc);
    ctx.restore();
    var spdNow = clamp(G.speed / MAX_SPEED, 0, 1.3);
    if ((G.boostTimer > 0 || G.starTimer > 0) && (G.state === 'racing' || G.state === 'finishing')) drawSpeedLines(ctx, w, h, sc.horizonY, clamp((G.starTimer > 0 ? G.starTimer : G.boostTimer) / 0.35, 0, 1));
    else if (G.state === 'racing' && spdNow > 0.8) drawEdgeSpeedLines(ctx, w, h, t, clamp((spdNow - 0.78) / 0.22, 0, 1));
    drawHero(ctx, w, h, t);
    drawParticles(ctx);
    if (G.state === 'results') drawConfetti(ctx);
    if (G.state !== 'title') drawWeather(ctx, w, h, t, sc.track.theme, G.state === 'racing' ? spdNow : 0);
    drawMinimap();
  }

  // ------------------------------------------------------------------
  // mini-map
  // ------------------------------------------------------------------
  var RIVAL_DOT = ['#FF5A5A', '#3BE38A', '#FFB02E'];
  function mapPoint(tk, frac) {
    var pts = tk.map, n = pts.length;
    var f = (((frac % 1) + 1) % 1) * (n - 1);
    var i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), k = f - i0;
    return [lerp(pts[i0][0], pts[i1][0], k), lerp(pts[i0][1], pts[i1][1], k)];
  }
  function drawMinimap() {
    var c = mmCtx, W = el.minimap.width, H = el.minimap.height;
    c.clearRect(0, 0, W, H);
    var tk = G.track; if (!tk || !tk.map) return;
    var pts = tk.map, n = pts.length;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    for (var i = 0; i < n; i++) {
      var x = pts[i][0] * W, y = pts[i][1] * H;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    c.strokeStyle = 'rgba(8,16,52,.6)'; c.lineWidth = W * 0.095; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = W * 0.048; c.stroke();
    var sp = mapPoint(tk, 0);
    c.fillStyle = '#FFE14D'; c.beginPath(); c.arc(sp[0] * W, sp[1] * H, W * 0.034, 0, 6.3); c.fill();
    for (var a = 0; a < G.ais.length; a++) {
      var ai = G.ais[a];
      var f = ((((ai.traveled + START_BACK) % tk.L) + tk.L) % tk.L) / tk.L;
      var p = mapPoint(tk, f);
      c.fillStyle = RIVAL_DOT[a % 3]; c.beginPath(); c.arc(p[0] * W, p[1] * H, W * 0.052, 0, 6.3); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = W * 0.012; c.stroke();
    }
    var pf = ((((G.traveled + START_BACK) % tk.L) + tk.L) % tk.L) / tk.L;
    var pp = mapPoint(tk, pf);
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(pp[0] * W, pp[1] * H, W * 0.082, 0, 6.3); c.fill();
    c.fillStyle = '#FF9D12'; c.beginPath(); c.arc(pp[0] * W, pp[1] * H, W * 0.058, 0, 6.3); c.fill();
  }

  // ------------------------------------------------------------------
  // HUD
  // ------------------------------------------------------------------
  var hudCache = { rank: -1, lap: -1, coins: -1, speed: -1, itemKey: '', slotCls: '', itemBtnCls: '', badge: '', combo: -1, comboCls: '', fx1: '', fx2: '', driftCls: '', invalidate: true };
  function computeRank() {
    var r = 1;
    for (var i = 0; i < G.ais.length; i++) if (G.ais[i].traveled > G.traveled) r++;
    return r;
  }
  function setText(node, key, val, force) {
    if (force || hudCache[key] !== val) { hudCache[key] = val; node.textContent = val; }
  }
  function updateHud(force) {
    if (G.state === 'title' || !G.track) return;
    if (force) hudCache.invalidate = true;
    var tk = G.track, L = tk.L;
    var rank = computeRank();
    if (force || rank !== hudCache.rank) {
      hudCache.rank = rank;
      el.rankNum.textContent = rank;
      el.rankChip.className = 'rank r' + rank;
    }
    var s = G.traveled + START_BACK;
    var lap = Math.min(3, Math.floor(s / L) + 1);
    setText(el.lapNow, 'lap', lap, force);
    setText(el.coinCount, 'coins', G.coins, force);
    var kmh = Math.round(clamp(G.speed / MAX_SPEED, 0, 1.5) * 160);
    setText(el.speedNum, 'speed', kmh, force);

    // ---- item slot
    var icon, name, slotCls = '';
    if (G.roulette) {
      icon = ITEMS[ITEM_ORDER[G.roulette.shown % 4]].icon; name = '뽑는 중…'; slotCls = 'rolling';
    } else if (G.item) {
      icon = ITEMS[G.item].icon; name = ITEMS[G.item].name + (G.itemCount > 1 ? ' ×' + G.itemCount : ''); slotCls = 'has';
    } else { icon = '❔'; name = '아이템 상자'; }
    var key = icon + '|' + name;
    if (force || key !== hudCache.itemKey) {
      hudCache.itemKey = key; el.slotIcon.textContent = icon; el.slotName.textContent = name;
    }
    if (force || slotCls !== hudCache.slotCls) {
      hudCache.slotCls = slotCls;
      el.itemSlot.classList.toggle('rolling', slotCls === 'rolling');
      el.itemSlot.classList.toggle('has', slotCls === 'has');
      el.slotIcon.classList.toggle('spin', slotCls === 'rolling');
    }
    var itemBtnCls = 'abtn item' + (!G.item ? ' empty' : '') + (G.item ? ' ready' : '');
    if (force || itemBtnCls !== hudCache.itemBtnCls) { hudCache.itemBtnCls = itemBtnCls; el.btnItem.className = itemBtnCls; }
    var badge = G.item && G.itemCount > 1 ? String(G.itemCount) : '';
    if (force || badge !== hudCache.badge) {
      hudCache.badge = badge;
      if (badge) { el.itemBadge.textContent = badge; el.itemBadge.classList.remove('hidden'); } else el.itemBadge.classList.add('hidden');
    }

    // ---- effect chips
    var fx1 = '', fx1Gold = true, fx2 = '';
    if (G.starTimer > 0) fx1 = '⭐ 무적 스타 ' + G.starTimer.toFixed(1) + '초';
    else if (G.bigTimer > 0) fx1 = '🍄 대왕 버섯 ' + G.bigTimer.toFixed(1) + '초';
    else if (G.roulette) fx1 = '🎁 아이템 뽑는 중…';
    else if (G.boostTimer > 0.05) fx1 = '⚡ 터보 가속!';
    if (G.magnetTimer > 0) { if (!fx1) fx1 = '🧲 코인 자석 ' + G.magnetTimer.toFixed(1) + '초'; else fx2 = '🧲 코인 자석 ' + G.magnetTimer.toFixed(1) + '초'; }
    if (!fx2 && G.air) fx2 = '🌈 점프! 공중에 슝~';
    if (!fx2 && G.drifting) fx2 = G.driftTier === 2 ? '🔥 슈퍼 드리프트!' : (G.driftTier === 1 ? '💧 미니 터보 준비!' : '💨 드리프트 미는 중…');
    if (force || fx1 !== hudCache.fx1) {
      hudCache.fx1 = fx1;
      if (fx1) { el.fxText1.textContent = fx1; el.fxChip1.classList.remove('hidden'); el.fxChip1.classList.toggle('gold', fx1Gold); } else el.fxChip1.classList.add('hidden');
    }
    if (force || fx2 !== hudCache.fx2) {
      hudCache.fx2 = fx2;
      if (fx2) { el.fxText2.textContent = fx2; el.fxChip2.classList.remove('hidden'); } else el.fxChip2.classList.add('hidden');
    }

    // ---- drift button
    var driftCls = 'abtn drift' + (G.drifting ? (G.driftTier === 2 ? ' tier2' : (G.driftTier === 1 ? ' tier1' : ' charging')) : '');
    if (force || driftCls !== hudCache.driftCls) {
      hudCache.driftCls = driftCls;
      var wasDown = el.btnDrift.classList.contains('down');
      el.btnDrift.className = driftCls + (wasDown ? ' down' : '');
    }

    // ---- combo chip
    var showCombo = G.combo > 0 && G.comboTimer > 0;
    var comboCls = 'combo' + (showCombo ? ' show' : '') + (showCombo && G.comboBump > 0.82 ? ' bump' : '');
    if (force || comboCls !== hudCache.comboCls) { hudCache.comboCls = comboCls; el.comboChip.className = comboCls; }
    if (force || showCombo && G.combo !== hudCache.combo) { hudCache.combo = G.combo; el.comboNum.textContent = '×' + G.combo; }
  }

  // ------------------------------------------------------------------
  // select screen cards
  // ------------------------------------------------------------------
  function lvlCls(level) { return level === '초급' ? 'easy' : (level === '중급' ? 'mid' : 'hard'); }
  function buildKartCards() {
    el.kartGrid.innerHTML = '';
    KARTS.forEach(function (k, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kart-card' + (k.id === G.selectedKartId ? ' sel' : '');
      btn.dataset.kart = k.id;
      btn.setAttribute('aria-pressed', k.id === G.selectedKartId ? 'true' : 'false');
      btn.innerHTML =
        '<div class="pic"><img src="' + k.img + '" alt=""' + (k.zoom ? ' style="transform:scale(1.28);transform-origin:50% 52%"' : '') + ' draggable="false"><span class="kart-idx">' + (i + 1) + '</span><span class="sel-tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.4l4.7 4.7L19.5 7" fill="none" stroke="#3D2200" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>선택</span></div>' +
        '<div class="kart-body"><div class="kart-name-row"><span class="kart-dot" style="background:' + k.dot + ';color:' + k.dot + '"></span><span class="kart-name">' + k.name + '</span><span class="kart-en">' + k.en + '</span></div>' +
        '<div class="stats">' +
          '<div class="stat speed"><span class="sl">속도</span><div class="track"><div class="fill" style="width:' + k.stats.speed + '%"></div></div><span class="val">' + k.stats.speed + '</span></div>' +
          '<div class="stat boost"><span class="sl">부스트</span><div class="track"><div class="fill" style="width:' + k.stats.boost + '%"></div></div><span class="val">' + k.stats.boost + '</span></div>' +
          '<div class="stat handle"><span class="sl">핸들</span><div class="track"><div class="fill" style="width:' + k.stats.handle + '%"></div></div><span class="val">' + k.stats.handle + '</span></div>' +
        '</div></div>';
      btn.addEventListener('click', function () { selectKart(k.id); });
      el.kartGrid.appendChild(btn);
    });
  }
  function buildCourseCards() {
    el.courseGrid.innerHTML = '';
    TRACK_LIST.forEach(function (tr) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'course-card' + (tr.id === G.selectedTrackId ? ' sel' : '');
      btn.dataset.track = tr.id;
      btn.setAttribute('aria-pressed', tr.id === G.selectedTrackId ? 'true' : 'false');
      btn.innerHTML =
        '<img src="course-' + tr.id + '.webp" alt="" draggable="false">' +
        '<div class="c-top"><span class="tag ' + (tr.isNew ? 'new' : 'old') + '">' + (tr.isNew ? 'NEW' : '기존') + '</span><span class="lvl ' + lvlCls(tr.level) + '">' + tr.level + ' <span class="st">' + new Array(tr.stars + 1).join('★') + '</span></span></div>' +
        '<div class="c-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.4l4.7 4.7L19.5 7" fill="none" stroke="#3D2200" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
        '<div class="c-label"><div class="c-name"><span class="c-emoji">' + tr.emoji + '</span> ' + tr.name + '</div><div class="c-desc">' + tr.desc + '</div><div class="c-best" id="best-' + tr.id + '"></div></div>';
      btn.addEventListener('click', function () { selectTrack(tr.id); });
      el.courseGrid.appendChild(btn);
    });
    updateBestLabels();
  }
  function updateBestLabels() {
    TRACK_LIST.forEach(function (t) {
      var node = document.getElementById('best-' + t.id);
      if (!node) return;
      var b = store.get('best.' + t.id, null);
      node.textContent = b ? '🏆 최고 기록 ' + fmtTime(b.time) : '아직 기록이 없어요';
      node.classList.toggle('none', !b);
    });
  }
  function updateHeaderChips() {
    var coins = 0, wins = 0;
    TRACK_LIST.forEach(function (t) {
      var b = store.get('best.' + t.id, null);
      if (b) { coins += b.coins || 0; if (b.win) wins++; }
    });
    el.hdrCoins.textContent = coins;
    el.hdrWins.textContent = wins + '번';
  }
  function selectKart(id) {
    if (!KART_BY_ID[id]) return;
    G.selectedKartId = id; G.kart = KART_BY_ID[id];
    store.set('kart', id);
    var cards = el.kartGrid.querySelectorAll('.kart-card');
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].dataset.kart === id;
      cards[i].classList.toggle('sel', on);
      cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function selectTrack(id) {
    if (!TRACKS[id]) return;
    G.selectedTrackId = id;
    store.set('track', id);
    var cards = el.courseGrid.querySelectorAll('.course-card');
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].dataset.track === id;
      cards[i].classList.toggle('sel', on);
      cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function cycleKart(dir) {
    var i = 0; for (var k = 0; k < KARTS.length; k++) if (KARTS[k].id === G.selectedKartId) i = k;
    selectKart(KARTS[(i + dir + KARTS.length) % KARTS.length].id);
  }
  function cycleTrack(dir) {
    var i = 0; for (var k = 0; k < TRACK_LIST.length; k++) if (TRACK_LIST[k].id === G.selectedTrackId) i = k;
    selectTrack(TRACK_LIST[(i + dir + TRACK_LIST.length) % TRACK_LIST.length].id);
  }

  // ------------------------------------------------------------------
  // main loop
  // ------------------------------------------------------------------
  var lastTime = 0, accum = 0;
  function frame(now) {
    var elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accum += elapsed;
    var steps = 0;
    while (accum >= STEP && steps < 6) { update(STEP); accum -= STEP; steps++; }
    if (steps >= 6) accum = 0;
    var t = now / 1000;
    draw(t);
    updateHud(false);
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------
  // buttons
  // ------------------------------------------------------------------
  el.startBtn.addEventListener('click', function () { Sound.resume(); startRace(G.selectedTrackId, G.selectedKartId); });
  el.againBtn.addEventListener('click', function () { Sound.resume(); startRace(G.track.id, G.kart.id); });
  el.toSelectBtn.addEventListener('click', function () { backToSelect(); });

  window.addEventListener('resize', function () { resize(); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { resize(); });

  // ------------------------------------------------------------------
  // init
  // ------------------------------------------------------------------
  function init() {
    resize();
    buildSprites();
    TRACK_LIST.length = 0;
    TRACK_DEFS.forEach(function (d) { var t = buildTrackObj(d); t.def = d; TRACKS[d.id] = t; TRACK_LIST.push(t); });
    if (!TRACKS[G.selectedTrackId]) G.selectedTrackId = 'park';
    buildKartCards();
    buildCourseCards();
    updateHeaderChips();
    refreshMuteIcon();
    updateTiltUI();
    requestAnimationFrame(function (now) { lastTime = now; requestAnimationFrame(frame); });
  }

  // ------------------------------------------------------------------
  // debug hooks (used by automated checks)
  // ------------------------------------------------------------------
  function round3(v) { return Math.round(v * 1000) / 1000; }
  window.__kartDebug = {
    status: function () {
      var tk = G.track || TRACKS[G.selectedTrackId] || TRACK_LIST[0];
      return {
        state: G.state, track: G.track ? G.track.id : null, kart: G.kart ? G.kart.id : null,
        lap: Math.min(3, Math.floor((G.traveled + START_BACK) / tk.L) + 1), rank: G.track ? computeRank() : 0,
        coins: G.coins, speedPct: G.speed / MAX_SPEED, traveled: G.traveled, lapLen: tk.L,
        boostTimer: G.boostTimer, boostPow: G.boostPow, spinTimer: G.spinTimer, playerX: G.playerX, vX: G.vX, raceTime: G.raceTime,
        air: G.air, airY: G.airY, jumpV: G.jumpV, landSquash: G.landSquash,
        drifting: G.drifting, driftDir: G.driftDir, driftCharge: G.driftCharge, driftTier: G.driftTier, driftBoosts: G.driftBoosts,
        combo: G.combo, comboTimer: G.comboTimer,
        item: G.item, itemCount: G.itemCount, roulette: !!G.roulette, starTimer: G.starTimer, magnetTimer: G.magnetTimer, bigTimer: G.bigTimer,
        balloons: G.balloons.length,
        tilts: Tilt.status(), tiltValue: Tilt.value(), angle: Tilt.angle(), tiltLevel: tiltLevel,
        tiltPreset: (function () { var p = tiltPreset(tiltLevel); return { name: p.key, label: p.label, dead: p.dead, range: p.range, curveExp: p.curveExp, maxOut: p.maxOut, smoothAlpha: p.smoothAlpha }; })(),
        coinHits: G.coinHits, padHits: G.padHits, bananaHits: G.bananaHits, bumpHits: G.bumpHits, boxHits: G.boxHits, rampJumps: G.rampJumps, starHits: G.starHits, balloonHits: G.balloonHits,
        lapsDone: G.lapsDone, cpCount: G.cpCount, finalRank: G.finalRank,
        ais: (G.ais || []).map(function (a) { return { id: a.id, traveled: a.traveled, x: a.x, spinTimer: a.spinTimer }; }),
        tracks: TRACK_LIST.map(function (t) { return { id: t.id, name: t.name, N: t.N, L: t.L, theme: t.themeId }; }),
        karts: KARTS.map(function (k) { return { id: k.id, topMul: k.topMul, boostMul: k.boostMul, chargeRate: k.chargeRate, steerMul: k.steerMul }; }),
        view: { w: VIEW.w, h: VIEW.h, horizonY: VIEW.horizonY }
      };
    },
    freeze: function (v) { G.frozen = !!v; },
    warp: function (v) {
      G.traveled = v;
      var tk = G.track; if (tk) { var f = ((v + START_BACK) % tk.L) / tk.L; G.cpCount = f >= 0.66 ? 2 : (f >= 0.33 ? 1 : 0); }
    },
    setX: function (x) { G.playerX = x; G.vX = 0; },
    upcoming: function (range) {
      range = range || 30000;
      var tk = G.track; if (!tk) return [];
      var L = tk.L, N = tk.N;
      var kartZ = (((L - START_BACK + G.traveled) % L) + L) % L;
      var out = [];
      for (var k = 0; k < N; k++) {
        var seg = tk.segs[k];
        var dzBase = wrapDelta(k * SEG_LEN + 100 - kartZ, L);
        if (dzBase < -2000 || dzBase > range) continue;
        if (seg.boost) out.push({ type: 'pad', idx: k, dz: dzBase, x: 0 });
        if (seg.rampStart) out.push({ type: 'ramp', idx: k, dz: dzBase, x: 0 });
        for (var i = 0; i < seg.items.length; i++) {
          var it = seg.items[i];
          if (!it.alive) continue;
          out.push({ type: it.type, idx: k, dz: dzBase, x: it.x });
        }
      }
      out.sort(function (a, b) { return a.dz - b.dz; });
      return out;
    },
    hp: function () { return { w: VIEW.w, h: VIEW.h, horizonY: VIEW.horizonY, unitY: VIEW.unitY, startBack: START_BACK, ver: 'v2' }; },
    tiltMap: function (beta, gamma, angle) { return tiltSteerRaw(beta, gamma, angle); },
    tiltCurve: function (rawDeg, key) { return tiltCurve(rawDeg, tiltPreset(key || tiltLevel)); },
    tiltLevels: TILT_LEVELS.slice(), tiltPresets: TILT_PRESETS,
    getTiltLevel: function () { return tiltLevel; },
    setTiltLevel: function (key) { setTiltLevel(key); return tiltLevel; },
    best: function (id) { return store.get('best.' + id, null); },
    grantItem: function (type, count) { G.item = type; G.itemCount = count || ITEMS[type].count || 1; },
    useItem: function () { useItem(); },
    selectKart: function (id) { selectKart(id); },
    selectTrack: function (id) { selectTrack(id); },
    startRace: function (track, kart) { startRace(track, kart); },
    backToSelect: function () { backToSelect(); },
    debugBalloons: function () { var tk = G.track, L = tk.L; var kz = (((L - START_BACK + G.traveled) % L) + L) % L; return G.balloons.map(function (b) { return { x: round3(b.x), dt: Math.round(b.trav - G.traveled), t: round3(b.t), z: Math.round((((L - START_BACK + b.trav) % L) + L) % L) }; }).concat([{ kz: Math.round(kz) }]); },
    missingSprites: function () { var out = []; TRACK_LIST.forEach(function (tk) { tk.segs.forEach(function (sg) { sg.sprites.forEach(function (sp) { if (!sp.img) out.push(tk.id + ':' + sg.index + ':' + sp.worldW + ':' + sp.offset); }); }); }); return out.slice(0, 12); },
    finishLap: function () { var s = G.traveled + START_BACK; var L = G.track.L; var toLine = L - (s % L); G.cpCount = 2; G.traveled += Math.max(20, toLine - 400); }
  };
  // older test hooks referred to this block as __kartTest
  window.__kartTest = window.__kartDebug;

  init();
})();
