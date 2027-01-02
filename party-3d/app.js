/* 「우리 집 3D 파티」 앱 코어 — 화면 전환 · 보드맵 파티 · 미니게임 아레나 · 시상식 */
(function () {
  const T = THREE;
  const TAU = Math.PI * 2;
  const PG = window.PartyGames;
  const PC = P3.PLAYERS;
  const $ = function (id) { return document.getElementById(id); };

  /* ══════════ 렌더러 · 카메라 ══════════ */
  const canvas = $('cv');
  const renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  // 소프트웨어 렌더러(SwiftShader 등)에서는 자동으로 가벼운 모드(해상도·그림자 최적화). 실기기 GPU는 고화질 그대로.
  let LITE = /[?&]lite=1/.test(location.search);
  try {
    const _gl = renderer.getContext();
    const _dbg = _gl.getExtension('WEBGL_debug_renderer_info');
    const _rn = _dbg ? String(_gl.getParameter(_dbg.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software/i.test(_rn) && !/[?&]hi=1/.test(location.search)) LITE = true;
  } catch (e) { }
  window.__LITE = LITE;
  const _animQ = parseFloat((/[?&]anim=([0-9.]+)/.exec(location.search) || [])[1]);
  const ANIM_CAP = _animQ > 0 ? _animQ : (LITE ? 0.16 : 0.06);
  renderer.shadowMap.enabled = !LITE;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = T.SRGBColorSpace;
  let ctxLost = false;
  canvas.addEventListener('webglcontextlost', function (e) { ctxLost = true; window.__ctxLost = (window.__ctxLost || 0) + 1; }, false);
  canvas.addEventListener('webglcontextrestored', function () { ctxLost = false; window.__ctxRestored = (window.__ctxRestored || 0) + 1; try { resize(); } catch (e) { } }, false);
  const camera = new T.PerspectiveCamera(32, 1.6, 0.1, 200);
  const raycaster = new T.Raycaster();

  let W = 1, H = 1;
  function resize() {
    W = window.innerWidth || 1280; H = window.innerHeight || 800;
    renderer.setPixelRatio(window.__LITE ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    if (S.screen === 'minigame' && MG && MG.game) MG.game.resize(W / H);
    else applyView();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

  const VIEWS = {
    home: { fov: 33, pos: [0, 12.5, 13.5], look: [0, 0.6, -0.1], ref: 1.6, pull: 0.77 },
    board: { fov: 32, pos: [0, 12.6, 18.9], look: [0, 1.9, 0.3], ref: 1.6, pull: 0.68 },
    select: { fov: 34, pos: [0, 5.6, 13.0], look: [0, 1.45, -0.2], ref: 1.6 },
    ceremony: { fov: 33, pos: [0, 4.3, 13.4], look: [0, 1.55, 0.4], ref: 1.6 }
  };
  function fitView(cam, v, aspect) {
    const ref = v.ref || 1.6;
    const k = aspect < ref ? 1 + (ref / aspect - 1) * (v.pull == null ? 0.86 : v.pull) : 1;
    cam.fov = v.fov; cam.aspect = aspect;
    cam.position.set(v.look[0] + (v.pos[0] - v.look[0]) * k, v.look[1] + (v.pos[1] - v.look[1]) * k, v.look[2] + (v.pos[2] - v.look[2]) * k);
    cam.lookAt(v.look[0], v.look[1], v.look[2]);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function applyView() {
    if (S.screen === 'minigame' && MG && MG.game) { MG.game.resize(W / H); return; }
    const v = VIEWS[S.screen] || VIEWS.home;
    fitView(camera, v, W / H);
  }

  /* ══════════ 사운드 (Web Audio) ══════════ */
  const Snd = {
    ctx: null, muted: false,
    ensure: function () {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
      if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { } }
    },
    tone: function (f, dur, type, vol, when, slide) {
      const c = this.ctx; if (!c) return;
      const t0 = c.currentTime + (when || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
      if (slide) { try { o.frequency.exponentialRampToValueAtTime(slide, t0 + dur); } catch (e) { } }
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.04);
    },
    play: function (name) {
      if (this.muted) return;
      this.ensure(); if (!this.ctx) return;
      const t = this.tone.bind(this);
      switch (name) {
        case 'tap': t(660, 0.07, 'sine', 0.06); break;
        case 'pop': t(880, 0.08, 'triangle', 0.09); t(1320, 0.09, 'sine', 0.06, 0.04); break;
        case 'coin': t(988, 0.08, 'square', 0.045); t(1319, 0.12, 'square', 0.045, 0.07); break;
        case 'star': t(784, 0.09, 'triangle', 0.08); t(988, 0.09, 'triangle', 0.08, 0.08); t(1319, 0.16, 'triangle', 0.08, 0.16); break;
        case 'hop': t(520, 0.08, 'square', 0.045, 0, 820); break;
        case 'dice': for (let i = 0; i < 6; i++) t(260 + Math.random() * 420, 0.04, 'square', 0.035, i * 0.13); break;
        case 'good': t(523, 0.1, 'triangle', 0.08); t(659, 0.1, 'triangle', 0.08, 0.08); t(784, 0.18, 'triangle', 0.08, 0.16); break;
        case 'bad': t(260, 0.24, 'sawtooth', 0.05, 0, 130); break;
        case 'win': [523, 659, 784, 1047, 1319].forEach(function (f, i) { t(f, 0.16, 'triangle', 0.085, i * 0.11); }); break;
        case 'ready': t(660, 0.12, 'sine', 0.08); t(880, 0.14, 'sine', 0.08, 0.13); break;
        case 'go': t(1046, 0.16, 'sine', 0.08); break;
        case 'ding': t(880, 0.09, 'triangle', 0.08); t(1175, 0.14, 'triangle', 0.07, 0.07); break;
        case 'step': t(440, 0.05, 'sine', 0.04); break;
      }
    }
  };

  /* ══════════ 상태 ══════════ */
  const players = [
    { idx: 0, animal: 'rabbit', ai: false, coins: 0, stars: 0, pos: 5 },
    { idx: 1, animal: 'bear', ai: false, coins: 0, stars: 0, pos: 3 },
    { idx: 2, animal: 'fox', ai: false, coins: 0, stars: 0, pos: 7 },
    { idx: 3, animal: 'penguin', ai: false, coins: 0, stars: 0, pos: 9 }
  ];
  const START_TILES = [5, 3, 7, 9];
  const App = { timeScale: 1, humanCount: 4, rounds: 5, lite: !!window.__LITE };
  const S = { screen: 'loading', home: null, boardWorld: null, selectWorld: null, cereWorld: null, game: null, homeSel: 0 };
  let MG = null, BD = null;
  const timers = [];
  function after(sec, fn) { timers.push({ t: sec / Math.max(1, App.timeScale || 1), fn: fn }); }
  function clearTimers() { timers.length = 0; }

  function disposeScene(scene) {
    if (!scene) return;
    const mats = new Set(), texs = new Set();
    scene.traverse(function (o) {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) { try { o.geometry.dispose(); } catch (e) { } }
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          mats.add(m);
          if (m.map) texs.add(m.map);
          if (m.envMap && m.envMap.isTexture) texs.add(m.envMap);
        });
      }
    });
    mats.forEach(function (m) { try { m.dispose(); } catch (e) { } });
    texs.forEach(function (t) { try { if (t.userData && t.userData.pmrem) t.userData.pmrem.dispose(); t.dispose(); } catch (e) { } });
    if (scene.background && scene.background.isTexture) { try { scene.background.dispose(); } catch (e) { } }
    if (scene.environment && scene.environment.isTexture) { try { if (scene.environment.userData && scene.environment.userData.pmrem) scene.environment.userData.pmrem.dispose(); scene.environment.dispose(); } catch (e) { } }
  }
  function disposeGame() {
    if (S.game) { disposeScene(S.game.scene); S.game = null; }
    MG = null;
  }
  function disposeBoard() { if (S.boardWorld) { disposeScene(S.boardWorld.scene); S.boardWorld = null; } }
  function disposeSelect() { if (S.selectWorld) { disposeScene(S.selectWorld.scene); S.selectWorld = null; } }
  function disposeCere() { if (S.cereWorld) { disposeScene(S.cereWorld.scene); S.cereWorld = null; } }

  /* ══════════ 화면 전환 ══════════ */
  function setScreen(name) {
    S.screen = name;
    [['home', 'homeUI'], ['board', 'boardUI'], ['select', 'selectUI'], ['minigame', 'gameUI'], ['ceremony', 'ceremonyUI']].forEach(function (p) {
      $(p[1]).classList.toggle('on', p[0] === name);
    });
    $('loading').classList.remove('show');
    $('btnHome').style.display = (name === 'home') ? 'none' : 'grid';
    applyView();
  }

  /* ══════════ 홈 (동물 친구 고르기) ══════════ */
  function ensureHome() {
    if (!S.home) S.home = PartyWorld.home(renderer);
  }
  function goHome() {
    clearTimers();
    disposeGame(); disposeBoard(); disposeCere(); disposeSelect();
    BD = null;
    ensureHome();
    players.forEach(function (p) { p.coins = 0; p.stars = 0; });
    setScreen('home');
    renderHomeUI();
  }
  function renderHomeUI() {
    // 좌석 카드 4장
    $('seats').innerHTML = players.map(function (p, i) {
      const info = P3.animalInfo(p.animal);
      const sel = S.homeSel === i;
      return '<div class="seat' + (sel ? ' sel' : '') + '" data-seat="' + i + '" style="--cA:' + PC[i].badgeA + ';--cB:' + PC[i].badgeB + '">' +
        '<div class="s-flag">고르는 중!</div>' +
        '<div class="s-badge">' + PC[i].id + '</div>' +
        '<div class="s-info"><div class="s-name"><em>' + info.emoji + '</em>' + info.name + '</div>' +
        '<span class="s-tag ' + (p.ai ? 'ai' : 'human') + '">' + (p.ai ? 'AI 친구' : '직접 조작') + '</span></div></div>';
    }).join('');
    $('pickFor').textContent = PC[S.homeSel].id + ' ' + P3.animalInfo(players[S.homeSel].animal).emoji + ' 고르는 중!';
    // 동물 칩 8종
    $('animalChips').innerHTML = P3.ANIMALS.map(function (a) {
      const owner = players.find(function (p) { return p.animal === a.id; });
      const on = players[S.homeSel].animal === a.id;
      const tag = owner && !on ? '<span class="a-tag" style="background:' + PC[owner.idx].badgeB + '">' + PC[owner.idx].id + '</span>' : '';
      return '<button class="a-chip' + (on ? ' on' : '') + '" data-animal="' + a.id + '" aria-label="' + a.name + '">' + tag + '<em>' + a.emoji + '</em>' + a.name + '</button>';
    }).join('');
    // 함께 조작 인원
    $('humanSeg').innerHTML = [1, 2, 3, 4].map(function (n) {
      return '<button data-hc="' + n + '" class="' + (App.humanCount === n ? 'on' : '') + '">' + n + '명</button>';
    }).join('');
    $('roundSeg').innerHTML = [5, 10, 15].map(function (n) {
      return '<button data-rd="' + n + '" class="' + (App.rounds === n ? 'on' : '') + '">' + n + '턴</button>';
    }).join('');
  }
  function assignAnimal(kind) {
    const cur = S.homeSel;
    const other = players.findIndex(function (p) { return p.animal === kind && p.idx !== cur; });
    Snd.play('pop');
    if (other >= 0) { const tmp = players[cur].animal; players[cur].animal = kind; players[other].animal = tmp; }
    else players[cur].animal = kind;
    if (S.home) S.home.hop(P3.ANIMALS.findIndex(function (a) { return a.id === kind; }));
    S.homeSel = (cur + 1) % 4;
    renderHomeUI();
  }
  function bindHome() {
    $('seats').addEventListener('click', function (e) {
      const el = e.target.closest('[data-seat]'); if (!el) return;
      S.homeSel = Number(el.dataset.seat); Snd.play('tap'); renderHomeUI();
    });
    $('animalChips').addEventListener('click', function (e) {
      const el = e.target.closest('[data-animal]'); if (!el) return;
      assignAnimal(el.dataset.animal);
    });
    $('humanSeg').addEventListener('click', function (e) {
      const el = e.target.closest('[data-hc]'); if (!el) return;
      App.humanCount = Number(el.dataset.hc);
      players.forEach(function (p) { p.ai = p.idx >= App.humanCount; });
      Snd.play('tap'); renderHomeUI();
    });
    $('roundSeg').addEventListener('click', function (e) {
      const el = e.target.closest('[data-rd]'); if (!el) return;
      App.rounds = Number(el.dataset.rd); Snd.play('tap'); renderHomeUI();
    });
    $('btnBoard').addEventListener('click', function () { Snd.play('go'); startBoard(); });
    $('btnArena').addEventListener('click', function () { Snd.play('go'); showSelect(); });
    $('btnSelHome').addEventListener('click', function () { Snd.play('tap'); goHome(); });
    $('btnHome').addEventListener('click', function () { Snd.play('tap'); goHome(); });
  }
  function pickAnimalFrom3D(obj) {
    for (let i = 0; i < S.home.animals.length; i++) {
      let o = obj, found = false;
      while (o) { if (o === S.home.animals[i].a || o === S.home.animals[i].plate) { found = true; break; } o = o.parent; }
      if (found) return S.home.animals[i].info.id;
    }
    return null;
  }

  /* ══════════ 아레나 선택 화면 ══════════ */
  function ensureSelectWorld() {
    if (S.selectWorld) return;
    const scene = new T.Scene();
    const st = PartyWorld.addStage(scene, { renderer: renderer, seed: 5150 });
    const spots = [[-2.5, 0.9, 0.5], [2.5, 0.9, -0.5], [-0.9, -1.2, 0.2], [0.9, -1.2, -0.2]];
    const animals = players.map(function (p, i) {
      const a = P3.makeAnimal(p.animal, { collar: PC[i].main, scale: 1.25 });
      a.position.set(spots[i][0], 0, spots[i][1]); a.rotation.y = spots[i][2];
      scene.add(a);
      const tag = P3.pillSprite(PC[i].id, PC[i].badgeA, PC[i].badgeB, { w: 0.86, size: 70 }); tag.position.set(0, 1.96, 0); a.add(tag);
      P3.blobShadow(scene, spots[i][0], spots[i][1], 0.6, 0.4, 0.012, 0.18);
      return a;
    });
    S.selectWorld = { scene: scene, animals: animals, update: function (dt, time) {
      st.update(dt, time);
      animals.forEach(function (a, i) { const ph = time * 3 + i * 1.3; a.position.y = Math.abs(Math.sin(ph)) * 0.08; P3.cheer(a, 2.3 + Math.sin(ph * 2) * 0.3); });
    } };
  }
  function showSelect() {
    clearTimers(); disposeGame(); disposeBoard(); disposeCere();
    players.forEach(function (p) { p.coins = 0; p.stars = 0; });
    ensureSelectWorld();
    const grid = $('selGrid');
    grid.innerHTML = PG.DEFS.map(function (d) {
      return '<button class="g-card" data-gid="' + d.id + '"><span class="g-num">' + d.n + '</span>' +
        '<span class="g-body"><span class="g-name"><em>' + d.emoji + '</em>' + d.name + '</span><span class="g-desc">' + d.desc + '</span></span>' +
        '<span class="g-dur">' + d.dur + '초</span></button>';
    }).join('');
    setScreen('select');
  }
  function bindSelect() {
    $('selGrid').addEventListener('click', function (e) {
      const el = e.target.closest('[data-gid]'); if (!el) return;
      Snd.play('go'); startMinigame(el.dataset.gid, { mode: 'arena' });
    });
  }

  /* ══════════ 보드맵 파티 ══════════ */
  const EVENTS = [
    { t: '🎁 선물 상자! 코인 +4', c: 4 }, { t: '🍀 네잎클로버! 별 +1', c: 0, s: 1 },
    { t: '🪙 동전 비! 코인 +2', c: 2 }, { t: '💨 돌풍! 코인 -2', c: -2 },
    { t: '🐝 벌에 쏘여 코인 -3', c: -3 }, { t: '🌟 반짝 보너스! 별 +1, 코인 +2', c: 2, s: 1 },
    { t: '🍦 시원한 아이스크림! 코인 +1', c: 1 }, { t: '🎡 관람차 티켓! 코인 +3', c: 3 },
    { t: '🎈 풍선 선물! 코인 +2', c: 2 }
  ];
  function startBoard() {
    clearTimers(); disposeGame(); disposeCere(); disposeSelect();
    players.forEach(function (p, i) { p.coins = 0; p.stars = 0; p.pos = START_TILES[i]; });
    disposeBoard();
    S.boardWorld = PartyWorld.board(renderer);
    S.boardWorld.setPlayers(players);
    S.boardWorld.hopDur = 0.24 / Math.min(Math.max(1, App.timeScale), 2.4);
    BD = { round: 1, rounds: App.rounds, cur: 0, phase: 'idle', dieVal: 0, deck: PG.shuffle(PG.DEFS.map(function (d) { return d.id; })), last: null };
    setScreen('board');
    $('roundMax').textContent = BD.rounds;
    renderBoardCards(); updateRoundChip(); hideToast();
    beginBoardTurn();
  }
  function updateRoundChip() { $('roundNow').textContent = BD.round; $('roundMax').textContent = BD.rounds; }
  function renderBoardCards() {
    $('boardCards').innerHTML = players.map(function (p, i) {
      const info = P3.animalInfo(p.animal);
      const active = BD && BD.cur === i && BD.phase !== 'minigame';
      return '<div class="pcard c' + i + (active ? ' active' : '') + '" style="--cA:' + PC[i].badgeA + ';--cB:' + PC[i].badgeB + '">' +
        '<div class="p-flag">차례!</div><div class="p-badge">' + PC[i].id + '</div>' +
        '<div class="p-mid"><div class="p-who"><em>' + info.emoji + '</em>' + info.name + (p.ai ? '<span class="p-ai">AI</span>' : '') + '</div>' +
        '<div class="p-stats"><div class="stat coin"><i>🪙</i><b>' + p.coins + '</b></div><div class="stat star"><i>⭐</i><b>' + p.stars + '</b></div></div></div></div>';
    }).join('');
  }
  function beginBoardTurn() {
    if (!BD) return;
    if (BD.cur >= 4) { startRoundMinigame(); return; }
    BD.phase = 'idle';
    renderBoardCards();
    const p = players[BD.cur], info = P3.animalInfo(p.animal);
    const btn = $('btnRoll'), lbl = $('rollLabel');
    btn.classList.remove('rolling');
    if (p.ai) {
      $('turnMsg').textContent = PC[BD.cur].id + ' ' + info.emoji + ' ' + info.name + ' (AI) 차례… 🎲';
      lbl.textContent = 'AI가 굴리는 중…'; btn.classList.add('off');
      const expectCur = BD.cur;
      after(0.85, function () { if (S.screen === 'board' && BD && BD.phase === 'idle' && BD.cur === expectCur) rollDice(); });
    } else {
      $('turnMsg').textContent = PC[BD.cur].id + ' ' + info.emoji + ' ' + info.name + ' 차례! 주사위를 굴려요';
      lbl.textContent = '주사위 굴리기!'; btn.classList.remove('off');
    }
  }
  function rollDice() {
    if (S.screen !== 'board' || !BD || BD.phase !== 'idle' || BD.cur >= 4) return;
    BD.phase = 'rolling';
    const btn = $('btnRoll');
    btn.classList.add('off', 'rolling'); $('rollLabel').textContent = '주사위 굴리는 중…';
    Snd.play('dice');
    const v = 1 + Math.floor(Math.random() * 6);
    BD.dieVal = v;
    const cur = BD.cur;
    S.boardWorld.rollDie(v, 1.15 / Math.min(Math.max(1, App.timeScale), 2.4), function () {
      if (!BD || S.screen !== 'board') return;
      btn.classList.remove('rolling');
      Snd.play('hop');
      popToast('🎲 ' + v + '칸!');
      BD.phase = 'moving';
      $('turnMsg').textContent = PC[cur].id + '이(가) ' + v + '칸 이동!';
      S.boardWorld.walk(cur, v, function () { Snd.play('step'); }, function (finalTile) {
        players[cur].pos = finalTile;
        applyTile(cur, finalTile);
      });
    });
  }
  function applyTile(i, tileIdx) {
    const t = S.boardWorld.tiles[tileIdx]; const p = players[i];
    let text = '';
    if (t.type === 'coin') { p.coins += 3; text = '🪙 황금 코인! ' + PC[i].id + ' +3코인'; Snd.play('coin'); }
    else if (t.type === 'trap') { const d = Math.min(p.coins, 2); p.coins -= d; text = '💥 함정! ' + PC[i].id + ' 코인 -' + d; Snd.play('bad'); }
    else if (t.type === 'star') { p.stars += 1; text = '⭐ 보석 별 획득! ' + PC[i].id + ' +1별'; Snd.play('star'); }
    else if (t.type === 'event') {
      const ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
      p.coins = Math.max(0, p.coins + (ev.c || 0)); if (ev.s) p.stars += ev.s;
      text = ev.t + ' (' + PC[i].id + ')'; Snd.play((ev.c || 0) < 0 ? 'bad' : 'good');
    } else if (t.type === 'minigame') { p.coins += 3; text = '🎪 미니게임 칸! ' + PC[i].id + ' +3코인'; Snd.play('coin'); }
    t.pulse = 1;
    S.boardWorld.hop(i);
    popToast(text);
    renderBoardCards();
    BD.phase = 'event';
    after(1.45, function () { if (S.screen === 'board' && BD) { hideToast(); BD.cur++; beginBoardTurn(); } });
  }
  function drawGame() {
    if (!BD.deck.length) BD.deck = PG.shuffle(PG.DEFS.map(function (d) { return d.id; }));
    let id = BD.deck.pop();
    if (id === BD.last && BD.deck.length) { const j = BD.deck.length - 1; const tmp = BD.deck[j]; BD.deck[j] = id; id = tmp; }
    BD.last = id; return id;
  }
  function startRoundMinigame() {
    if (!BD) return;
    BD.phase = 'minigame';
    hideToast();
    const id = drawGame();
    renderBoardCards();
    after(0.35, function () { if (S.screen === 'board' && BD) startMinigame(id, { mode: 'board', round: BD.round }); });
  }
  let toastTimer = null;
  function popToast(text) {
    $('toastTxt').textContent = text;
    $('toast').classList.add('on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 1500);
  }
  function hideToast() { $('toast').classList.remove('on'); }

  /* ══════════ 미니게임 러너 ══════════ */
  function fmtTime(s) {
    s = Math.max(0, Math.ceil(s));
    const m = Math.floor(s / 60), ss = s % 60;
    return m + ':' + (ss < 10 ? '0' : '') + ss;
  }
  function startMinigame(id, opts) {
    clearTimers(); disposeGame(); disposeBoard(); disposeCere(); disposeSelect();
    const def = PG.getDef(id);
    const game = PG.create(id, renderer, players);
    S.game = game;
    game.onPop = function (text, col) { popText(text, col); };
    MG = { id: id, def: def, game: game, opts: opts || { mode: 'arena' }, order: [0, 1, 2, 3], ti: 0, phase: 'intro', t: 0, intro: 0.85 / Math.min(Math.max(1, App.timeScale), 2), scores: [null, null, null, null], dur: def.dur, resT: 0, final: null };
    setScreen('minigame');
    MG.game.resize(W / H);
    $('mgBanner').textContent = (MG.opts.mode === 'board' ? 'ROUND ' + MG.opts.round + ' · ' : '') + def.name;
    $('mgHint').textContent = def.hint;
    $('mgFinal').classList.remove('on');
    $('mgResult').classList.remove('on');
    $('mgTimer').textContent = fmtTime(def.dur);
    renderMinis();
    updateMGTurnUI();
    Snd.play('ready');
  }
  function renderMinis() {
    if (!MG) return;
    const activeIdx = MG.phase === 'play' || MG.phase === 'intro' ? MG.order[Math.min(MG.ti, 3)] : -1;
    $('mgMinis').innerHTML = players.map(function (p, i) {
      const info = P3.animalInfo(p.animal);
      const val = MG.scores[i] != null ? MG.scores[i] : (MG.phase === 'play' && i === activeIdx ? MG.game.score : '–');
      const cls = i === activeIdx ? ' active' : (MG.scores[i] != null ? ' done' : '');
      return '<div class="m-chip' + cls + '" data-mi="' + i + '" style="--cA:' + PC[i].badgeA + ';--cB:' + PC[i].badgeB + '"><span class="m-b">' + PC[i].id + '</span><em class="m-e">' + info.emoji + '</em><span class="m-s">' + val + '</span></div>';
    }).join('');
  }
  function updateMiniLive() {
    if (!MG || MG.phase !== 'play') return;
    const idx = MG.order[MG.ti];
    const el = $('mgMinis').querySelector('[data-mi="' + idx + '"] .m-s');
    if (el) el.textContent = MG.game.score;
  }
  function updateMGTurnUI() {
    if (!MG) return;
    const idx = MG.phase === 'intro' ? 0 : MG.order[Math.min(MG.ti, 3)];
    const p = players[idx], info = P3.animalInfo(p.animal);
    const turn = $('mgTurn');
    turn.style.setProperty('--cA', PC[idx].badgeA); turn.style.setProperty('--cB', PC[idx].badgeB);
    $('mgBadge').textContent = PC[idx].id;
    $('mgWho').textContent = PC[idx].id + (p.ai ? ' (AI)' : '') + (MG.phase === 'intro' ? ' 준비…' : ' 차례!');
    $('mgAnimal').textContent = info.emoji + ' ' + info.name;
    $('mgScore').textContent = MG.phase === 'play' ? MG.game.score : (MG.scores[idx] != null ? MG.scores[idx] : 0);
  }
  function beginAttempt(k) {
    MG.ti = k;
    const idx = MG.order[k]; const pl = players[idx];
    MG.game.reset({ idx: idx, ai: !!pl.ai });
    MG.game.running = true;
    if (MG.game.onStart) MG.game.onStart();
    MG.t = 0; MG.phase = 'play';
    $('mgResult').classList.remove('on');
    $('mgHint').textContent = pl.ai ? (PC[idx].id + ' (AI) 친구가 도전 중…') : MG.def.hint;
    $('mgTimer').textContent = fmtTime(MG.dur);
    updateMGTurnUI(); renderMinis();
    Snd.play('go');
  }
  function endAttempt() {
    const g = MG.game; g.running = false;
    const k = MG.ti, idx = MG.order[k];
    const score = Math.max(0, Math.round(g.score || 0));
    MG.scores[idx] = score;
    MG.phase = 'result'; MG.resT = 0;
    const info = P3.animalInfo(players[idx].animal);
    $('mgResultTxt').textContent = PC[idx].id + ' ' + info.emoji + ' 결과: ' + score + '점!';
    $('mgResult').classList.add('on');
    $('mgScore').textContent = score;
    renderMinis();
    Snd.play('ding');
  }
  function finishSession() {
    MG.phase = 'done';
    MG.game.running = false;
    const scores = MG.scores;
    const entries = [0, 1, 2, 3].map(function (idx) {
      let rank = 1;
      for (let j = 0; j < 4; j++) if (scores[j] > scores[idx]) rank++;
      return { idx: idx, score: scores[idx], rank: rank };
    }).sort(function (a, b) { return a.rank - b.rank || a.idx - b.idx; });
    const MEDAL = { 1: '🥇', 2: '🥈', 3: '🥉', 4: '4' };
    const AWARD = [0, 10, 6, 3, 1];
    entries.forEach(function (e) { e.award = AWARD[e.rank]; players[e.idx].coins += e.award; });
    MG.final = entries;
    $('finalTitle').textContent = MG.opts.mode === 'board' ? '🎪 ROUND ' + MG.opts.round + ' 결과!' : '🏆 미니게임 결과!';
    $('finalGame').textContent = MG.def.emoji + ' ' + MG.def.name + ' · ' + MG.def.dur + '초';
    $('finalRows').innerHTML = entries.map(function (e) {
      const info = P3.animalInfo(players[e.idx].animal);
      return '<div class="f-row' + (e.rank === 1 ? ' top1' : '') + '"><div class="f-rank">' + MEDAL[e.rank] + '</div>' +
        '<div class="f-badge" style="--cA:' + PC[e.idx].badgeA + ';--cB:' + PC[e.idx].badgeB + '">' + PC[e.idx].id + '</div>' +
        '<div class="f-who"><em>' + info.emoji + '</em>' + info.name + (players[e.idx].ai ? '<span class="p-ai">AI</span>' : '') + '</div>' +
        '<div class="f-score">' + e.score + '<i>점</i></div><div class="f-pts">+' + e.award + '🪙</div></div>';
    }).join('');
    const btns = $('finalBtns');
    if (MG.opts.mode === 'board') {
      const last = BD && BD.round >= BD.rounds;
      btns.innerHTML = '<button class="fbtn" data-act="next">' + (last ? '🏆 시상식으로!' : '🎲 다음 라운드!') + '</button>';
    } else {
      btns.innerHTML = '<button class="fbtn alt" data-act="retry">🔁 다시 하기</button><button class="fbtn" data-act="other">🎪 다른 게임</button><button class="fbtn gray" data-act="home">🏠 처음으로</button>';
    }
    $('mgFinal').classList.add('on');
    renderMinis();
    Snd.play('win');
  }
  function bindFinal() {
    $('finalBtns').addEventListener('click', function (e) {
      const el = e.target.closest('[data-act]'); if (!el) return;
      const act = el.dataset.act;
      Snd.play('tap');
      if (act === 'next') { onBoardMiniDone(); }
      else if (act === 'retry') { const id = MG.id; startMinigame(id, { mode: 'arena' }); }
      else if (act === 'other') { showSelect(); }
      else if (act === 'home') { goHome(); }
    });
  }
  function ensureBoardWorld() {
    if (S.boardWorld) return;
    S.boardWorld = PartyWorld.board(renderer);
    S.boardWorld.setPlayers(players);
    S.boardWorld.hopDur = 0.24 / Math.min(Math.max(1, App.timeScale), 2.4);
  }
  function onBoardMiniDone() {
    const last = BD && BD.round >= BD.rounds;
    disposeGame();
    $('mgFinal').classList.remove('on');
    if (last) { startCeremony(); return; }
    BD.round++; BD.cur = 0;
    ensureBoardWorld();
    setScreen('board');
    updateRoundChip(); hideToast();
    beginBoardTurn();
  }
  function minigameTick(rdt, animDt) {
    if (!MG) return;
    const g = MG.game;
    if (MG.phase === 'intro') {
      MG.t += rdt;
      if (MG.t >= MG.intro) beginAttempt(0);
    } else if (MG.phase === 'play') {
      MG.t += rdt * App.timeScale;
      const gdt = Math.min(0.3, rdt * App.timeScale);
      g.running = true; g.t = MG.t;
      // 출연 동물: 진행 중인 친구의 이름표는 숨기고, 구경하는 친구들은 신나게 응원
      const actIdx = MG.order[Math.min(MG.ti, 3)];
      if (g.cast) g.cast.forEach(function (a, i) {
        if (a.userData.tag) a.userData.tag.visible = (i !== actIdx);
        if (i !== actIdx && a.userData.home) {
          const home = a.userData.home; const ph = MG.t * 2.2 + i * 1.3;
          a.position.y = home.y + Math.abs(Math.sin(ph)) * 0.055;
          P3.cheer(a, 2.25 + Math.sin(ph * 2.1) * 0.32);
        }
      });
      g.tick(gdt, MG.t);
      $('mgTimer').textContent = fmtTime(Math.max(0, MG.dur - MG.t));
      $('mgScore').textContent = g.score;
      updateMiniLive();
      if (g.done || MG.t >= MG.dur) endAttempt();
    } else if (MG.phase === 'result') {
      if (MG.game.stage) MG.game.stage.update(animDt, MG.t);
      MG.resT += rdt;
      if (MG.resT >= 1.15 / Math.min(Math.max(1, App.timeScale), 2)) {
        $('mgResult').classList.remove('on');
        if (MG.ti < 3) beginAttempt(MG.ti + 1); else finishSession();
      }
    } else if (MG.phase === 'done') {
      if (g.stage) g.stage.update(animDt, MG.t);
      if (g.cast) g.cast.forEach(function (a, i) { const home = a.userData.home || { y: 0 }; const ph = MG.t * 3 + i; a.position.y = home.y + Math.abs(Math.sin(ph)) * 0.06; if (a.userData.tag) a.userData.tag.visible = true; });
    }
  }
  function popText(text, col) {
    const layer = $('popLayer'); if (!layer) return;
    const el = document.createElement('div');
    el.className = 'pop'; el.textContent = text;
    el.style.setProperty('--pc', col || '#ff8a3c');
    layer.appendChild(el);
    while (layer.children.length > 4) layer.removeChild(layer.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
    Snd.play('pop');
  }

  /* ══════════ 시상식 ══════════ */
  function startCeremony() {
    clearTimers(); disposeGame(); disposeBoard();
    const order = players.map(function (p) { return p.idx; }).sort(function (a, b) {
      return (players[b].stars - players[a].stars) || (players[b].coins - players[a].coins) || (a - b);
    });
    const results = order.map(function (idx) { return { idx: idx, animal: players[idx].animal }; });
    disposeCere();
    S.cereWorld = PartyWorld.ceremony(renderer, results);
    setScreen('ceremony');
    const win = players[order[0]], info = P3.animalInfo(win.animal);
    $('cereTitle').textContent = '우승! ' + PC[win.idx].id + ' · ' + info.emoji + ' ' + info.name + (win.ai ? ' (AI)' : '');
    $('cereSub').textContent = '⭐ 보석 별 ' + win.stars + '개 · 🪙 코인 ' + win.coins + '개';
    const MEDAL = ['🥇', '🥈', '🥉', '4'];
    $('cereRows').innerHTML = order.map(function (idx, r) {
      const p = players[idx], inf = P3.animalInfo(p.animal);
      return '<div class="f-row' + (r === 0 ? ' top1' : '') + '"><div class="f-rank">' + MEDAL[r] + '</div>' +
        '<div class="f-badge" style="--cA:' + PC[idx].badgeA + ';--cB:' + PC[idx].badgeB + '">' + PC[idx].id + '</div>' +
        '<div class="f-who"><em>' + inf.emoji + '</em>' + inf.name + (p.ai ? '<span class="p-ai">AI</span>' : '') + '</div>' +
        '<div class="f-score">⭐ ' + p.stars + ' · 🪙 ' + p.coins + '</div></div>';
    }).join('');
    $('cereBtns').innerHTML = '<button class="fbtn" data-cact="again">🎲 한 판 더!</button><button class="fbtn gray" data-cact="home">🏠 동물 다시 고르기</button>';
    Snd.play('win');
  }
  function bindCeremony() {
    $('cereBtns').addEventListener('click', function (e) {
      const el = e.target.closest('[data-cact]'); if (!el) return;
      Snd.play('tap');
      if (el.dataset.cact === 'again') startBoard(); else goHome();
    });
  }

  /* ══════════ 입력 ══════════ */
  canvas.addEventListener('pointerdown', function (ev) {
    Snd.ensure();
    if (S.screen === 'minigame' && MG && MG.phase === 'play' && MG.game) {
      const idx = MG.order[MG.ti];
      if (players[idx].ai) return;
      const rect = canvas.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera({ x: nx, y: ny }, MG.game.camera);
      MG.game.tap(raycaster, nx, ny);
    } else if (S.screen === 'home' && S.home) {
      const rect = canvas.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera({ x: nx, y: ny }, camera);
      const hit = raycaster.intersectObjects(S.home.animals.map(function (o) { return o.a; }), true);
      if (hit.length) { const kind = pickAnimalFrom3D(hit[0].object); if (kind) assignAnimal(kind); }
    }
  });
  $('btnRoll').addEventListener('click', function () { Snd.ensure(); rollDice(); });
  $('btnMute').addEventListener('click', function () {
    Snd.muted = !Snd.muted;
    $('btnMute').textContent = Snd.muted ? '🔇' : '🔊';
    $('btnMute').classList.toggle('off', Snd.muted);
    if (!Snd.muted) Snd.play('tap');
  });
  function toggleFs() {
    try {
      if (!document.fullscreenElement) { (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement); }
      else { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
    } catch (e) { }
  }
  $('btnFs').addEventListener('click', toggleFs);
  window.addEventListener('keydown', function (ev) {
    if (ev.code === 'Space' || ev.code === 'Enter') {
      const screen = S.screen;
      if (screen === 'board' && BD && BD.phase === 'idle' && !players[BD.cur].ai) { ev.preventDefault(); rollDice(); }
      else if (screen === 'minigame' && MG && MG.phase === 'play' && !players[MG.order[MG.ti]].ai) {
        ev.preventDefault();
        if (MG.game && MG.game.tap) { raycaster.setFromCamera({ x: 0, y: 0 }, MG.game.camera); MG.game.tap(raycaster, 0, 0); }
      }
    }
  });

  /* ══════════ 메인 루프 ══════════ */
  let last = performance.now() / 1000, time = 0, frames = 0;
  function loop(nowMs) {
    const now = nowMs / 1000;
    let rdt = Math.min(0.35, Math.max(0.001, now - last)); last = now;
    time += rdt;
    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= rdt;
      if (timers[i].t <= 0) { const fn = timers[i].fn; timers.splice(i, 1); try { fn(); } catch (e) { console.error(e); } }
    }
    const animDt = Math.min(ANIM_CAP, rdt);
    if (ctxLost) { if (!window.__STOP_LOOP) requestAnimationFrame(loop); return; }
    let sc = null, cam = camera;
    if (S.screen === 'home' && S.home) { S.home.update(animDt, time); sc = S.home.scene; }
    else if (S.screen === 'board' && S.boardWorld) { S.boardWorld.update(animDt, time); sc = S.boardWorld.scene; }
    else if (S.screen === 'select' && S.selectWorld) { S.selectWorld.update(animDt, time); sc = S.selectWorld.scene; }
    else if (S.screen === 'ceremony' && S.cereWorld) { S.cereWorld.update(animDt, time); sc = S.cereWorld.scene; }
    else if (S.screen === 'minigame' && MG) { minigameTick(rdt, animDt); sc = MG.game.scene; cam = MG.game.camera; }
    if (sc && !ctxLost) { try { renderer.render(sc, cam); } catch (e) { console.error(e); } }
    frames++; window.__frames = frames;
    if (frames >= 2 && S.screen !== 'loading') window.__READY = true;
    if (!window.__STOP_LOOP) requestAnimationFrame(loop);
  }

  /* ══════════ 디버그/검증 API ══════════ */
  window.__APP = {
    get screen() { return S.screen; },
    get mg() {
      if (!MG) return null;
      return { id: MG.id, phase: MG.phase, ti: MG.ti, t: MG.t, dur: MG.dur, scores: MG.scores.slice(), score: MG.game ? MG.game.score : 0, active: MG.order[Math.min(MG.ti, 3)], ai: players[MG.order[Math.min(MG.ti, 3)]].ai, opts: MG.opts, final: MG.final };
    },
    get bd() { return BD ? { round: BD.round, rounds: BD.rounds, cur: BD.cur, phase: BD.phase, die: BD.dieVal } : null; },
    get players() { return players.map(function (p) { return { id: PC[p.idx].id, animal: p.animal, ai: p.ai, coins: p.coins, stars: p.stars, pos: p.pos }; }); },
    get state() { return { screen: S.screen, homeSel: S.homeSel, humans: App.humanCount, rounds: App.rounds, timeScale: App.timeScale, lite: App.lite, ctxLost: ctxLost, lost: window.__ctxLost || 0, restored: window.__ctxRestored || 0 }; },
    gameIds: function () { return PG.metaList(); },
    animals: function () { return P3.ANIMALS; },
    setOptions: function (hc, rounds) { if (hc) App.humanCount = hc; if (rounds) App.rounds = rounds; players.forEach(function (p) { p.ai = p.idx >= App.humanCount; }); if (S.screen === 'home') renderHomeUI(); },
    setTimeScale: function (v) { App.timeScale = v || 1; },
    goHome: goHome, showSelect: showSelect, startBoard: startBoard, rollDice: rollDice,
    startArenaGame: function (id) { startMinigame(id, { mode: 'arena' }); },
    closeFinal: function (act) {
      const b = $('finalBtns').querySelector('[data-act="' + (act || 'next') + '"]');
      if (b) b.click();
    },
    mem: function () { return { geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, programs: renderer.info.programs.length, calls: renderer.info.render.calls }; },
    sceneCounts: function () {
      let mesh = 0, tex = 0;
      const sc = S.screen === 'minigame' && MG ? MG.game.scene : (S.screen === 'home' ? (S.home && S.home.scene) : (S.screen === 'board' ? (S.boardWorld && S.boardWorld.scene) : (S.screen === 'select' ? (S.selectWorld && S.selectWorld.scene) : (S.cereWorld && S.cereWorld.scene))));
      if (sc) sc.traverse(function (o) { if (o.isMesh || o.isSprite) mesh++; });
      return { screen: S.screen, objects: mesh };
    }
  };

  /* ══════════ 부트 ══════════ */
  bindHome(); bindSelect(); bindFinal(); bindCeremony();
  Promise.all([
    document.fonts.load('400 48px JuaK'), document.fonts.load('800 20px PretendardK'), document.fonts.load('700 20px PretendardK')
  ]).catch(function () { }).then(function () {
    resize();
    ensureHome();
    setScreen('home');
    renderHomeUI();
    requestAnimationFrame(loop);
  });
})();
