/* ============================================================
   kart-3d-full — multi.js
   🌐 같이 달리기 (4자리 방 코드 · PeerJS WebRTC · 최대 4명)
   - 방장(호스트)이 코드·코스·시작 시각을 브로드캐스트
   - 각 플레이어는 초당 ~18회 자기 위치/상태를 전송 (호스트가 중계)
   - 연결 실패 시 네이티브 alert 없이 인앱 토스트로 안내
============================================================ */
(function () {
  'use strict';

  const PEER_CDN = [
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  ];
  const PEER_PREFIX = 'k3d-kart-';
  const SLOT_NAMES = ['방장', '친구2', '친구3', '친구4'];
  const CONNECT_FAIL_MSG = '연결이 안 돼요! 같은 와이파이나 인터넷 상태를 확인해 주세요.';
  const CONNECT_TIMEOUT_MS = 11000;

  const $ = function (id) { return document.getElementById(id); };
  function toast(text, ms) {
    if (typeof window.__kartToast === 'function') window.__kartToast(text, ms || 2400);
  }

  /* ---------------- 상태 ---------------- */
  let peer = null;
  let mode = null;          // 'host' | 'join' | null
  let phase = 'idle';       // idle | connecting | lobby | racing
  let code = null;          // 4자리 방 코드 (문자열)
  let roomCourseId = null;
  let roomLaps = 3;
  let roomSpeedClass = '100';   // 2027-01-02a: 방장 설정(속도 클래스 · 거울 · 아이템 규칙)을 방 전체에 동기화
  let roomMirror = false;
  let roomItemRule = 'all';
  let roomMode = 'race';        // 2027-01-02b: 방장이 고른 모드 — 'race' | 'balloon'(풍선 배틀)
  let mySlot = -1;
  let roster = [];          // [{ slot, kartId, isHost, peerId }]
  let conns = [];           // host: [{ conn, slot }]
  let hostConn = null;      // client: 방장과의 연결
  let busy = false;
  let padDigits = '';
  let timer = null;
  let clockOffset = 0;      // hostNow - localNow
  let bestRtt = 1e9;
  let peerLibPromise = null;
  let stats = { sent: 0, recv: 0, recvBySlot: {} };

  function currentKart() {
    const G = window.__KG;
    const id = G ? G.kartId : 'blue';
    const list = window.KKARTS || [];
    return list.some(function (k) { return k.id === id; }) ? id : 'blue';
  }
  function currentCourse() {
    const G = window.__KG;
    return G && G.courseId ? G.courseId : 'park';
  }
  function validKart(id) {
    const list = window.KKARTS || [];
    return (typeof id === 'string' && list.some(function (k) { return k.id === id; })) ? id : (list[0] ? list[0].id : 'blue');
  }
  function validCourse(id) {
    const list = window.KCOURSES || [];
    return (typeof id === 'string' && list.some(function (c) { return c.id === id; })) ? id : (list[0] ? list[0].id : 'park');
  }
  function currentLaps() {
    return (window.__KG && window.__KG.laps === 5) ? 5 : 3;
  }
  function validSpeedClass(v) { return ['50', '100', '150'].indexOf(v) >= 0 ? v : '100'; }
  function validItemRule(v) { return ['all', 'banana', 'mushroom'].indexOf(v) >= 0 ? v : 'all'; }
  function validTire(id) {
    if (window.KART && window.KART.validTire) return window.KART.validTire(id);
    return ['basic', 'roller', 'monster', 'gold'].indexOf(id) >= 0 ? id : 'basic';
  }
  function validGlider(id) {
    if (window.KART && window.KART.validGlider) return window.KART.validGlider(id);
    return ['parachute', 'paper', 'heart', 'rainbow'].indexOf(id) >= 0 ? id : 'parachute';
  }
  function currentSpeedClass() { return validSpeedClass(window.__KG ? window.__KG.speedClass : '100'); }
  function currentMirror() { return !!(window.__KG && window.__KG.mirror); }
  function currentItemRule() { return validItemRule(window.__KG ? window.__KG.itemRule : 'all'); }
  function currentMode() { const G = window.__KG; return (G && G.mode === 'balloon') ? 'balloon' : 'race'; }
  function validMode(v) { return v === 'balloon' ? 'balloon' : 'race'; }
  function currentTire() { return validTire(window.__KG ? window.__KG.tire : 'basic'); }
  function currentGlider() { return validGlider(window.__KG ? window.__KG.glider : 'parachute'); }
  function genCode() {
    let c = String(1000 + Math.floor(Math.random() * 9000));
    let guard = 0;
    while (code && c === code && guard++ < 10) c = String(1000 + Math.floor(Math.random() * 9000));
    return c;
  }
  function publicRoster() {
    return roster.map(function (e) { return { slot: e.slot, kartId: e.kartId, tire: e.tire || 'basic', glider: e.glider || 'parachute', isHost: !!e.isHost }; });
  }

  /* ---------------- PeerJS CDN (버전 고정) ---------------- */
  function loadPeerLib() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (peerLibPromise) return peerLibPromise;
    peerLibPromise = new Promise(function (resolve, reject) {
      let i = 0;
      function next() {
        if (i >= PEER_CDN.length) { peerLibPromise = null; reject(new Error('peerjs-cdn-failed')); return; }
        const s = document.createElement('script');
        s.src = PEER_CDN[i++];
        s.async = true;
        s.crossOrigin = 'anonymous';
        s.setAttribute('data-peerjs', '1');
        s.onload = function () {
          if (window.Peer) resolve(window.Peer);
          else { try { s.remove(); } catch (e) { /* */ } next(); }
        };
        s.onerror = function () { try { s.remove(); } catch (e) { /* */ } next(); };
        document.head.appendChild(s);
      }
      next();
    });
    return peerLibPromise;
  }

  /* ---------------- 연결 유틸 ---------------- */
  function safeSend(conn, msg) {
    try {
      if (conn && conn.open) { conn.send(msg); stats.sent++; return true; }
    } catch (e) { /* */ }
    return false;
  }
  function broadcast(msg, exceptConn) {
    conns.forEach(function (c) {
      if (c.conn && c.conn !== exceptConn) safeSend(c.conn, msg);
    });
  }
  function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
  function destroyPeer() {
    const p = peer; peer = null;
    if (p) { try { p.destroy(); } catch (e) { /* */ } }
  }
  function setBusy(b) {
    busy = b;
    const a = $('mpCreate'), c = $('mpJoin');
    if (a) a.disabled = b;
    if (c) c.disabled = b;
  }
  function resetStats() {
    stats = { sent: 0, recv: 0, recvBySlot: {} };
    clockOffset = 0; bestRtt = 1e9;
  }

  /* ---------------- 모달 UI ---------------- */
  function showStep(step) {
    $('mpChoose').hidden = step !== 'choose';
    $('mpJoinPad').hidden = step !== 'pad';
    $('mpLobby').hidden = step !== 'lobby';
  }
  function setChooseMsg(t) { const el = $('mpChooseMsg'); el.textContent = t || ''; el.hidden = !t; }
  function setPadMsg(t) { const el = $('mpPadMsg'); el.textContent = t || ''; el.hidden = !t; el.classList.toggle('err', !!t); }

  function renderPad() {
    const box = $('mpCodeDots');
    let h = '';
    for (let i = 0; i < 4; i++) h += '<span class="dot' + (padDigits[i] ? ' on' : '') + '">' + (padDigits[i] || '') + '</span>';
    box.innerHTML = h;
    const go = $('mpKeyGo');
    if (go) go.classList.toggle('ready', padDigits.length === 4);
  }
  function resetModalUI() {
    padDigits = '';
    setChooseMsg('');
    setPadMsg('');
    renderPad();
    showStep('choose');
  }
  function openModal() {
    if ($('mpModal').hidden) {
      resetModalUI();
      if (mode === 'host' || mode === 'join') { showStep('lobby'); renderLobby(); }
      $('mpModal').hidden = false;
    }
  }
  function hideModal() { $('mpModal').hidden = true; }

  function renderLobby() {
    if (!code) return;
    $('mpLobbyCode').textContent = code;
    const list = window.KCOURSES || [];
    const c = list.find(function (x) { return x.id === roomCourseId; });
    $('mpLobbyCourse').textContent = roomMode === 'balloon'
      ? ('🎈 풍선 아레나 · ⏱ 90초 · 풍선 3개 · ' + roomSpeedClass + 'cc')
      : ((c ? (c.icon + ' ' + c.name) : '코스') + ' · 🏁 ' + roomLaps + '바퀴 · ' + roomSpeedClass + 'cc' + (roomMirror ? ' · 🪞거울' : '') + (roomItemRule === 'banana' ? ' · 🍌바나나만' : roomItemRule === 'mushroom' ? ' · 🍄버섯만' : ' · 일반'));
    let h = '';
    const karts = window.KKARTS || [];
    for (let s = 0; s < 4; s++) {
      const e = roster.find(function (x) { return x.slot === s; });
      const me = e && s === mySlot;
      if (e) {
        const k = karts.find(function (x) { return x.id === e.kartId; });
        h += '<li class="mp-player filled slot' + s + (me ? ' me' : '') + '" data-slot="' + s + '">' +
          '<span class="mp-badge">P' + (s + 1) + '</span>' +
          '<span class="mp-pname">' + SLOT_NAMES[s] + (me ? ' <em>(나)</em>' : '') + '</span>' +
          '<span class="mp-pkart">' + (k ? (k.ui.chip + ' ' + k.name) : '카트') + '</span>' +
          (s === 0 ? '<span class="mp-crown">👑</span>' : '') +
          '</li>';
      } else {
        h += '<li class="mp-player empty slot' + s + '" data-slot="' + s + '">' +
          '<span class="mp-badge dim">P' + (s + 1) + '</span>' +
          '<span class="mp-pname">' + SLOT_NAMES[s] + '</span>' +
          '<span class="mp-pkart">기다리는 중…</span>' +
          '</li>';
      }
    }
    $('mpPlayers').innerHTML = h;
    const isHost = mode === 'host';
    const n = roster.length;
    $('mpStart').hidden = !isHost;
    $('mpWaiting').hidden = isHost;
    $('mpLeave').textContent = isHost ? '방 닫기' : '나가기';
    $('mpLobbyStatus').textContent = isHost
      ? (n >= 2 ? ('같이 출발 준비 완료! ' + n + '명 참가 중') : '친구에게 이 4자리 코드를 알려 주세요!')
      : ('방장이 출발을 누르면 같이 출발해요! (' + n + '명 참가 중)');
    $('mpStart').classList.toggle('dim', n < 2);
  }

  /* ---------------- 실패/정리 ---------------- */
  // 연결 정리: destroy() 가 'close' 이벤트를 동기로 쏠 수 있으므로 상태를 먼저 비운 뒤 파괴한다
  function clearConnState() {
    mode = null; phase = 'idle'; code = null; roomCourseId = null; mySlot = -1;
    roomSpeedClass = '100'; roomMirror = false; roomItemRule = 'all'; roomMode = 'race';
    roster = []; conns = []; hostConn = null;
  }
  function failConnect() {
    clearTimer();
    clearConnState();
    destroyPeer();
    setBusy(false); padDigits = '';
    hideModal();
    resetModalUI();
    toast(CONNECT_FAIL_MSG, 3800);
  }
  function failMsg(text) {
    clearTimer();
    clearConnState();
    destroyPeer();
    setBusy(false); padDigits = '';
    hideModal();
    resetModalUI();
    toast(text, 3200);
  }
  function backToPad(msg) {
    clearTimer();
    clearConnState();
    destroyPeer();
    setBusy(false);
    showStep('pad');
    setPadMsg(msg || '');
  }
  function cancelPending() {
    clearTimer();
    clearConnState();
    destroyPeer();
    setBusy(false);
  }

  /* ---------------- 방 만들기 (호스트) ---------------- */
  function createRoom() {
    if (busy) return;
    setBusy(true);
    setChooseMsg('방을 만드는 중… ✨');
    loadPeerLib().then(function (PeerCtor) {
      let tries = 0;
      function attempt() {
        if (tries >= 4) { setBusy(false); setChooseMsg(''); failConnect(); return; }
        tries++;
        const c = genCode();
        clearTimer();
        destroyPeer();
        let p = null;
        try { p = new PeerCtor(PEER_PREFIX + c); } catch (err) { setBusy(false); setChooseMsg(''); failConnect(); return; }
        peer = p;
        let opened = false, dead = false;
        timer = setTimeout(function () {
          if (!opened && !dead) { dead = true; setBusy(false); setChooseMsg(''); failConnect(); }
        }, CONNECT_TIMEOUT_MS);
        p.on('open', function (id) {
          if (opened || dead) return;
          opened = true;
          clearTimer();
          code = c; roomCourseId = currentCourse(); roomLaps = currentLaps(); mode = 'host'; phase = 'lobby'; mySlot = 0;
          roomSpeedClass = currentSpeedClass(); roomMirror = currentMirror(); roomItemRule = currentItemRule(); roomMode = currentMode();
          roster = [{ slot: 0, kartId: currentKart(), tire: currentTire(), glider: currentGlider(), isHost: true, peerId: id }];
          conns = []; hostConn = null;
          resetStats();
          setBusy(false); setChooseMsg('');
          showStep('lobby'); renderLobby();
        });
        p.on('connection', function (conn) { if (!dead) attachHostConn(conn, p); });
        p.on('disconnected', function () {
          if (dead) return;
          try { if (peer && peer.open === false) peer.reconnect(); } catch (e) { /* */ }
        });
        p.on('error', function (err) {
          if (dead) return;
          const t = err && err.type;
          if (!opened) {
            if (t === 'unavailable-id') { clearTimeout(timer); dead = true; destroyPeer(); attempt(); return; }
            dead = true; clearTimeout(timer); setBusy(false); setChooseMsg(''); failConnect(); return;
          }
          handleLatePeerError(err);
        });
      }
      attempt();
    }).catch(function () { setBusy(false); setChooseMsg(''); failConnect(); });
  }

  function attachHostConn(conn, ownerPeer) {
    conn.on('data', function (msg) { if (peer === ownerPeer && mode === 'host') onHostData(conn, msg); });
    conn.on('close', function () { if (peer === ownerPeer) hostDrop(conn); });
    conn.on('error', function () { if (peer === ownerPeer) hostDrop(conn); });
  }

  function onHostData(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'hello') { hostHello(conn, msg); return; }
    const ent = conns.find(function (c) { return c.conn === conn; });
    if (!ent) return;
    if (msg.type === 'state') {
      stats.recv++;
      stats.recvBySlot[ent.slot] = (stats.recvBySlot[ent.slot] || 0) + 1;
      broadcast({ type: 'state', slot: ent.slot, st: msg.st }, conn);
      if (typeof window.__kartMultiState === 'function') window.__kartMultiState(ent.slot, msg.st);
    } else if (msg.type === 'ping') {
      safeSend(conn, { type: 'pong', t: msg.t, host: Date.now() });
    } else if (msg.type === 'bye') {
      hostDrop(conn);
    }
  }

  function hostHello(conn, msg) {
    if (mode !== 'host' || phase !== 'lobby') {
      safeSend(conn, { type: 'busy' });
      setTimeout(function () { try { conn.close(); } catch (e) { /* */ } }, 260);
      return;
    }
    const already = conns.find(function (c) { return c.conn === conn; });
    if (already) {
      safeSend(conn, { type: 'room', code: code, courseId: roomCourseId, laps: roomLaps, speedClass: roomSpeedClass, mirror: roomMirror, itemRule: roomItemRule, mode: roomMode, roster: publicRoster(), you: already.slot });
      return;
    }
    if (roster.length >= 4) {
      safeSend(conn, { type: 'full' });
      setTimeout(function () { try { conn.close(); } catch (e) { /* */ } }, 260);
      return;
    }
    const slot = [1, 2, 3].find(function (s) { return !roster.some(function (e) { return e.slot === s; }); });
    roster.push({ slot: slot, kartId: validKart(msg.kartId), tire: validTire(msg.tire), glider: validGlider(msg.glider), isHost: false, peerId: conn.peer });
    conns.push({ conn: conn, slot: slot });
    stats.recvBySlot[slot] = stats.recvBySlot[slot] || 0;
    safeSend(conn, { type: 'room', code: code, courseId: roomCourseId, laps: roomLaps, speedClass: roomSpeedClass, mirror: roomMirror, itemRule: roomItemRule, mode: roomMode, roster: publicRoster(), you: slot });
    broadcast({ type: 'room', code: code, courseId: roomCourseId, laps: roomLaps, speedClass: roomSpeedClass, mirror: roomMirror, itemRule: roomItemRule, mode: roomMode, roster: publicRoster() });
    renderLobby();
    toast('P' + (slot + 1) + ' ' + SLOT_NAMES[slot] + ' 입장! 🎉', 1500);
  }

  function hostDrop(conn) {
    const idx = conns.findIndex(function (c) { return c.conn === conn; });
    if (idx < 0) return;
    const slot = conns[idx].slot;
    conns.splice(idx, 1);
    roster = roster.filter(function (e) { return e.slot !== slot; });
    try { conn.close(); } catch (e) { /* */ }
    delete stats.recvBySlot[slot];
    if (typeof window.__kartMultiPeerLeft === 'function') window.__kartMultiPeerLeft(slot);
    if (mode === 'host' && phase === 'lobby') {
      renderLobby();
      toast('P' + (slot + 1) + ' ' + SLOT_NAMES[slot] + '이(가) 나갔어요', 1600);
    }
    if (mode === 'host') broadcast({ type: 'room', code: code, courseId: roomCourseId, laps: roomLaps, speedClass: roomSpeedClass, mirror: roomMirror, itemRule: roomItemRule, mode: roomMode, roster: publicRoster() });
  }

  /* ---------------- 방 들어가기 (클라이언트) ---------------- */
  function joinRoom(c) {
    if (busy) return;
    setBusy(true);
    setPadMsg('');
    loadPeerLib().then(function (PeerCtor) {
      clearTimer();
      destroyPeer();
      let p = null;
      try { p = new PeerCtor(); } catch (err) { setBusy(false); failConnect(); return; }
      peer = p;
      mode = 'join'; phase = 'connecting'; code = c; roomCourseId = null; mySlot = -1;
      roster = []; conns = []; hostConn = null;
      resetStats();
      let dead = false;
      timer = setTimeout(function () {
        if (!dead && phase === 'connecting') { dead = true; setBusy(false); failConnect(); }
      }, CONNECT_TIMEOUT_MS);
      p.on('open', function () {
        if (dead || peer !== p) return;
        let conn = null;
        try { conn = p.connect(PEER_PREFIX + c, { reliable: true, serialization: 'json' }); } catch (err) { setBusy(false); failConnect(); return; }
        hostConn = conn;
        conn.on('open', function () {
          if (dead || hostConn !== conn) return;
          safeSend(conn, { type: 'hello', kartId: currentKart(), tire: currentTire(), glider: currentGlider() });
          pingHost();
          setTimeout(pingHost, 250);
          setTimeout(pingHost, 700);
          setTimeout(pingHost, 1400);
        });
        conn.on('data', function (msg) { if (!dead && hostConn === conn) onClientData(msg); });
        conn.on('close', function () { if (!dead && hostConn === conn) onHostGone('close'); });
        conn.on('error', function () { if (!dead && hostConn === conn) onHostGone('error'); });
      });
      p.on('disconnected', function () {
        if (dead || peer !== p) return;
        try { if (phase === 'lobby' && p.open === false) p.reconnect(); } catch (e) { /* */ }
      });
      p.on('error', function (err) {
        if (dead || peer !== p) return;
        const t = err && err.type;
        if (phase === 'connecting' || phase === 'idle') {
          dead = true;
          clearTimer();
          if (t === 'peer-unavailable') {
            clearConnState(); destroyPeer(); setBusy(false);
            showStep('pad');
            setPadMsg('방을 찾을 수 없어요! 4자리 코드를 다시 확인해 주세요.');
            return;
          }
          if (t === 'browser-incompatible') { failMsg('이 브라우저에서는 같이 달리기를 할 수 없어요 ㅠㅠ'); return; }
          failConnect();
          return;
        }
        handleLatePeerError(err);
      });
    }).catch(function () { setBusy(false); failConnect(); });
  }

  function pingHost() {
    if (hostConn && hostConn.open) safeSend(hostConn, { type: 'ping', t: Date.now() });
  }

  function onClientData(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'room') { applyRoom(msg); return; }
    if (msg.type === 'start') { onClientStart(msg); return; }
    if (msg.type === 'state') {
      stats.recv++;
      stats.recvBySlot[msg.slot] = (stats.recvBySlot[msg.slot] || 0) + 1;
      if (typeof window.__kartMultiState === 'function') window.__kartMultiState(msg.slot, msg.st);
      return;
    }
    if (msg.type === 'pong') {
      const rtt = Date.now() - msg.t;
      if (rtt >= 0 && rtt < bestRtt) { bestRtt = rtt; clockOffset = msg.host + rtt / 2 - Date.now(); }
      return;
    }
    if (msg.type === 'full') { backToPad('방이 가득 찼어요! 최대 4명까지 들어갈 수 있어요.'); return; }
    if (msg.type === 'busy') { backToPad('지금 같이 달리는 중이에요! 끝나면 다시 들어와 주세요.'); return; }
    if (msg.type === 'host-left') { onHostGone('host-left'); return; }
  }

  function applyRoom(msg) {
    const prev = roster.slice();
    roster = (msg.roster || []).slice().sort(function (a, b) { return a.slot - b.slot; });
    if (msg.you != null) mySlot = msg.you;
    if (phase === 'racing') {
      prev.forEach(function (e) {
        if (e.slot === mySlot) return;
        if (!roster.some(function (n) { return n.slot === e.slot; })) {
          if (typeof window.__kartMultiPeerLeft === 'function') window.__kartMultiPeerLeft(e.slot);
        }
      });
      return;
    }
    if (phase === 'connecting' || phase === 'lobby') {
      if (msg.courseId) roomCourseId = validCourse(msg.courseId);
      if (msg.laps != null) roomLaps = msg.laps === 5 ? 5 : 3;
      if (msg.speedClass != null) roomSpeedClass = validSpeedClass(msg.speedClass);
      if (msg.mirror != null) roomMirror = !!msg.mirror;
      if (msg.itemRule != null) roomItemRule = validItemRule(msg.itemRule);
      if (msg.mode != null) roomMode = validMode(msg.mode);
      if (phase === 'connecting') { phase = 'lobby'; clearTimer(); setBusy(false); }
      showStep('lobby');
      renderLobby();
    }
  }

  function onClientStart(msg) {
    if (mode !== 'join') return;
    const list = (msg.roster || roster).slice().sort(function (a, b) { return a.slot - b.slot; });
    roster = list;
    const localT0 = msg.t0 - clockOffset;
    const laps = msg.laps === 5 ? 5 : 3;
    phase = 'racing';
    hideModal();
    if (typeof window.__kartMultiStart === 'function') {
      window.__kartMultiStart({
        isHost: false, code: code, courseId: validCourse(msg.courseId),
        t0: localT0, roster: list, slot: mySlot, laps: laps,
        speedClass: msg.speedClass != null ? validSpeedClass(msg.speedClass) : roomSpeedClass,
        mirror: msg.mirror != null ? !!msg.mirror : roomMirror,
        itemRule: msg.itemRule != null ? validItemRule(msg.itemRule) : roomItemRule,
        mode: msg.mode != null ? validMode(msg.mode) : roomMode,
      });
    }
  }

  function onHostGone(why) {
    if (mode !== 'join') return;
    if (phase === 'connecting') { failConnect(); return; }   // 연결 자체가 안 됨 → 친절한 인앱 토스트
    const inRace = phase === 'racing';
    const wasRoster = roster.slice();
    clearTimer();
    mode = null; phase = 'idle'; hostConn = null; conns = [];
    destroyPeer();
    setBusy(false);
    if (inRace) {
      roster = wasRoster.filter(function (e) { return e.slot !== 0; });
      if (typeof window.__kartMultiPeerLeft === 'function') window.__kartMultiPeerLeft(0);
      if (G_multiExists()) toast(why === 'host-left' ? '방장이 나갔어요! 🏁 같이 계속 달려요' : '연결이 끊겼어요! 🏁 계속 달려요', 2600);
      return;
    }
    code = null; mySlot = -1; roster = []; roomCourseId = null;
    hideModal();
    resetModalUI();
    toast(why === 'host-left' ? '방장이 방을 닫았어요! 같이 달리기는 여기까지예요.' : '방이 끊겼어요! 다시 시도해 주세요.', 2800);
  }
  function G_multiExists() { return !!(window.__KG && window.__KG.multi); }

  /* ---------------- 시작 / 상태 ---------------- */
  function sendStart() {
    const courseId = validCourse(roomCourseId || currentCourse());
    const t0 = Date.now() + 5600;
    const r = publicRoster();
    const laps = roomLaps === 5 ? 5 : 3;
    const msg = { type: 'start', courseId: courseId, t0: t0, roster: r, slot: 0, laps: laps, speedClass: roomSpeedClass, mirror: roomMirror, itemRule: roomItemRule, mode: roomMode };
    conns.forEach(function (c) { safeSend(c.conn, msg); });
    phase = 'racing';
    hideModal();
    if (typeof window.__kartMultiStart === 'function') {
      window.__kartMultiStart({ isHost: true, code: code, courseId: courseId, t0: t0, roster: r, slot: 0, laps: laps, speedClass: roomSpeedClass, mirror: roomMirror, itemRule: roomItemRule, mode: roomMode });
    }
  }

  function sendState(st) {
    if (!st) return;
    if (mode === 'host' && phase === 'racing') {
      const m = { type: 'state', slot: 0, st: st };
      conns.forEach(function (c) { safeSend(c.conn, m); });
    } else if (mode === 'join' && phase === 'racing' && hostConn) {
      safeSend(hostConn, { type: 'state', st: st });
    }
  }

  function rematch() {
    if (mode === 'host' && phase === 'racing') { sendStart(); return true; }
    if (mode === 'join' && phase === 'racing') return 'wait';
    return false;
  }

  function leave() {
    const oldMode = mode;
    const oldConns = conns.slice();
    const oldHostConn = hostConn;
    const oldPeer = peer;
    if (oldMode === 'join' && oldHostConn) safeSend(oldHostConn, { type: 'bye' });
    if (oldMode === 'host') oldConns.forEach(function (c) { safeSend(c.conn, { type: 'host-left' }); });
    clearTimer();
    peer = null; conns = []; hostConn = null; roster = [];
    mode = null; phase = 'idle'; code = null; roomCourseId = null; mySlot = -1;
    roomSpeedClass = '100'; roomMirror = false; roomItemRule = 'all'; roomMode = 'race';
    setBusy(false);
    hideModal();
    resetModalUI();
    // host-left / bye 메시지가 전달될 틈을 준 뒤 연결을 닫는다
    setTimeout(function () {
      oldConns.forEach(function (c) { try { c.conn.close(); } catch (e) { /* */ } });
      try { if (oldHostConn) oldHostConn.close(); } catch (e) { /* */ }
      try { if (oldPeer) oldPeer.destroy(); } catch (e) { /* */ }
    }, 280);
  }

  function handleLatePeerError(err) {
    const t = err && err.type;
    if (t === 'peer-unavailable' || t === 'webrtc') return; // 개별 연결 오류는 conn close 이벤트가 처리
    if (mode === 'host') {
      try { if (peer && !peer.destroyed) peer.reconnect(); } catch (e) { /* */ }
    }
  }

  /* ---------------- 키패드 ---------------- */
  function padPress(k) {
    if (k === 'del') { padDigits = padDigits.slice(0, -1); setPadMsg(''); renderPad(); return; }
    if (k === 'go') { submitJoin(); return; }
    if (/^[0-9]$/.test(k)) {
      if (padDigits.length < 4) { padDigits += k; setPadMsg(''); renderPad(); }
    }
  }
  function submitJoin() {
    if (busy) return;
    if (padDigits.length !== 4) { setPadMsg('4자리 코드를 모두 눌러 주세요'); return; }
    joinRoom(padDigits);
  }
  function padBack() {
    if (busy) return;
    setPadMsg('');
    showStep('choose');
  }

  /* ---------------- 이벤트 연결 ---------------- */
  function bind() {
    $('mpBtn').addEventListener('click', function () {
      if (window.AUDIO && window.AUDIO.uiClick) { try { window.AUDIO.resume(); window.AUDIO.uiClick(); } catch (e) { /* */ } }
      openModal();
    });
    $('mpClose').addEventListener('click', function () {
      if (!$('mpLobby').hidden && (mode === 'host' || mode === 'join')) { leave(); return; }
      cancelPending();
      hideModal();
      resetModalUI();
    });
    $('mpCreate').addEventListener('click', function () { if (!busy) createRoom(); });
    $('mpJoin').addEventListener('click', function () {
      if (busy) return;
      padDigits = '';
      renderPad(); setPadMsg('');
      showStep('pad');
    });
    $('mpKeypad').addEventListener('click', function (ev) {
      const btn = ev.target && ev.target.closest ? ev.target.closest('.mp-key') : null;
      if (!btn) return;
      padPress(btn.getAttribute('data-k'));
    });
    $('mpPadBack').addEventListener('click', padBack);
    $('mpStart').addEventListener('click', function () {
      if (mode !== 'host' || phase !== 'lobby') return;
      if (roster.length < 2) { toast('친구가 입장하면 같이 출발할 수 있어요!', 1800); return; }
      sendStart();
    });
    $('mpLeave').addEventListener('click', function () { leave(); });
    $('mpLobby').addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('#mpLobbyCode')) {
        // 코드 복사 도움: 길게 눌러 선택할 수 있게만 둔다
      }
    });
    window.addEventListener('keydown', function (e) {
      if ($('mpModal').hidden) return;
      if (!$('mpJoinPad').hidden) {
        if (/^[0-9]$/.test(e.key)) { e.preventDefault(); padPress(e.key); }
        else if (e.key === 'Backspace') { e.preventDefault(); padPress('del'); }
        else if (e.key === 'Enter') { e.preventDefault(); padPress('go'); }
        else if (e.key === 'Escape') { e.preventDefault(); padBack(); }
      } else if (e.key === 'Escape' && !$('mpLobby').hidden) {
        e.preventDefault();
        leave();
      }
    });
    renderPad();
  }

  /* ---------------- 공개 API ---------------- */
  window.KNET = {
    openModal: openModal,
    hideModal: hideModal,
    sendState: sendState,
    rematch: rematch,
    leave: leave,
    modalOpen: function () { return !$('mpModal').hidden; },
    debug: function () {
      return {
        mode: mode, phase: phase, code: code, mySlot: mySlot, roomCourseId: roomCourseId, roomLaps: roomLaps,
        roomSpeedClass: roomSpeedClass, roomMirror: roomMirror, roomItemRule: roomItemRule, roomMode: roomMode,
        roster: publicRoster(),
        connCount: conns.filter(function (c) { return c.conn && c.conn.open; }).length,
        hostConnOpen: !!(hostConn && hostConn.open),
        hostConnIce: (hostConn && hostConn.peerConnection && hostConn.peerConnection.iceConnectionState) || null,
        connIce: conns.length && conns[0].conn && conns[0].conn.peerConnection ? conns[0].conn.peerConnection.iceConnectionState : null,
        peerOpen: !!(peer && peer.open), peerId: peer ? peer.id : null,
        shim: !!window.__SHIM_PEER, clockOffset: Math.round(clockOffset), bestRtt: bestRtt === 1e9 ? null : bestRtt,
        stats: { sent: stats.sent, recv: stats.recv, recvBySlot: Object.assign({}, stats.recvBySlot) },
        modalOpen: !$('mpModal').hidden,
      };
    },
    _padPress: padPress,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
