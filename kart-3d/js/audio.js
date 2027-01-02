/* ============================================================
   kart-3d-full — audio.js
   Web Audio 경쾌한 효과음 (외부 파일 0) · 음소거 지원
============================================================ */
(function () {
  'use strict';
  const A = (window.KAUDIO = {});
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  let engine = null;

  try { muted = localStorage.getItem('kart3d.mute') === '1'; } catch (e) { muted = false; }

  A.hasCtx = function () { return !!ctx; };
  A.init = function () {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 1.2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  };
  A.resume = function () {
    A.init();
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* */ } }
  };
  A.isMuted = function () { return muted; };
  A.setMuted = function (m) {
    muted = !!m;
    try { localStorage.setItem('kart3d.mute', muted ? '1' : '0'); } catch (e) { /* */ }
    if (master) master.gain.value = muted ? 0 : 0.55;
  };
  A.toggleMute = function () { A.setMuted(!muted); return muted; };

  function tone(freq, dur, o) {
    if (!ctx) return;
    o = o || {};
    const t0 = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
    const v = (o.vol == null ? 0.22 : o.vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  function noise(dur, o) {
    if (!ctx || !noiseBuf) return;
    o = o || {};
    const t0 = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.ftype || 'lowpass';
    f.frequency.setValueAtTime(o.f || 800, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + dur);
    f.Q.value = o.q == null ? 0.8 : o.q;
    const g = ctx.createGain();
    const v = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  A.beepCount = function (n) {
    if (n > 0) tone(440, 0.16, { type: 'square', vol: 0.18 });
    else tone(880, 0.55, { type: 'square', vol: 0.22 });
  };
  A.coin = function () {
    tone(988, 0.07, { type: 'triangle', vol: 0.18 });
    tone(1319, 0.13, { type: 'triangle', vol: 0.18, when: 0.06 });
  };
  A.itemGet = function () {
    [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.11, { type: 'square', vol: 0.13, when: i * 0.055 }); });
  };
  A.itemUse = function () {
    tone(392, 0.1, { type: 'sawtooth', vol: 0.15, to: 784 });
    noise(0.25, { f: 2500, to: 300, vol: 0.18, when: 0.02 });
  };
  A.boost = function () {
    noise(0.5, { f: 500, to: 3000, vol: 0.2, ftype: 'bandpass', q: 0.7 });
    tone(220, 0.5, { type: 'sawtooth', vol: 0.12, to: 660 });
  };
  A.driftStage = function (stage) {
    if (stage === 1) tone(660, 0.1, { type: 'square', vol: 0.12, to: 880 });
    else tone(880, 0.14, { type: 'square', vol: 0.14, to: 1320 });
  };
  A.driftTick = function () {
    tone(1200, 0.04, { type: 'square', vol: 0.05 });
  };
  A.crash = function () {
    noise(0.2, { f: 320, vol: 0.3 });
    tone(90, 0.18, { type: 'sine', vol: 0.22, to: 50 });
  };
  A.splash = function () {
    noise(0.45, { f: 1800, to: 300, vol: 0.28, ftype: 'bandpass', q: 1.2 });
    tone(500, 0.25, { type: 'sine', vol: 0.14, to: 180, when: 0.03 });
  };
  A.lap = function () {
    tone(784, 0.12, { type: 'triangle', vol: 0.18 });
    tone(1047, 0.2, { type: 'triangle', vol: 0.2, when: 0.1 });
  };
  A.finish = function () {
    [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) {
      tone(f, 0.22, { type: 'square', vol: 0.14, when: i * 0.11 });
      tone(f / 2, 0.22, { type: 'triangle', vol: 0.12, when: i * 0.11 });
    });
  };
  A.uiClick = function () { tone(720, 0.05, { type: 'triangle', vol: 0.12 }); };
  A.star = function () {
    [659, 880, 1175, 1568].forEach(function (f, i) { tone(f, 0.14, { type: 'triangle', vol: 0.15, when: i * 0.07 }); });
  };
  /* ---- 2027-01-01 신규 기믹 효과음: 부스트 발판 · 점프대 · 착지 ---- */
  A.padBoost = function () {
    tone(180, 0.42, { type: 'sawtooth', vol: 0.14, to: 990 });
    tone(1320, 0.16, { type: 'square', vol: 0.10, when: 0.03, to: 1760 });
    noise(0.5, { f: 800, to: 5200, vol: 0.2, ftype: 'bandpass', q: 0.8 });
  };
  A.jump = function () {
    tone(300, 0.32, { type: 'triangle', vol: 0.18, to: 940 });
    noise(0.26, { f: 600, to: 2800, vol: 0.12, ftype: 'bandpass', q: 0.9 });
  };
  A.land = function () {
    noise(0.22, { f: 900, to: 180, vol: 0.24 });
    tone(120, 0.2, { type: 'sine', vol: 0.18, to: 70 });
    tone(880, 0.12, { type: 'square', vol: 0.07, when: 0.02, to: 1320 });
  };

  /* ---- 2027-01-02b 풍선 배틀: 풍선 팡! · 트로피 팡파레 ---- */
  A.pop = function () {
    noise(0.16, { f: 2800, to: 500, vol: 0.28, ftype: 'bandpass', q: 1.6 });
    tone(720, 0.15, { type: 'sine', vol: 0.2, to: 130 });
  };
  A.trophy = function () {
    [523, 659, 784, 1047, 1319].forEach(function (f, i) {
      tone(f, 0.3, { type: 'triangle', vol: 0.16, when: i * 0.12 });
      tone(f * 2, 0.22, { type: 'square', vol: 0.06, when: i * 0.12 });
    });
    noise(0.5, { f: 3000, to: 800, vol: 0.12, ftype: 'bandpass', q: 0.8, when: 0.05 });
  };

  /* 엔진 소리 (달리는 동안 은은하게) */
  A.engineStart = function () {
    if (!ctx || engine) return;
    try {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth'; osc2.type = 'square';
      f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 1.2;
      g.gain.value = 0.0;
      osc.connect(f); osc2.connect(f); f.connect(g); g.connect(master);
      osc.start(); osc2.start();
      engine = { osc: osc, osc2: osc2, f: f, g: g };
    } catch (e) { engine = null; }
  };
  A.engineUpdate = function (spd01, boosting) {
    if (!ctx || !engine) return;
    const t = ctx.currentTime;
    const base = 62 + spd01 * 74 + (boosting ? 22 : 0);
    try {
      engine.osc.frequency.setTargetAtTime(base, t, 0.05);
      engine.osc2.frequency.setTargetAtTime(base * 0.5, t, 0.05);
      engine.f.frequency.setTargetAtTime(380 + spd01 * 700 + (boosting ? 500 : 0), t, 0.08);
      engine.g.gain.setTargetAtTime(muted ? 0 : (0.028 + spd01 * 0.03), t, 0.1);
    } catch (e) { /* */ }
  };
  A.engineStop = function () {
    if (!engine) return;
    try { engine.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); engine.osc.stop(ctx.currentTime + 0.3); engine.osc2.stop(ctx.currentTime + 0.3); } catch (e) { /* */ }
    engine = null;
  };
})();
