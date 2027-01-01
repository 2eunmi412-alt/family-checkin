/* ============================================================
   kart-3d-full — tilt.js
   기울기 핸들 (DeviceOrientation) — ON/OFF · 감도 약/보통/강
   · 저역통과 필터 + 부드러운 곡선 · iOS requestPermission · 중립 자동 보정
   · localStorage['kart3d.tiltLevel'] 저장 (기본 'soft' = 약)
============================================================ */
(function () {
  'use strict';
  const U = window.KU;

  // 2D 카트에서 검증한 감도 프리셋을 그대로 사용
  const TILT_PRESETS = {
    // dead 9°: 가만히 잡고 있을 때 손 떨림으로 혼자 쒼리지 않게 여유 있게 (soft 기본)
    soft: { key: 'soft', label: '약', dead: 9, range: 34, curveExp: 1.45, maxOut: 0.68, smoothAlpha: 0.14 },
    mid: { key: 'mid', label: '보통', dead: 6, range: 28, curveExp: 1.25, maxOut: 0.85, smoothAlpha: 0.22 },
    strong: { key: 'strong', label: '강', dead: 4.5, range: 22, curveExp: 1.0, maxOut: 1.0, smoothAlpha: 0.32 },
  };
  const TILT_LEVELS = ['soft', 'mid', 'strong'];

  function load(key, def) { try { const v = localStorage.getItem(key); return v == null ? def : v; } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* */ } }

  let level = load('kart3d.tiltLevel', 'soft');
  if (!TILT_PRESETS[level]) level = 'soft';
  let wantOn = load('kart3d.tiltOn', '0') === '1';

  function tiltSteerRaw(beta, gamma, a) {
    a = (((a % 360) + 360) % 360);
    if (a === 90) return beta;      // 가로, 기기 위쪽이 왼쪽
    if (a === 270) return -beta;    // 가로, 기기 위쪽이 오른쪽
    if (a === 180) return -gamma;
    return gamma;                   // 세로
  }

  // 카운트다운·재보정 잡기 동안: "지금 잡고 있는 각도"를 영점으로 따라간다
  let gripCapture = false;
  let gripTimer = null;
  function stopGrip() { gripCapture = false; clearTimeout(gripTimer); gripTimer = null; }

  function preset(key) { return TILT_PRESETS[key] || TILT_PRESETS.soft; }
  function curve(d, p) {
    const a = Math.abs(d);
    if (a <= p.dead) return 0;
    const n = U.clamp((a - p.dead) / p.range, 0, 1);
    const out = Math.pow(n, p.curveExp) * p.maxOut;
    return d < 0 ? -out : out;
  }

  const Tilt = window.KTILT = {
    TILT_PRESETS: TILT_PRESETS,
    TILT_LEVELS: TILT_LEVELS,
    status: 'off',           // off | waiting | calibrating | on | blocked | unsupported
    value: 0,
    neutral: null,
    samples: [],
    smoothVal: 0,
    lastEventT: 0,
    calibStart: 0,
    listening: false,
    watchdog: null,
    onChange: null,
    onStatus: null,
    level: function () { return level; },
    levelLabel: function () { return preset(level).label; },
    setLevel: function (k) {
      if (!TILT_PRESETS[k]) k = 'soft';
      level = k; save('kart3d.tiltLevel', k);
      Tilt.resetFilter();
      if (Tilt.onChange) Tilt.onChange();
    },
    cycleLevel: function () {
      const i = TILT_LEVELS.indexOf(level);
      Tilt.setLevel(TILT_LEVELS[(i + 1) % TILT_LEVELS.length]);
      return level;
    },
    isOn: function () { return wantOn && (Tilt.status === 'on' || Tilt.status === 'calibrating' || Tilt.status === 'waiting'); },
    isWanted: function () { return wantOn; },
    angle: function () {
      let a = 0;
      if (screen.orientation && typeof screen.orientation.angle === 'number') a = screen.orientation.angle;
      else if (typeof window.orientation === 'number') a = window.orientation;
      return (((a % 360) + 360) % 360);
    },
    resetFilter: function () { Tilt.smoothVal = 0; Tilt.value = 0; Tilt.lastEventT = 0; },
    _setStatus: function (s) {
      if (Tilt.status === s) return;
      Tilt.status = s;
      if (Tilt.onStatus) Tilt.onStatus(s);
    },
    _onOrient: function (e) {
      if (!Tilt.listening) return;
      if (e.beta == null && e.gamma == null) return;
      const now = performance.now();
      const raw = tiltSteerRaw(typeof e.beta === 'number' ? e.beta : 0, typeof e.gamma === 'number' ? e.gamma : 0, Tilt.angle());
      if (Tilt.status === 'waiting') { Tilt.calibStart = now; Tilt.samples = []; Tilt._setStatus('calibrating'); }
      if (Tilt.status === 'calibrating') {
        Tilt.samples.push(raw);
        const slow = (now - Tilt.calibStart) > 900;
        if (Tilt.samples.length >= 10 || (slow && Tilt.samples.length >= 1)) {
          let sum = 0; for (let i = 0; i < Tilt.samples.length; i++) sum += Tilt.samples[i];
          Tilt.neutral = sum / Tilt.samples.length;
          Tilt.resetFilter(); Tilt.lastEventT = now;
          Tilt._setStatus('on');
        } else { Tilt.value = 0; return; }
      }
      if (Tilt.status === 'on') {
        const p = preset(level);
        if (gripCapture) {
          // 잡고 있는 각도를 실시간 영점으로 (카운트다운 3·2·1 동안 / 영점 다시 맞추기)
          if (Tilt.neutral == null) Tilt.neutral = raw;
          else Tilt.neutral += (raw - Tilt.neutral) * 0.1;
          Tilt.smoothVal = 0; Tilt.value = 0; Tilt.lastEventT = now;
          return;
        }
        const target = curve(raw - Tilt.neutral, p);
        const dt = Tilt.lastEventT ? (now - Tilt.lastEventT) / 1000 : 1 / 60;
        Tilt.lastEventT = now;
        const dtc = U.clamp(dt, 1 / 240, 0.1);
        // 저역통과 필터 (프레임레이트 독립)
        const alpha = 1 - Math.pow(1 - p.smoothAlpha, dtc * 60);
        Tilt.smoothVal += (target - Tilt.smoothVal) * alpha;
        if (target === 0 && Math.abs(Tilt.smoothVal) < 0.004) Tilt.smoothVal = 0;
        Tilt.value = U.clamp(Tilt.smoothVal, -1, 1);
      }
    },
    _startListening: function () {
      if (Tilt.listening) return;
      window.addEventListener('deviceorientation', Tilt._onOrient);
      Tilt.listening = true;
    },
    _stopListening: function () {
      if (!Tilt.listening) return;
      window.removeEventListener('deviceorientation', Tilt._onOrient);
      Tilt.listening = false;
    },
    _begin: function () {
      stopGrip();
      Tilt._startListening();
      Tilt.neutral = null; Tilt.samples = []; Tilt.resetFilter();
      Tilt._setStatus('waiting');
      clearTimeout(Tilt.watchdog);
      Tilt.watchdog = setTimeout(function () {
        if (Tilt.status === 'waiting') {
          Tilt._stopListening(); Tilt.value = 0;
          wantOn = false; save('kart3d.tiltOn', '0');
          Tilt._setStatus('blocked');
          if (Tilt.onStatus) Tilt.onStatus('blocked');
        }
      }, 1700);
    },
    /* 사용자 제스처에서 호출해야 함 (iOS 권한) */
    enable: function () {
      return new Promise(function (resolve) {
        const D = window.DeviceOrientationEvent;
        if (typeof D === 'undefined') { Tilt._setStatus('unsupported'); resolve(false); return; }
        wantOn = true; save('kart3d.tiltOn', '1');
        if (typeof D.requestPermission === 'function') {
          let p;
          try { p = D.requestPermission(); } catch (err) { wantOn = false; save('kart3d.tiltOn', '0'); Tilt._setStatus('blocked'); resolve(false); return; }
          Promise.resolve(p).then(function (res) {
            if (res === 'denied') { wantOn = false; save('kart3d.tiltOn', '0'); Tilt._setStatus('blocked'); resolve(false); return; }
            Tilt._begin(); resolve(true);
          }).catch(function () { wantOn = false; save('kart3d.tiltOn', '0'); Tilt._setStatus('blocked'); resolve(false); });
        } else {
          Tilt._begin(); resolve(true);
        }
      });
    },
    disable: function () {
      stopGrip();
      clearTimeout(Tilt.watchdog);
      Tilt._stopListening(); Tilt.neutral = null; Tilt.samples = []; Tilt.resetFilter();
      wantOn = false; save('kart3d.tiltOn', '0');
      Tilt._setStatus('off');
    },
    toggle: function () {
      if (Tilt.isWanted() || Tilt.status === 'on' || Tilt.status === 'waiting' || Tilt.status === 'calibrating') {
        Tilt.disable();
        return Promise.resolve(false);
      }
      return Tilt.enable();
    },
    recalibrate: function () {
      if (Tilt.status === 'on' || Tilt.status === 'calibrating' || Tilt.status === 'waiting') {
        Tilt.samples = []; Tilt.neutral = null; Tilt.calibStart = performance.now(); Tilt.resetFilter(); Tilt._setStatus('calibrating');
      }
    },
    /* 카운트다운 동안 매 프레임 호출: 지금 잡고 있는 각도를 영점으로 계속 따라간다 */
    holdNeutral: function () {
      if (Tilt.status === 'on' || Tilt.status === 'calibrating' || Tilt.status === 'waiting') {
        gripCapture = true;
        clearTimeout(gripTimer); gripTimer = null;
      }
    },
    /* 카운트다운 끝 / 레이스 종료: 그 각도를 영점으로 고정 */
    endCountdown: function () { stopGrip(); },
    /* 레이스 중 "영점 다시 맞추기": 몇 초 동안 잡고 있는 각도를 영점으로 다시 잡는다 */
    recenter: function (holdMs) {
      if (!(Tilt.status === 'on' || Tilt.status === 'calibrating' || Tilt.status === 'waiting')) return false;
      Tilt.recalibrate();
      if (Tilt.status === 'calibrating' || Tilt.status === 'waiting') {
        // 보정 샘플이 모이는 동안에도 잡은 각도를 따라가게
        gripCapture = true;
        clearTimeout(gripTimer);
        gripTimer = setTimeout(stopGrip, holdMs || 650);
      }
      return true;
    },
    /* 레이스에서 매 프레임 읽는 조종 값 (-1..1) */
    steer: function () { return Tilt.status === 'on' ? Tilt.value : 0; },
  };

  window.addEventListener('orientationchange', function () { setTimeout(Tilt.recalibrate, 260); });
  if (screen.orientation && screen.orientation.addEventListener) {
    screen.orientation.addEventListener('change', function () { setTimeout(Tilt.recalibrate, 260); });
  }
  // 새로고침 후에도 켜 두었으면 자동 시작 (권한이 이미 허용된 기기)
  Tilt.autoStart = function () {
    if (!wantOn) return;
    const D = window.DeviceOrientationEvent;
    if (typeof D === 'undefined') { Tilt._setStatus('unsupported'); return; }
    if (typeof D.requestPermission !== 'function') { Tilt._begin(); }
    else { Tilt._setStatus('off'); } // iOS 는 사용자 탭 필요 → 버튼으로
  };
})();
