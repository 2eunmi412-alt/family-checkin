/* =====================================================================
   슝슝 카트 레이싱 — pseudo-3D arcade kart racer (Canvas 2D)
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
  function easeOut(a, b, p) { return a + (b - a) * (1 - Math.pow(1 - p, 2)); }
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
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    var rot = -Math.PI / 2, step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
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
  // DOM
  // ------------------------------------------------------------------
  var canvas = $('#game');
  var ctx = canvas.getContext('2d');
  var el = {
    hud: $('#hud'), rankChip: $('#rankChip'), rankNum: $('#rankNum'), lapNow: $('#lapNow'), coinCount: $('#coinCount'), speedNum: $('#speedNum'),
    tiltBtn: $('#tiltBtn'), tiltState: $('#tiltState'), muteBtn: $('#muteBtn'),
    btnLeft: $('#btnLeft'), btnRight: $('#btnRight'), btnBoost: $('#btnBoost'), boostWrap: $('#boostWrap'),
    countdown: $('#countdown'), countText: $('#countText'),
    toast: $('#toast'),
    startScreen: $('#startScreen'), trackCards: $('#trackCards'), startBtn: $('#startBtn'),
    resultScreen: $('#resultScreen'), resTrack: $('#resTrack'), resTitle: $('#resTitle'), podium: $('#podium'), newRecord: $('#newRecord'),
    resTime: $('#resTime'), resCoins: $('#resCoins'), resBest: $('#resBest'), againBtn: $('#againBtn'), toTracksBtn: $('#toTracksBtn')
  };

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
      // portrait: put the player's feet around 72% of the height so the road reads like the landscape view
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
    function coin() { tone({ type: 'triangle', freq: 1318.5, dur: 0.08, vol: 0.24 }); tone({ type: 'triangle', freq: 1975.5, dur: 0.2, vol: 0.22, delay: 0.06 }); }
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
    return { ensure: ensure, resume: resume, setMuted: setMuted, isMuted: isMuted, beep: beep, go: go, coin: coin, boost: boost, banana: banana, bump: bump, deny: deny, lap: lap, fanfare: fanfare, engineStart: engineStart, engineSet: engineSet, engineStop: engineStop };
  })();

  // ------------------------------------------------------------------
  // kart sprite builder
  // ------------------------------------------------------------------
  var KART_PAL = {
    player: { main: '#1E7BFF', dark: '#0B49C4', light: '#79C6FF', accent: '#FFFFFF', helmet: '#2E8BFF', helmetLight: '#9FDAFF', helmetDark: '#0F4CC4' },
    crimson: { main: '#FF3B3B', dark: '#A8121A', light: '#FF9384', accent: '#FFFFFF', helmet: '#F02A2A', helmetLight: '#FFA598', helmetDark: '#9C0F16' },
    emerald: { main: '#1BC873', dark: '#0A7F45', light: '#8DF3C1', accent: '#FFFFFF', helmet: '#14B368', helmetLight: '#8DF3C1', helmetDark: '#07703C' },
    sunburst: { main: '#FFB800', dark: '#B06E00', light: '#FFE486', accent: '#1E2740', helmet: '#FFC21A', helmetLight: '#FFF0A8', helmetDark: '#B87400' }
  };

  function makeKartSprite(p) {
    var c = makeCanvas(520, 400), g = c.getContext('2d');
    var rr = function (x, y, w, h, r) { roundRectPath(g, x, y, w, h, r); };

    // ground shadow
    g.save(); g.translate(260, 380); g.scale(1, 0.2);
    var sg = g.createRadialGradient(0, 0, 30, 0, 0, 246);
    sg.addColorStop(0, 'rgba(0,0,0,.56)'); sg.addColorStop(0.62, 'rgba(0,0,0,.36)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(0, 0, 246, 0, Math.PI * 2); g.fill(); g.restore();

    // seat back
    g.fillStyle = '#1D2336'; rr(204, 150, 112, 92, 24); g.fill();

    // helmet (rear view)
    function helmetPath() { g.beginPath(); g.moveTo(195, 150); g.arc(260, 150, 65, Math.PI, 0); g.lineTo(325, 154); g.quadraticCurveTo(260, 172, 195, 154); g.closePath(); }
    var hg = g.createRadialGradient(234, 100, 6, 260, 140, 90);
    hg.addColorStop(0, p.helmetLight); hg.addColorStop(0.5, p.helmet); hg.addColorStop(1, p.helmetDark);
    g.fillStyle = hg; helmetPath(); g.fill();
    g.save(); helmetPath(); g.clip();
    g.fillStyle = '#FFFFFF'; g.fillRect(246, 74, 28, 96);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(246, 74, 8, 96);
    g.restore();
    g.strokeStyle = 'rgba(8,14,34,.62)'; g.lineWidth = 5; helmetPath(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(260, 150, 48, Math.PI * 1.08, Math.PI * 1.4); g.stroke();

    // fat rear tires
    [4, 370].forEach(function (tx) {
      var tw = 146, th = 180, ty = 214;
      var tg = g.createLinearGradient(0, ty, 0, ty + th);
      tg.addColorStop(0, '#404859'); tg.addColorStop(0.42, '#242936'); tg.addColorStop(1, '#0B0D13');
      g.fillStyle = tg; rr(tx, ty, tw, th, 40); g.fill();
      g.save(); rr(tx, ty, tw, th, 40); g.clip();
      g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 5;
      for (var i = 0; i < 6; i++) { g.beginPath(); g.moveTo(tx + 4, ty + 40 + i * 26); g.lineTo(tx + tw - 4, ty + 28 + i * 26); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(tx, ty, tw, 22);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 5; rr(tx + 8, ty + 8, tw - 16, th - 16, 34); g.stroke();
      g.strokeStyle = 'rgba(6,10,20,.8)'; g.lineWidth = 5; rr(tx, ty, tw, th, 40); g.stroke();
      var hx = tx + tw / 2, hy = ty + th - 56;
      g.fillStyle = '#D2DAE9'; g.beginPath(); g.ellipse(hx, hy, 32, 35, 0, 0, 6.3); g.fill();
      g.fillStyle = p.main; g.beginPath(); g.ellipse(hx, hy, 21, 23, 0, 0, 6.3); g.fill();
      g.fillStyle = '#EFF4FC'; g.beginPath(); g.ellipse(hx - 7, hy - 8, 8, 7, 0, 0, 6.3); g.fill();
    });

    // chassis / bumper
    var cg = g.createLinearGradient(0, 284, 0, 372);
    cg.addColorStop(0, '#394156'); cg.addColorStop(1, '#141824');
    g.fillStyle = cg; rr(126, 290, 268, 82, 20); g.fill();
    g.strokeStyle = 'rgba(8,12,24,.6)'; g.lineWidth = 5; rr(126, 290, 268, 82, 20); g.stroke();

    // twin exhausts
    [208, 312].forEach(function (ex) {
      var eg = g.createLinearGradient(ex - 24, 0, ex + 24, 0);
      eg.addColorStop(0, '#59627A'); eg.addColorStop(0.4, '#E6ECF7'); eg.addColorStop(0.68, '#98A3B8'); eg.addColorStop(1, '#464E62');
      g.fillStyle = eg; rr(ex - 21, 300, 42, 76, 14); g.fill();
      g.strokeStyle = 'rgba(8,12,24,.55)'; g.lineWidth = 4; rr(ex - 21, 300, 42, 76, 14); g.stroke();
      g.fillStyle = '#090B10'; g.beginPath(); g.ellipse(ex, 372, 17, 8, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(120,205,255,.85)'; g.lineWidth = 4; g.beginPath(); g.ellipse(ex, 372, 20, 9.5, 0, 0, 6.3); g.stroke();
    });

    // main body cowl
    var bg = g.createLinearGradient(0, 216, 0, 344);
    bg.addColorStop(0, p.light); bg.addColorStop(0.3, p.main); bg.addColorStop(1, p.dark);
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(118, 340); g.quadraticCurveTo(90, 330, 97, 282); g.quadraticCurveTo(105, 230, 172, 220);
    g.lineTo(348, 220); g.quadraticCurveTo(415, 230, 423, 282); g.quadraticCurveTo(430, 330, 402, 340);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(8,14,34,.6)'; g.lineWidth = 5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.92)'; rr(198, 227, 124, 19, 9.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.ellipse(170, 254, 50, 11, -0.1, 0, 6.3); g.fill();

    // star emblem on the cowl
    g.strokeStyle = 'rgba(8,14,34,.55)'; g.lineWidth = 8; drawStar(g, 260, 300, 5, 22, 9.5); g.stroke();
    g.fillStyle = '#FFFFFF'; drawStar(g, 260, 300, 5, 20, 8.5); g.fill();

    // spoiler uprights
    g.fillStyle = p.dark; rr(148, 188, 28, 74, 8); g.fill(); rr(344, 188, 28, 74, 8); g.fill();

    // spoiler wing
    var wg = g.createLinearGradient(0, 146, 0, 214);
    wg.addColorStop(0, p.light); wg.addColorStop(0.42, p.main); wg.addColorStop(1, p.dark);
    g.fillStyle = wg; rr(54, 150, 412, 62, 22); g.fill();
    g.strokeStyle = 'rgba(8,14,34,.62)'; g.lineWidth = 5; rr(54, 150, 412, 62, 22); g.stroke();
    g.fillStyle = p.accent; rr(32, 134, 36, 96, 12); g.fill(); rr(452, 134, 36, 96, 12); g.fill();
    g.strokeStyle = 'rgba(8,14,34,.58)'; g.lineWidth = 4; rr(32, 134, 36, 96, 12); g.stroke(); rr(452, 134, 36, 96, 12); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(222, 158, 76, 13, 6.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.3)'; rr(82, 160, 150, 9, 4.5); g.fill();
    return c;
  }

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
    // left & right peels
    g.fillStyle = yg;
    g.beginPath(); g.moveTo(72, 62); g.quadraticCurveTo(30, 54, 12, 88); g.quadraticCurveTo(44, 98, 72, 80); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(78, 62); g.quadraticCurveTo(120, 54, 138, 88); g.quadraticCurveTo(106, 98, 78, 80); g.closePath(); g.fill();
    // centre peel
    g.beginPath(); g.moveTo(75, 56); g.quadraticCurveTo(56, 82, 58, 100); g.quadraticCurveTo(75, 108, 92, 100); g.quadraticCurveTo(94, 82, 75, 56); g.closePath(); g.fill();
    // folds / highlights
    g.strokeStyle = 'rgba(120,80,0,.45)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(70, 66); g.quadraticCurveTo(46, 68, 26, 86); g.stroke();
    g.beginPath(); g.moveTo(80, 66); g.quadraticCurveTo(104, 68, 124, 86); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(66, 66); g.quadraticCurveTo(40, 62, 22, 86); g.stroke();
    g.beginPath(); g.moveTo(84, 66); g.quadraticCurveTo(110, 62, 128, 86); g.stroke();
    // stem
    g.fillStyle = '#8A5A1E'; roundRectPath(g, 68, 28, 14, 34, 6); g.fill();
    g.fillStyle = '#5F3B10'; g.beginPath(); g.arc(75, 28, 8, 0, 6.3); g.fill();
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

  function makeRoundTree() {
    var c = makeCanvas(240, 320), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(120, 310, 80, 12, 0, 0, 6.3); g.fill();
    var tg = g.createLinearGradient(100, 0, 140, 0); tg.addColorStop(0, '#A8703A'); tg.addColorStop(0.5, '#8A5628'); tg.addColorStop(1, '#6B411C');
    g.fillStyle = tg; g.beginPath(); g.moveTo(104, 310); g.quadraticCurveTo(112, 240, 108, 186); g.lineTo(132, 186); g.quadraticCurveTo(128, 240, 136, 310); g.closePath(); g.fill();
    var blobs = [[86, 152, 56], [154, 152, 56], [120, 104, 62], [120, 180, 48]];
    for (var i = 0; i < blobs.length; i++) {
      var x = blobs[i][0], y = blobs[i][1], r = blobs[i][2];
      var rg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 4, x, y, r);
      rg.addColorStop(0, '#93E66E'); rg.addColorStop(0.55, '#4FC25B'); rg.addColorStop(1, '#2F9B49');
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

  var SPR = {};
  function buildSprites() {
    SPR.karts = { player: makeKartSprite(KART_PAL.player), crimson: makeKartSprite(KART_PAL.crimson), emerald: makeKartSprite(KART_PAL.emerald), sunburst: makeKartSprite(KART_PAL.sunburst) };
    SPR.coin = makeCoin();
    SPR.banana = makeBanana();
    SPR.palm = makePalm();
    SPR.tree = makeRoundTree();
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
    SPR.rainbowArch = makeRainbowArch();
    SPR.starTotem = makeStarTotem();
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
      curbA: '#FF3B30', curbB: '#FFFFFF',
      lane: '#FFFFFF',
      haze: '#CFEEFF'
    },
    coast: {
      kind: 'coast',
      skyTop: '#0A79EB', skyMid: '#45B8FF', skyLow: '#C4EBFF',
      cloud: '#FFFFFF', cloudShade: '#C4E9FF',
      islandFar: '#63C9C0', islandMid: '#3FB39A',
      groundA: '#F8E5AE', groundB: '#F1DB9B',
      roadA: '#3E4558', roadB: '#373E50',
      curbA: '#FF3B30', curbB: '#FFFFFF',
      lane: '#FFFFFF',
      haze: '#C4EBFF'
    },
    rainbow: {
      kind: 'rainbow',
      skyTop: '#170E4F', skyMid: '#4A2CC4', skyLow: '#E27BD8',
      cloud: '#FFFFFF', cloudShade: '#CDB8FF',
      cloudBank: '#E9D9FF',
      groundA: '#F3F0FF', groundB: '#E5E0FF',
      roadA: '#2F3556', roadB: '#292F4E',
      lane: '#FFE9FF',
      haze: '#E27BD8'
    }
  };
  var RAINBOW = ['#FF4D6D', '#FF8A3D', '#FFD23F', '#4FE36B', '#3EC9FF', '#7C7CFF'];

  // ------------------------------------------------------------------
  // track engine constants
  // ------------------------------------------------------------------
  var SEG_LEN = 200;
  var RUMBLE_LEN = 3;
  var ROAD_WIDTH = 2000;
  var LANES = 3;
  var CAMERA_HEIGHT = 1000;
  var BASE_FOV = 100;
  var DRAW_DISTANCE = 260;
  var CENTRIFUGAL = 0.19;
  var BASE_DEPTH = 1 / Math.tan((BASE_FOV / 2) * Math.PI / 180);
  var BOOST_DEPTH = 1 / Math.tan(56 * Math.PI / 180);
  var BOOST_MULT = 1.42;
  var STEP = 1 / 60;
  var MAX_SPEED = SEG_LEN / STEP;              // 12000 units/s
  var ACCEL = MAX_SPEED / 4.2;
  var DECEL_RATE = MAX_SPEED / 1.8;
  var OFFROAD_FACTOR = 0.52;
  var SPIN_DUR = 1.2;
  var BOOST_COST = 30;
  var COIN_METER = 13;
  var PAD_METER = 25;
  var COIN_W = 190;
  var BANANA_W = 200;
  var KART_W = 620;
  var PLAYER_Z = CAMERA_HEIGHT * BASE_DEPTH;   // ~839
  var START_BACK = 2400;                       // grid sits this far behind the start line

  // ------------------------------------------------------------------
  // track definitions
  // ------------------------------------------------------------------
  var TRACK_DEFS = [
    {
      id: 'park', name: '서킷 파크', emoji: '🏁', themeId: 'park', level: '초급',
      desc: '넓고 부드러운 코스! 처음 달리기 딱 좋아요.',
      padFracs: [0.14, 0.34, 0.54, 0.72, 0.89],
      coinClusters: 16, bananas: 5,
      previewFrac: 0.947, attractFrac: 0.205, previewX: 0.0,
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
      id: 'coast', name: '해안 고속도로', emoji: '🌊', themeId: 'coast', level: '중급',
      desc: '시원한 바다를 옆에 두고 쌩쌩! 긴 커브가 이어져요.',
      padFracs: [0.12, 0.30, 0.47, 0.63, 0.79, 0.92],
      coinClusters: 18, bananas: 7,
      previewFrac: 0.085, attractFrac: 0.10, previewX: 0.0,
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
      id: 'rainbow', name: '무지개 스타로드', emoji: '🌈', themeId: 'rainbow', level: '고급',
      desc: '구름 위 하늘길! 부스트 발판이 아주 많아요.',
      padFracs: [0.10, 0.22, 0.34, 0.45, 0.56, 0.67, 0.78, 0.90],
      coinClusters: 18, bananas: 8,
      previewFrac: 0.26, attractFrac: 0.20, previewX: 0.0,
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
    }
  ];

  // ------------------------------------------------------------------
  // track building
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
        sprites: [], items: [], clip: 0, frame: -1, boost: false, checker: false, arch: false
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
    var f, k, c, b, idx;
    for (f = 0; f < tk.padFracs.length; f++) {
      var center = Math.floor(tk.padFracs[f] * N);
      for (k = -3; k <= 3; k++) segs[(center + k + N) % N].boost = true;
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
    while (placed < tk.bananas && guard < 200) {
      guard++;
      idx = (Math.floor(rand() * (N - 150)) + 95) % N;
      if (segs[idx].boost || segs[idx].items.length) continue;
      segs[idx].items.push({ type: 'banana', x: rand() * 1.3 - 0.65, z: idx * SEG_LEN + 100, phase: rand() * 6.283, alive: true });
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
    } else {
      put(14, SPR.grandstand2, 4900, -3.5); put(14, SPR.grandstand, 4900, 3.5);
      for (i = 70; i < N - 8; i += 6) {
        side = ((i / 6) | 0) % 2 === 0 ? -1 : 1;
        put(i, SPR.cloud, 1550 + rand() * 900, side * (1.8 + rand() * 1.4));
        if (rand() < 0.4) put(i + 3, SPR.cloud, 1200 + rand() * 700, -side * (2.05 + rand() * 1.3));
      }
      for (i = 88; i < N - 20; i += 23) put(i, SPR.starTotem, 560 + rand() * 120, (rand() < 0.5 ? -1 : 1) * (1.44 + rand() * 0.25));
      for (i = 150; i < N - 80; i += 175) put(i, SPR.rainbowArch, 6000, 0);
    }
    placeItems(tk, rand);
  }

  function buildTrackObj(def) {
    var segs = buildSegments(def);
    var N = segs.length;
    var tk = {
      id: def.id, name: def.name, emoji: def.emoji, level: def.level, desc: def.desc,
      theme: THEMES[def.themeId], themeId: def.themeId,
      segs: segs, N: N, L: N * SEG_LEN,
      padFracs: def.padFracs, coinClusters: def.coinClusters, bananas: def.bananas,
      previewFrac: def.previewFrac, attractFrac: def.attractFrac || def.previewFrac, previewX: def.previewX || 0, allItems: []
    };
    decorateTrack(tk);
    return tk;
  }

  var TRACKS = {};
  var TRACK_LIST = [];

  // ------------------------------------------------------------------
  // Game state
  // ------------------------------------------------------------------
  var G = {
    state: 'title',
    selectedId: store.get('track', 'park'),
    track: null,
    attractTrack: null,
    attractT: 0,
    attractPos: 0,
    ais: [],
    traveled: 0, playerX: 0.32, speed: 0,
    meter: 0, boostTimer: 0, spinTimer: 0, spinDir: 1, padCd: 0,
    coins: 0, lapsDone: 0, cpCount: 0, raceTime: 0, raceTimeFinal: 0,
    steerVis: 0, camDepth: BASE_DEPTH, bgX: 0, shake: 0,
    countdownT: 0, cdStep: -1, finishT: 0,
    finalRank: 1, standings: null, newRecord: false, bestTime: null, prevBest: null,
    tAnim: 0, frameNo: 0,
    coinHits: 0, padHits: 0, bananaHits: 0, bumpHits: 0
  };
  if (G.selectedId !== 'park' && G.selectedId !== 'coast' && G.selectedId !== 'rainbow') G.selectedId = 'park';
  G.attractTrack = null;

  var particles = [];
  var confetti = [];
  var frameCounter = 0;
  var cdHideTimer = null;
  var toastTimer = null;

  // ------------------------------------------------------------------
  // particles
  // ------------------------------------------------------------------
  function emit(p) { if (particles.length < 260) particles.push(p); }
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
  // Tilt steering (DeviceOrientation) — pure axis mapping first
  function tiltSteerRaw(beta, gamma, a) {
    a = (((a % 360) + 360) % 360);
    if (a === 90) return beta;         // landscape, device top to the left
    if (a === 270) return -beta;       // landscape, device top to the right
    if (a === 180) return -gamma;      // upside-down portrait
    return gamma;                      // portrait
  }
  var Tilt = (function () {
    var status = 'off';           // off | waiting | calibrating | on
    var value = 0, neutral = null, samples = [], calibStart = 0;
    var listening = false, watchdog = null;
    var listeners = [];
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
      if (status === 'waiting') { calibStart = performance.now(); samples = []; setStatus('calibrating'); }
      if (status === 'calibrating') {
        samples.push(rawFromEvent(e));
        var slow = (performance.now() - calibStart) > 900;
        if (samples.length >= 10 || (slow && samples.length >= 1)) {
          var sum = 0; for (var i = 0; i < samples.length; i++) sum += samples[i];
          neutral = sum / samples.length;
          setStatus('on');
        } else { value = 0; return; }
      }
      if (status === 'on') {
        var d = rawFromEvent(e) - neutral;
        var dead = 5, range = 24;
        if (Math.abs(d) <= dead) value = 0;
        else value = clamp((d - (d > 0 ? dead : -dead)) / range, -1, 1);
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
      neutral = null; samples = []; value = 0;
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
            // 'denied' = user refused; anything else (granted / prompt) → listen & let the watchdog decide
            if (res === 'denied') { resolve(false); return; }
            begin(); resolve(true);
          }).catch(function () { resolve(false); });
        } else { begin(); resolve(true); }
      });
    }
    function disable() { clearTimeout(watchdog); stopListening(); neutral = null; value = 0; samples = []; setStatus('off'); }
    function recalibrate() { if (status === 'on' || status === 'calibrating' || status === 'waiting') { samples = []; neutral = null; calibStart = performance.now(); value = 0; setStatus('calibrating'); } }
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
  var input = { left: false, right: false };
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
  el.btnBoost.addEventListener('pointerdown', function (e) {
    e.preventDefault(); el.btnBoost.classList.add('down'); triggerBoost();
    setTimeout(function () { el.btnBoost.classList.remove('down'); }, 140);
  });
  el.btnBoost.addEventListener('pointerup', function () { el.btnBoost.classList.remove('down'); });
  el.btnBoost.addEventListener('pointercancel', function () { el.btnBoost.classList.remove('down'); });
  window.addEventListener('pointerdown', function () { Sound.resume(); }, { passive: true });

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { input.left = true; e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { input.right = true; e.preventDefault(); }
    else if (k === ' ' || k === 'Spacebar' || e.code === 'Space') { triggerBoost(); e.preventDefault(); }
    else if (k === 'Enter') { if (G.state === 'title') startRace(G.selectedId); else if (G.state === 'results') startRace(G.track.id); }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') input.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') input.right = false;
  });
  window.addEventListener('blur', function () { input.left = false; input.right = false; });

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
  }
  var lastTiltStatus = 'off';
  Tilt.onChange(function () {
    var st = Tilt.status();
    if (st === 'on' && lastTiltStatus !== 'on') showToast('📱 기울기 핸들 준비 완료! 핸드폰을 살짝 기울여 꺾어요', 2600);
    lastTiltStatus = st; updateTiltUI();
  });
  Tilt.onBlocked = function () {
    updateTiltUI();
    showToast('이 화면에선 기울기 센서가 막혀 있어요 · 터치 버튼으로 달려요!', 4600);
  };
  el.tiltBtn.addEventListener('click', function () {
    Sound.resume();
    if (Tilt.status() === 'off') {
      Tilt.enable().then(function (ok) {
        if (!ok) showToast('이 화면에선 기울기 센서가 막혀 있어요 · 터치 버튼으로 달려요!', 4600);
        updateTiltUI();
      });
    } else { Tilt.disable(); updateTiltUI(); }
  });
  function refreshMuteIcon() { el.muteBtn.textContent = Sound.isMuted() ? '🔇' : '🔊'; el.muteBtn.setAttribute('aria-pressed', Sound.isMuted() ? 'true' : 'false'); }
  el.muteBtn.addEventListener('click', function () { Sound.setMuted(!Sound.isMuted()); refreshMuteIcon(); });

  // ------------------------------------------------------------------
  // race setup
  // ------------------------------------------------------------------
  function makeAI(id, name, pal, base, traveled, x, laneBase, laneFreq, lanePhase) {
    return { id: id, name: name, pal: pal, base: base, traveled: traveled, x: x, speed: 0, laneBase: laneBase, laneFreq: laneFreq, lanePhase: lanePhase, laneT: 0, bumpCd: 0, phase: lanePhase * 2 };
  }
  function resetRace() {
    var tk = G.track;
    G.traveled = 0; G.playerX = 0.32; G.speed = 0; G.meter = 0; G.boostTimer = 0; G.spinTimer = 0; G.spinDir = 1; G.padCd = 0;
    G.coins = 0; G.lapsDone = 0; G.cpCount = 0; G.raceTime = 0; G.raceTimeFinal = 0;
    G.steerVis = 0; G.camDepth = BASE_DEPTH; G.bgX = 0; G.shake = 0;
    G.countdownT = 0; G.cdStep = -1; G.finishT = 0; G.newRecord = false; G.finalRank = 1; G.standings = null;
    G.coinHits = 0; G.padHits = 0; G.bananaHits = 0; G.bumpHits = 0;
    particles.length = 0; confetti.length = 0;
    for (var i = 0; i < tk.allItems.length; i++) tk.allItems[i].alive = true;
    G.ais = [
      makeAI('crimson', '빨강 카트', 'crimson', 0.955, 650, -0.42, -0.38, 0.62, 0.4),
      makeAI('emerald', '초록 카트', 'emerald', 0.93, 420, 0.42, 0.36, 0.74, 2.1),
      makeAI('sunburst', '노랑 카트', 'sunburst', 0.905, 190, -0.40, -0.10, 0.88, 4.0)
    ];
  }

  function startRace(trackId) {
    if (!TRACKS[trackId]) trackId = 'park';
    G.track = TRACKS[trackId];
    G.selectedId = trackId;
    store.set('track', trackId);
    resetRace();
    G.state = 'countdown';
    el.hud.classList.remove('hidden');
    el.startScreen.classList.add('hidden');
    el.resultScreen.classList.add('hidden');
    el.countdown.classList.remove('show');
    input.left = false; input.right = false;
    Sound.resume();
    Sound.engineStart();
    updateHud(true);
  }

  function finishRace() {
    G.state = 'finishing';
    G.finishT = 0;
    G.raceTimeFinal = G.raceTime;
    popCount('FINISH!', 'go', 1.2);
    var list = [{ id: 'player', name: '내 카트', pal: 'player', traveled: G.traveled, isPlayer: true }];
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
    if (G.newRecord) store.set(key, { time: t, coins: G.coins });
    else if (G.coins > (prev.coins || 0)) store.set(key, { time: prev.time, coins: G.coins });

    Sound.engineStop();
    Sound.fanfare(G.finalRank);
    updateBestLabels();
  }

  function showResults() {
    G.state = 'results';
    el.hud.classList.add('hidden');
    var st = G.standings, rank = G.finalRank, tk = G.track;
    var titles = { 1: '우와! 1위! 🏆', 2: '2위! 아주 좋아요!', 3: '3위! 잘 달렸어요!', 4: '4위! 다음엔 더 빨리!' };
    el.resTitle.textContent = titles[rank];
    el.resTitle.className = 'result-title r' + rank;
    el.resTrack.textContent = tk.emoji + ' ' + tk.name;
    el.resTime.textContent = fmtTime(G.raceTimeFinal);
    el.resCoins.textContent = '★ ' + G.coins;
    el.resBest.textContent = fmtTime(G.bestTime);
    el.newRecord.classList.toggle('hidden', !G.newRecord);

    // podium order: 2nd, 1st, 3rd, 4th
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

  function backToTitle() {
    G.state = 'title';
    el.resultScreen.classList.add('hidden');
    el.hud.classList.add('hidden');
    el.startScreen.classList.remove('hidden');
    el.countdown.classList.remove('show');
    Sound.engineStop();
    G.attractTrack = TRACKS[G.selectedId];
    G.attractT = 0;
    G.attractPos = G.attractTrack.L * G.attractTrack.attractFrac;
    G.bgX = 0;
    refreshPreviews();
    updateBestLabels();
  }

  // ------------------------------------------------------------------
  // boost & items
  // ------------------------------------------------------------------
  function triggerBoost() {
    if (G.state !== 'racing') return;
    if (G.meter >= BOOST_COST && G.boostTimer <= 0.25) {
      G.meter -= BOOST_COST;
      G.boostTimer = Math.max(G.boostTimer, 1.45);
      G.speed = Math.max(G.speed, MAX_SPEED * 1.1);
      G.shake = Math.max(G.shake, 4);
      Sound.boost();
      var m = heroMetrics(VIEW.w, VIEW.h);
      sparkleBurst(m.cx - m.kw * 0.1, m.by - m.kh * 0.1, ['#9FE0FF', '#FFFFFF', '#FFD23F', '#4FB7FF'], 16, 900);
      sparkleBurst(m.cx + m.kw * 0.1, m.by - m.kh * 0.1, ['#9FE0FF', '#FFFFFF', '#FFD23F', '#4FB7FF'], 16, 900);
    } else if (G.meter < BOOST_COST) {
      el.boostWrap.classList.remove('deny'); void el.boostWrap.offsetWidth; el.boostWrap.classList.add('deny');
      Sound.deny();
    }
  }
  function padBoost() {
    G.boostTimer = Math.max(G.boostTimer, 1.5);
    G.speed = Math.max(G.speed, MAX_SPEED * 1.08);
    G.meter = Math.min(100, G.meter + PAD_METER);
    G.padCd = 0.9; G.padHits++;
    G.shake = Math.max(G.shake, 5);
    Sound.boost();
    var m = heroMetrics(VIEW.w, VIEW.h);
    sparkleBurst(m.cx, m.by - m.kh * 0.15, ['#FFD23F', '#FF8A3D', '#4FE36B', '#3EC9FF', '#FF4D6D'],
      18, 1000);
  }
  function collectCoin(it) {
    it.alive = false;
    G.coins++; G.meter = Math.min(100, G.meter + COIN_METER); G.coinHits++;
    Sound.coin();
    if (it.sx || it.sy) sparkleBurst(it.sx, it.sy, ['#FFE066', '#FFFFFF', '#FFD23F'], 10, 480);
    else { var m = heroMetrics(VIEW.w, VIEW.h); sparkleBurst(m.cx, m.by - m.kh * 0.7, ['#FFE066', '#FFFFFF', '#FFD23F'], 10, 480); }
  }
  function hitBanana(it) {
    it.alive = false;
    G.spinTimer = SPIN_DUR; G.spinDir = (G.playerX >= it.x) ? 1 : -1;
    G.speed *= 0.62; G.shake = 12; G.bananaHits++;
    Sound.banana();
    var m = heroMetrics(VIEW.w, VIEW.h);
    sparkleBurst(m.cx, m.by - m.kh * 0.35, ['#FFE066', '#FFD23F', '#FFF3AE'], 12, 620);
  }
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
    var rate = MAX_SPEED * 0.85;
    if (ai.speed < target) ai.speed = Math.min(target, ai.speed + rate * dt);
    else ai.speed = Math.max(target, ai.speed - rate * dt);
    ai.traveled += ai.speed * dt;
    ai.laneT += dt;
    var tx = ai.laneBase + Math.sin(ai.laneT * ai.laneFreq + ai.lanePhase) * 0.26 - curve * 0.045;
    var dz = ai.traveled - G.traveled;
    if (Math.abs(dz) < 440 && Math.abs(G.playerX - tx) < 0.44) tx = G.playerX + (tx >= G.playerX ? 1 : -1) * 0.48;
    tx = clamp(tx, -0.82, 0.82);
    ai.x += (tx - ai.x) * Math.min(1, dt * 2.1);
    if (ai.bumpCd > 0) ai.bumpCd -= dt;
  }

  // ------------------------------------------------------------------
  // main update (fixed step)
  // ------------------------------------------------------------------
  var engineTick = 0;
  function update(dt) {
    G.tAnim += dt; G.frameNo++;
    G.shake = Math.max(0, G.shake - dt * 28);
    if (G.padCd > 0) G.padCd -= dt;

    if (G.state === 'title') {
      G.attractT += dt;
      var tkA = G.attractTrack, LA = tkA.L;
      var camPosA = (G.attractPos + G.attractT * MAX_SPEED * 0.40) % LA;
      var kzA = (camPosA + PLAYER_Z) % LA;
      var segA = tkA.segs[Math.floor(kzA / SEG_LEN) % tkA.N];
      G.bgX -= segA.curve * 0.40 * dt * 150;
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
          popCount('출발!', 'go', 0.95); Sound.go();
          G.state = 'racing'; G.raceTime = 0; G.speed = MAX_SPEED * 0.22;
        }
      }
      updateParticles(dt);
      return;
    }
    if (G.state === 'racing') {
      G.raceTime += dt;
      if (G.boostTimer > 0) G.boostTimer -= dt;
      if (G.spinTimer > 0) G.spinTimer -= dt;

      var steer = 0;
      if (input.left) steer -= 1;
      if (input.right) steer += 1;
      if (Math.abs(steer) < 0.05 && Tilt.status() === 'on') steer = Tilt.value();
      G.steerVis += (steer - G.steerVis) * Math.min(1, dt * 12);

      var tk = G.track, L = tk.L, N = tk.N;
      var kartZ = (((L - START_BACK + G.traveled) % L) + L) % L;
      var pSeg = tk.segs[Math.floor(kartZ / SEG_LEN) % N];
      var speedPct = G.speed / MAX_SPEED;
      var dx = dt * 2.1 * speedPct;
      var spinning = G.spinTimer > 0;
      G.playerX += steer * dx * (spinning ? 0.35 : 1);
      G.playerX -= dx * speedPct * pSeg.curve * CENTRIFUGAL;
      G.playerX = clamp(G.playerX, -1.9, 1.9);

      var offroad = Math.abs(G.playerX) > 1.02;
      var top = MAX_SPEED * (G.boostTimer > 0 ? BOOST_MULT : 1) * (spinning ? 0.5 : 1) * (offroad ? OFFROAD_FACTOR : 1);
      if (G.speed < top) G.speed = Math.min(top, G.speed + (G.boostTimer > 0 ? ACCEL * 2.0 : ACCEL) * dt);
      else G.speed = Math.max(top, G.speed - DECEL_RATE * dt);

      if (offroad) G.shake = Math.max(G.shake, 2.6);
      else if (Math.abs(G.playerX) > 0.92) G.shake = Math.max(G.shake, 1.1);

      var prevTraveled = G.traveled;
      G.traveled += G.speed * dt;
      G.bgX -= pSeg.curve * speedPct * dt * 140;

      // ---- checkpoints & laps (s = distance since the start line = traveled + START_BACK)
      var sPrev = prevTraveled + START_BACK, sNow = G.traveled + START_BACK;
      var fPrev = (sPrev % L) / L, fNow = (sNow % L) / L;
      if (sNow % L < sPrev % L) {
        if (G.cpCount >= 2) {
          G.lapsDone++;
          G.cpCount = 0;
          for (var ri = 0; ri < tk.allItems.length; ri++) tk.allItems[ri].alive = true;
          Sound.lap();
          if (G.lapsDone >= 3) { finishRace(); return; }
          popCount(G.lapsDone === 2 ? '마지막 바퀴!' : (G.lapsDone + 1) + '바퀴째!', 'msg', 1.25);
        } else {
          G.cpCount = 0;
        }
      } else {
        if (G.cpCount === 0 && fNow >= 0.33) G.cpCount = 1;
        if (G.cpCount === 1 && fNow >= 0.66) G.cpCount = 2;
      }

      // ---- items & boost pads near the kart
      var pIdx = Math.floor(kartZ / SEG_LEN) % N;
      for (var d = -1; d <= 1; d++) {
        var seg = tk.segs[(pIdx + d + N) % N];
        if (seg.boost && G.padCd <= 0 && Math.abs(G.playerX) < 0.78) padBoost();
        for (var ii = 0; ii < seg.items.length; ii++) {
          var it = seg.items[ii];
          if (!it.alive) continue;
          var dz = wrapDelta(it.z - kartZ, L);
          if (dz < -160 || dz > 160) continue;
          if (it.type === 'coin') { if (Math.abs(it.x - G.playerX) < 0.27) collectCoin(it); }
          else if (Math.abs(it.x - G.playerX) < 0.25) hitBanana(it);
        }
      }

      // ---- AIs
      for (var a = 0; a < G.ais.length; a++) {
        var ai = G.ais[a];
        updateAI(ai, dt);
        var adz = ai.traveled - G.traveled;
        if (Math.abs(adz) < 240 && Math.abs(ai.x - G.playerX) < 0.30 && ai.bumpCd <= 0 && G.spinTimer <= 0) {
          var dir = G.playerX >= ai.x ? 1 : -1;
          G.playerX = clamp(G.playerX + dir * 0.06, -1.9, 1.9);
          ai.x = clamp(ai.x - dir * 0.06, -0.9, 0.9);
          ai.bumpCd = 0.6;
          G.speed *= 0.965; G.shake = Math.max(G.shake, 6); G.bumpHits++;
          Sound.bump();
        }
      }

      // ---- dust / smoke particles
      var m = heroMetrics(VIEW.w, VIEW.h);
      if (G.boostTimer > 0) {
        for (var fi = 0; fi < 2; fi++) {
          var fx = m.cx + (fi === 0 ? -0.1 : 0.1) * m.kw, fy = m.by - 0.05 * m.kh;
          emit({ kind: 'spark', x: fx + (Math.random() - 0.5) * 14, y: fy, vx: (Math.random() - 0.5) * 130, vy: 220 + Math.random() * 260, g: 0, drag: 0.96, life: 0.3 + Math.random() * 0.3, max: 0.6, size: 3 + Math.random() * 5, col: fi ? '#FFC24A' : '#9FE0FF' });
        }
      }
      if (offroad && G.speed > MAX_SPEED * 0.15 && Math.random() < 0.55) {
        emit({ kind: 'smoke', x: m.cx + (Math.random() - 0.5) * m.kw * 0.8, y: m.by - 4, vx: (Math.random() - 0.5) * 120, vy: 60 + Math.random() * 140, g: -80, drag: 0.97, life: 0.5 + Math.random() * 0.3, max: 0.8, size: 10 + Math.random() * 12, col: '#E9D9A8' });
      }
      if (Math.abs(G.steerVis) > 0.82 && speedPct > 0.72 && !spinning && Math.random() < 0.5) {
        var wx = m.cx + (G.steerVis > 0 ? -1 : 1) * m.kw * 0.30;
        emit({ kind: 'smoke', x: wx + (Math.random() - 0.5) * 12, y: m.by - m.kh * 0.1, vx: (Math.random() - 0.5) * 60, vy: 50 + Math.random() * 80, g: -50, drag: 0.97, life: 0.4 + Math.random() * 0.25, max: 0.65, size: 9 + Math.random() * 9, col: '#FFFFFF' });
      }
      if (!offroad && Math.abs(G.playerX) > 0.93 && speedPct > 0.5 && Math.random() < 0.3) {
        emit({ kind: 'spark', x: m.cx + (G.playerX > 0 ? 1 : -1) * m.kw * 0.36, y: m.by - 8, vx: -G.playerX * 140 + (Math.random() - 0.5) * 90, vy: -80 - Math.random() * 120, g: 420, drag: 0.99, life: 0.25 + Math.random() * 0.2, max: 0.45, size: 3 + Math.random() * 3, col: '#FFE066' });
      }

      // camera depth (FOV kick while boosting)
      var targetDepth = G.boostTimer > 0 ? BOOST_DEPTH : BASE_DEPTH;
      G.camDepth += (targetDepth - G.camDepth) * Math.min(1, dt * 6);

      // engine hum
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
      G.steerVis += (0 - G.steerVis) * Math.min(1, dt * 6);
      G.camDepth += (BASE_DEPTH - G.camDepth) * Math.min(1, dt * 5);
      for (var b = 0; b < G.ais.length; b++) { G.ais[b].traveled += G.ais[b].speed * dt * Math.max(0, 1 - G.finishT * 0.7); }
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
    p.screen.w = Math.round(scale * ROAD_WIDTH * unitX);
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
    var cols = ['#FF4D6D', '#FF8A3D', '#FFD23F', '#4FE36B', '#3EC9FF', '#7C7CFF'];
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
  function drawSky(g, w, h, sc, th) {
    var hy = sc.horizonY, t = sc.t, bg = sc.bgX;
    var grad = g.createLinearGradient(0, 0, 0, hy);
    grad.addColorStop(0, th.skyTop); grad.addColorStop(0.62, th.skyMid); grad.addColorStop(1, th.skyLow);
    g.fillStyle = grad; g.fillRect(0, 0, w, hy + 2);

    if (th.kind === 'park') {
      var sx = w * 0.80 - ((bg * 0.03) % (w * 0.06)), sy = hy * 0.28;
      var sg = g.createRadialGradient(sx, sy, 4, sx, sy, w * 0.17);
      sg.addColorStop(0, 'rgba(255,250,210,.98)'); sg.addColorStop(0.24, 'rgba(255,244,170,.6)'); sg.addColorStop(1, 'rgba(255,240,150,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, w * 0.17, 0, 6.3); g.fill();
      g.fillStyle = '#FFF8CF'; g.beginPath(); g.arc(sx, sy, w * 0.034, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      hillLayer(g, w, hy, th.hillFar, h * 0.05, h * 0.07, 0.0026, bg * 0.18 + 200);
      hillLayer(g, w, hy, th.hillMid, h * 0.018, h * 0.045, 0.0040, bg * 0.3 + 900);
    } else if (th.kind === 'coast') {
      var sx2 = w * 0.20 - ((bg * 0.02) % (w * 0.05)), sy2 = hy * 0.32;
      var sg2 = g.createRadialGradient(sx2, sy2, 4, sx2, sy2, w * 0.15);
      sg2.addColorStop(0, 'rgba(255,252,220,.98)'); sg2.addColorStop(0.25, 'rgba(255,244,170,.58)'); sg2.addColorStop(1, 'rgba(255,240,150,0)');
      g.fillStyle = sg2; g.beginPath(); g.arc(sx2, sy2, w * 0.15, 0, 6.3); g.fill();
      g.fillStyle = '#FFF8CF'; g.beginPath(); g.arc(sx2, sy2, w * 0.036, 0, 6.3); g.fill();
      drawClouds(g, w, hy, t, bg, th);
      // sea band
      var seaH = Math.max(26, h * 0.085), seaTop = hy - seaH;
      var seaG = g.createLinearGradient(0, seaTop, 0, hy + 2);
      seaG.addColorStop(0, '#8AE9FB'); seaG.addColorStop(0.3, '#27C0E8'); seaG.addColorStop(1, '#0B8EC0');
      g.fillStyle = seaG; g.fillRect(0, seaTop, w, seaH + 2);
      // islands
      function island(ix, iw, ih, col) {
        g.fillStyle = col; g.beginPath(); g.moveTo(ix - iw, seaTop + 1);
        g.quadraticCurveTo(ix - iw * 0.5, seaTop - ih, ix, seaTop - ih * 0.72);
        g.quadraticCurveTo(ix + iw * 0.45, seaTop - ih * 1.05, ix + iw, seaTop + 1);
        g.closePath(); g.fill();
      }
      island(w * 0.18 - ((bg * 0.04) % (w * 0.1) + w * 0.1) % (w * 0.1), w * 0.09, h * 0.04, th.islandFar);
      island(w * 0.62 - ((bg * 0.05) % (w * 0.1) + w * 0.1) % (w * 0.1), w * 0.13, h * 0.055, th.islandMid);
      island(w * 0.88 - ((bg * 0.035) % (w * 0.08) + w * 0.08) % (w * 0.08), w * 0.07, h * 0.032, th.islandFar);
      // sparkles
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineCap = 'round'; g.lineWidth = Math.max(1, w * 0.0014);
      for (var i = 0; i < 30; i++) {
        var px = (((i * 173.3 + t * 16 + bg * 0.25) % (w + 60)) + (w + 60)) % (w + 60) - 30;
        var py = seaTop + 4 + ((i * 37) % (seaH - 6));
        var len = w * 0.010 * (0.7 + 0.7 * Math.sin(t * 3 + i * 1.7));
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.abs(len) + 3, py); g.stroke();
      }
    } else {
      // rainbow star road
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
    }
  }

  // ---- road segment ----
  function drawSegment(g, w, seg, th, t) {
    var p1 = seg.p1.screen, p2 = seg.p2.screen;
    var y1 = p1.y, y2 = p2.y;
    if (y1 <= y2) return;
    var x1 = p1.x, x2 = p2.x, w1 = p1.w, w2 = p2.w;
    var alt = (Math.floor(seg.index / RUMBLE_LEN) & 1) === 0;

    // ground
    g.fillStyle = alt ? th.groundA : th.groundB;
    g.fillRect(0, y2, w, y1 - y2 + 1);

    // curbs (red/white or rainbow)
    var curbCol;
    if (th.kind === 'rainbow') curbCol = RAINBOW[((seg.index + Math.floor(t * 9)) % RAINBOW.length + RAINBOW.length) % RAINBOW.length];
    else curbCol = alt ? th.curbA : th.curbB;
    quad(g, x1 - w1 * 1.15, y1, x1 + w1 * 1.15, y1, x2 + w2 * 1.15, y2, x2 - w2 * 1.15, y2, curbCol);

    // asphalt
    quad(g, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? th.roadA : th.roadB);

    // subtle white edge lines
    if (w1 > 8) {
      var ew1 = Math.max(0.5, w1 * 0.02), ew2 = Math.max(0.5, w2 * 0.02);
      quad(g, x1 - w1 + ew1, y1, x1 - w1 + ew1 * 2.4, y1, x2 - w2 + ew2 * 2.4, y2, x2 - w2 + ew2, y2, 'rgba(255,255,255,.55)');
      quad(g, x1 + w1 - ew1 * 2.4, y1, x1 + w1 - ew1, y1, x2 + w2 - ew2, y2, x2 + w2 - ew2 * 2.4, y2, 'rgba(255,255,255,.55)');
    }

    // lane dashes
    if (alt) {
      var lw1 = Math.max(0.55, w1 * 0.02), lw2 = Math.max(0.55, w2 * 0.02);
      for (var i = 1; i < LANES; i++) {
        var r = -1 + (2 * i) / LANES;
        quad(g, x1 + r * w1 - lw1, y1, x1 + r * w1 + lw1, y1, x2 + r * w2 + lw2, y2, x2 + r * w2 - lw2, y2, th.lane);
      }
    }

    // checkered start/finish line
    if (seg.checker) {
      var cols = 12, rows = 2;
      for (var rr2 = 0; rr2 < rows; rr2++) for (var cc = 0; cc < cols; cc++) {
        var v0 = rr2 / rows, v1 = (rr2 + 1) / rows, u0 = cc / cols, u1 = (cc + 1) / cols;
        var A = bil(u0, v0, x1, y1, w1, x2, y2, w2), B = bil(u1, v0, x1, y1, w1, x2, y2, w2),
          C = bil(u1, v1, x1, y1, w1, x2, y2, w2), D = bil(u0, v1, x1, y1, w1, x2, y2, w2);
        quad(g, A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1], ((rr2 + cc) & 1) ? '#FFFFFF' : '#151A28');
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
    // posts
    var postG = g.createLinearGradient(0, topY, 0, baseY);
    postG.addColorStop(0, '#F2F5FA'); postG.addColorStop(1, '#98A3BA');
    g.fillStyle = postG;
    g.fillRect(xL - postW / 2, topY, postW, AH);
    g.fillRect(xR - postW / 2, topY, postW, AH);
    g.strokeStyle = 'rgba(10,16,40,.5)'; g.lineWidth = Math.max(1, postW * 0.12);
    g.strokeRect(xL - postW / 2, topY, postW, AH); g.strokeRect(xR - postW / 2, topY, postW, AH);
    // red base socks
    g.fillStyle = '#FF3B30';
    g.fillRect(xL - postW / 2, baseY - AH * 0.16, postW, AH * 0.16);
    g.fillRect(xR - postW / 2, baseY - AH * 0.16, postW, AH * 0.16);

    // banner (checker)
    var bh = AH * 0.42;
    var cols = 18, rows = 2, cw = (xR - xL) / cols, chh = bh / rows;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      g.fillStyle = ((r + c) & 1) ? '#FFFFFF' : '#141926';
      g.fillRect(xL + c * cw, topY + r * chh, cw + 0.6, chh + 0.6);
    }
    // top & bottom beams
    g.fillStyle = '#FF3B30';
    g.fillRect(xL - postW * 0.7, topY - bh * 0.18, (xR - xL) + postW * 1.4, bh * 0.22);
    g.fillRect(xL - postW * 0.7, topY + bh - 2, (xR - xL) + postW * 1.4, bh * 0.12);
    // center label plate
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
    var destW = (worldW / ROAD_WIDTH) * halfRoadPx;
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
    var destW0 = (COIN_W / ROAD_WIDTH) * p1.w;
    if (destW0 < 1.5 || destW0 > VIEW.w * 0.22) return;
    var destH = destW0;
    var bob = Math.sin(t * 3 + it.phase) * destH * 0.10;
    var spin = Math.abs(Math.cos(t * 3.4 + it.phase));
    var destW = Math.max(destW0 * 0.16, destW0 * (0.24 + 0.76 * spin));
    var baseY = p1.y;
    var cy = baseY - destH * 0.86 - bob;
    it.sx = cx; it.sy = cy; it.sw = destW0;
    // shadow on the road
    g.fillStyle = 'rgba(0,0,0,.24)';
    g.beginPath(); g.ellipse(cx, baseY, destW0 * 0.30, destW0 * 0.085, 0, 0, 6.3); g.fill();
    // clip against hills
    var top = cy - destH / 2, bot = cy + destH / 2;
    if (clipY && clipY < bot) { if (clipY <= top) return; g.save(); g.beginPath(); g.rect(0, 0, VIEW.w, clipY); g.clip(); }
    g.drawImage(SPR.coin, cx - destW / 2, cy - destH / 2, destW, destH);
    if (clipY && clipY < bot) g.restore();
  }
  function drawBanana(g, p1, cx, it, t, clipY) {
    var destW = (BANANA_W / ROAD_WIDTH) * p1.w;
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
  function drawRival(g, r, seg, pct) {
    var a = seg.p1.screen, b = seg.p2.screen;
    var sx = lerp(a.x, b.x, pct), sy = lerp(a.y, b.y, pct), sw = lerp(a.w, b.w, pct);
    if (sw <= 0.6) return;
    var img = r.sprite;
    var destW = (KART_W / ROAD_WIDTH) * sw;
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
    g.drawImage(img, 0, 0, img.width, img.height * (1 - clipH / destH), -destW / 2, -destH, destW, destH - clipH);
    g.restore();
  }

  // ---- hero kart & fx ----
  function heroMetrics(w, h) {
    var narrow = w < 620 && h > w;
    var kw = narrow ? clamp(w * 0.36, 118, 220) : clamp(Math.min(w * 0.27, h * 0.40), 150, 360);
    var sprite = SPR.karts.player;
    var kh = kw * (sprite.height / sprite.width);
    var by = narrow ? h - clamp(h * 0.15, 104, 136) : h - Math.max(8, h * 0.03) - kh * 0.05;
    return { kw: kw, kh: kh, cx: w / 2, by: by, sprite: sprite };
  }
  function drawExhaustFlames(g, kw, kh) {
    for (var s = 0; s < 2; s++) {
      var fx = (s === 0 ? -0.1 : 0.1) * kw, fy = kh * 0.43;
      var len = kh * (0.2 + Math.random() * 0.18);
      var fw = kw * 0.06;
      var lg = g.createLinearGradient(0, fy, 0, fy + len);
      lg.addColorStop(0, 'rgba(255,255,255,.96)'); lg.addColorStop(0.22, 'rgba(255,214,80,.96)'); lg.addColorStop(0.58, 'rgba(255,110,20,.82)'); lg.addColorStop(1, 'rgba(255,60,0,0)');
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(fx - fw, fy);
      g.quadraticCurveTo(fx - fw * 0.55, fy + len * 0.6, fx + (Math.random() - 0.5) * fw, fy + len);
      g.quadraticCurveTo(fx + fw * 0.55, fy + len * 0.6, fx + fw, fy);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(170,228,255,.92)';
      g.beginPath(); g.ellipse(fx, fy + len * 0.17, fw * 0.44, len * 0.2, 0, 0, 6.3); g.fill();
    }
  }
  function drawHero(g, w, h, t) {
    var m = heroMetrics(w, h);
    var rot = G.steerVis * 0.055;
    var ox = G.steerVis * w * 0.010;
    if (G.spinTimer > 0) {
      var prog = 1 - G.spinTimer / SPIN_DUR;
      rot += prog * Math.PI * 2 * G.spinDir;
      ox += Math.sin(prog * Math.PI) * w * 0.02 * G.spinDir;
    }
    var moving = G.state === 'racing' || G.state === 'finishing';
    var bounce = moving ? Math.sin(t * 36) * 1.4 * (0.3 + clamp(G.speed / MAX_SPEED, 0, 1.4)) : Math.sin(t * 2.2) * 1.2;
    g.save();
    g.translate(m.cx + ox, m.by - m.kh / 2 + bounce);
    g.rotate(rot);
    g.drawImage(m.sprite, -m.kw / 2, -m.kh / 2, m.kw, m.kh);
    if (G.boostTimer > 0 && (G.state === 'racing' || G.state === 'finishing')) drawExhaustFlames(g, m.kw, m.kh);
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
    // blue edge glow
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
      project(seg.p1, sc.playerX * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ, sc.camDepth, w, horizonY, unitX, unitY);
      project(seg.p2, sc.playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ, sc.camDepth, w, horizonY, unitX, unitY);
      x += dx; dx += seg.curve;
      if (seg.p1.camera.z <= sc.camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      drawSegment(g, w, seg, th, sc.t);
      maxy = seg.p2.screen.y;
    }

    // horizon haze
    var hz = g.createLinearGradient(0, horizonY - 2, 0, horizonY + h * 0.13);
    hz.addColorStop(0, hexA(th.haze, 0.58)); hz.addColorStop(0.45, hexA(th.haze, 0.2)); hz.addColorStop(1, hexA(th.haze, 0));
    g.fillStyle = hz; g.fillRect(0, horizonY - 2, w, h * 0.13 + 2);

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
    }
  }

  // ------------------------------------------------------------------
  // scenes
  // ------------------------------------------------------------------
  function makeRaceScene(t) {
    var tk = G.track, L = tk.L;
    var kartZ = (((L - START_BACK + G.traveled) % L) + L) % L;
    var camPos = (((kartZ - PLAYER_Z) % L) + L) % L;
    var rivals = [];
    if (G.ais) {
      for (var i = 0; i < G.ais.length; i++) {
        var ai = G.ais[i];
        var delta = ai.traveled - G.traveled;
        if (delta < 700 || delta > DRAW_DISTANCE * SEG_LEN * 0.96) continue;
        rivals.push({ z: ((((L - START_BACK + ai.traveled) % L) + L) % L), delta: delta, x: ai.x, sprite: SPR.karts[ai.pal], lean: 0 });
      }
    }
    return { track: tk, camPos: camPos, kartZ: kartZ, playerX: G.playerX, camDepth: G.camDepth, horizonY: VIEW.horizonY, unitY: VIEW.unitY, t: t, bgX: G.bgX, rivals: rivals };
  }
  function makeAttractScene(t) {
    var tk = G.attractTrack, L = tk.L;
    var camPos = (G.attractPos + G.attractT * MAX_SPEED * 0.40) % L;
    var kartZ = (camPos + PLAYER_Z) % L;
    var playerX = Math.sin(G.attractT * 0.55) * 0.42;
    var rivals = [];
    var ids = ['crimson', 'emerald', 'sunburst'];
    for (var i = 0; i < 3; i++) {
      var delta = 2600 + i * 1500 + Math.sin(G.attractT * 0.3 + i) * 900;
      rivals.push({ z: (kartZ + delta) % L, delta: delta, x: [-0.35, 0.38, 0.05][i] + Math.sin(G.attractT * 0.8 + i) * 0.12, sprite: SPR.karts[ids[i]], lean: 0 });
    }
    return { track: tk, camPos: camPos, kartZ: kartZ, playerX: playerX, camDepth: BASE_DEPTH, horizonY: VIEW.horizonY, unitY: VIEW.unitY, t: t, bgX: G.bgX, rivals: rivals };
  }

  function draw(t) {
    var w = VIEW.w, h = VIEW.h;
    ctx.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
    if (G.state === 'title') {
      renderScene(ctx, w, h, makeAttractScene(t));
      return;
    }
    var sc = makeRaceScene(t);
    ctx.save();
    if (G.shake > 0.05) ctx.translate((Math.random() - 0.5) * G.shake * 2, (Math.random() - 0.5) * G.shake * 2);
    renderScene(ctx, w, h, sc);
    ctx.restore();
    if (G.boostTimer > 0 && (G.state === 'racing' || G.state === 'finishing')) drawSpeedLines(ctx, w, h, sc.horizonY, clamp(G.boostTimer / 0.35, 0, 1));
    drawHero(ctx, w, h, t);
    drawParticles(ctx);
    if (G.state === 'results') drawConfetti(ctx);
  }

  // ------------------------------------------------------------------
  // HUD
  // ------------------------------------------------------------------
  var hudCache = { rank: -1, lap: -1, coins: -1, speed: -1, ready: null, boosting: null };
  function computeRank() {
    var r = 1;
    for (var i = 0; i < G.ais.length; i++) if (G.ais[i].traveled > G.traveled) r++;
    return r;
  }
  function updateHud(force) {
    if (G.state === 'title') return;
    var tk = G.track, L = tk.L;
    var rank = computeRank();
    if (force || rank !== hudCache.rank) {
      hudCache.rank = rank;
      el.rankNum.textContent = rank;
      el.rankChip.className = 'chip rank-chip r' + rank;
    }
    var s = G.traveled + START_BACK;
    var lap = Math.min(3, Math.floor(s / L) + 1);
    if (force || lap !== hudCache.lap) { hudCache.lap = lap; el.lapNow.textContent = lap; }
    if (force || G.coins !== hudCache.coins) { hudCache.coins = G.coins; el.coinCount.textContent = G.coins; }
    var kmh = Math.round(clamp(G.speed / MAX_SPEED, 0, 1.5) * 160);
    if (force || kmh !== hudCache.speed) { hudCache.speed = kmh; el.speedNum.textContent = kmh; }
    var pct = Math.round(clamp(G.meter, 0, 100));
    if (force || pct !== hudCache.pct) { hudCache.pct = pct; el.boostWrap.style.setProperty('--pct', pct + '%'); }
    var ready = G.meter >= BOOST_COST && G.boostTimer <= 0.25;
    if (force || ready !== hudCache.ready) { hudCache.ready = ready; el.boostWrap.classList.toggle('ready', ready); }
    var boosting = G.boostTimer > 0;
    if (force || boosting !== hudCache.boosting) { hudCache.boosting = boosting; el.boostWrap.classList.toggle('boosting', boosting); }
  }

  // ------------------------------------------------------------------
  // start screen cards & previews
  // ------------------------------------------------------------------
  function bestLabel(id) {
    var b = store.get('best.' + id, null);
    return b ? '최고 기록 ' + fmtTime(b.time) : '아직 기록이 없어요';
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
  function buildTrackCards() {
    el.trackCards.innerHTML = '';
    TRACK_LIST.forEach(function (tr) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-card' + (tr.id === G.selectedId ? ' sel' : '');
      btn.dataset.track = tr.id;
      btn.setAttribute('aria-pressed', tr.id === G.selectedId ? 'true' : 'false');
      btn.innerHTML =
        '<span class="tc-media"><canvas class="tc-canvas" width="480" height="270"></canvas><span class="tc-badge">' + tr.level + '</span><span class="tc-check">✓</span></span>' +
        '<span class="tc-body"><span class="tc-name"><span class="tc-emoji">' + tr.emoji + '</span>' + tr.name + '</span>' +
        '<span class="tc-desc">' + tr.desc + '</span><span class="tc-best" id="best-' + tr.id + '"></span></span>';
      btn.addEventListener('click', function () { selectTrack(tr.id); });
      el.trackCards.appendChild(btn);
    });
    updateBestLabels();
  }
  function selectTrack(id) {
    if (!TRACKS[id]) return;
    G.selectedId = id;
    store.set('track', id);
    var cards = el.trackCards.querySelectorAll('.track-card');
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].dataset.track === id;
      cards[i].classList.toggle('sel', on);
      cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (G.state === 'title') {
      G.attractTrack = TRACKS[id];
      G.attractT = 0;
      G.attractPos = G.attractTrack.L * G.attractTrack.attractFrac;
      G.bgX = 0;
    }
  }
  function renderPreview(tr) {
    var host = el.trackCards.querySelector('.track-card[data-track="' + tr.id + '"] .tc-canvas');
    if (!host) return;
    var g = host.getContext('2d');
    var w = host.width, h = host.height;
    var camPos = (((tr.L * tr.previewFrac) % tr.L) + tr.L) % tr.L;
    var PZ = PLAYER_Z;
    var sc = {
      track: tr, camPos: camPos, kartZ: (camPos + PZ) % tr.L, playerX: tr.previewX, camDepth: BASE_DEPTH,
      horizonY: h * 0.40, unitY: w * 0.31, t: 4.0, bgX: 0,
      rivals: [
        { z: (camPos + PZ + 2400) % tr.L, delta: 2400, x: -0.3, sprite: SPR.karts.crimson, lean: 0 },
        { z: (camPos + PZ + 3900) % tr.L, delta: 3900, x: 0.3, sprite: SPR.karts.emerald, lean: 0 }
      ]
    };
    renderScene(g, w, h, sc);
  }
  function refreshPreviews() {
    requestAnimationFrame(function () { TRACK_LIST.forEach(renderPreview); });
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
  el.startBtn.addEventListener('click', function () { Sound.resume(); startRace(G.selectedId); });
  el.againBtn.addEventListener('click', function () { Sound.resume(); startRace(G.track.id); });
  el.toTracksBtn.addEventListener('click', function () { backToTitle(); });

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
    G.attractTrack = TRACKS[G.selectedId] || TRACK_LIST[0];
    G.attractPos = G.attractTrack.L * G.attractTrack.attractFrac;
    buildTrackCards();
    refreshMuteIcon();
    updateTiltUI();
    refreshPreviews();
    requestAnimationFrame(function (now) { lastTime = now; requestAnimationFrame(frame); });
  }

  // ------------------------------------------------------------------
  // debug hooks (used by automated checks)
  // ------------------------------------------------------------------
  window.__kartDebug = {
    status: function () {
      var tk = G.track || G.attractTrack;
      return {
        state: G.state, track: G.track ? G.track.id : null, lap: Math.min(3, Math.floor((G.traveled + START_BACK) / tk.L) + 1), rank: G.track ? computeRank() : 0,
        coins: G.coins, meter: G.meter, speedPct: G.speed / MAX_SPEED, traveled: G.traveled, lapLen: tk.L,
        boostTimer: G.boostTimer, spinTimer: G.spinTimer, playerX: G.playerX, raceTime: G.raceTime,
        tilts: Tilt.status(), tiltValue: Tilt.value(), angle: Tilt.angle(),
        coinHits: G.coinHits, padHits: G.padHits, bananaHits: G.bananaHits, bumpHits: G.bumpHits,
        lapsDone: G.lapsDone, cpCount: G.cpCount, finalRank: G.finalRank, ais: (G.ais || []).map(function (a) { return { id: a.id, traveled: a.traveled, x: a.x }; }),
        trackLen: TRACK_LIST.map(function (t) { return { id: t.id, N: t.N, L: t.L }; })
      };
    },
    warp: function (v) { G.traveled = v; },
    addMeter: function (v) { G.meter = clamp(G.meter + v, 0, 100); },
    setX: function (x) { G.playerX = x; },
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
        for (var i = 0; i < seg.items.length; i++) {
          var it = seg.items[i];
          if (!it.alive) continue;
          out.push({ type: it.type, idx: k, dz: dzBase, x: it.x });
        }
      }
      out.sort(function (a, b) { return a.dz - b.dz; });
      return out;
    },
    hp: function () { return { w: VIEW.w, h: VIEW.h, horizonY: VIEW.horizonY, unitY: VIEW.unitY, startBack: START_BACK, ver: 'v4', archW: (function () { var tk = G.track || G.attractTrack; return tk ? tk.segs[0].p1.screen.w : 0; })() }; },
    tiltMap: function (beta, gamma, angle) { return tiltSteerRaw(beta, gamma, angle); },
    best: function (id) { return store.get('best.' + id, null); }
  };

  init();
})();
