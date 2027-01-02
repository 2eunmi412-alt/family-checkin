/* 공통 3D 스튜디오 헬퍼 (Three.js r160 global build) */
(function () {
  const T = THREE;
  const M3 = {};

  /* ---------- deterministic RNG ---------- */
  M3.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  /* ---------- canvas helpers ---------- */
  M3.canvasTex = function (w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    draw(g, w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  M3.bgTexture = function (stops, glows) {
    return M3.canvasTex(640, 400, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      stops.forEach((s) => gr.addColorStop(s[0], s[1]));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      (glows || []).forEach((b) => {
        const rg = g.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, b.r * w);
        rg.addColorStop(0, b.c0); rg.addColorStop(1, b.c1);
        g.fillStyle = rg; g.fillRect(0, 0, w, h);
      });
    });
  };

  /* ---------- env map: equirect gradient with soft studio windows ---------- */
  M3.studioEnv = function (renderer, opts) {
    opts = opts || {};
    const top = opts.top || '#fff7ee';
    const mid = opts.mid || '#ffe9dc';
    const bot = opts.bot || '#ffd9c9';
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d', { willReadFrequently: true });
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, top); gr.addColorStop(0.5, mid); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    // soft light boxes
    function blob(x, y, rx, ry, a) {
      g.save();
      g.translate(x, y); g.scale(rx, ry);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, 'rgba(255,255,255,' + a + ')');
      rg.addColorStop(0.55, 'rgba(255,250,240,' + a * 0.55 + ')');
      rg.addColorStop(1, 'rgba(255,250,240,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    blob(250, 120, 190, 110, 0.95);   // big key window
    blob(760, 150, 150, 100, 0.7);    // second window
    blob(520, 40, 420, 90, 0.55);     // ceiling softbox
    blob(930, 300, 130, 120, 0.35);   // bounce
    blob(80, 330, 120, 100, 0.3);
    if (opts.tint) {
      g.fillStyle = opts.tint; g.globalCompositeOperation = 'multiply';
      g.fillRect(0, 0, 1024, 512);
      g.globalCompositeOperation = 'source-over';
    }
    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.colorSpace = T.SRGBColorSpace;
    const pm = new T.PMREMGenerator(renderer);
    const rt = pm.fromEquirectangular(tex);
    tex.dispose(); pm.dispose();
    return rt.texture;
  };

  /* ---------- materials ---------- */
  M3.std = function (color, o) {
    o = o || {};
    const m = new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.6 }, o));
    return m;
  };
  M3.pbr = function (color, o) {
    o = o || {};
    return new T.MeshPhysicalMaterial(Object.assign({
      color: color, roughness: 0.35, metalness: 0.0, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.6
    }, o));
  };
  M3.gloss = function (color, o) {
    o = o || {};
    return new T.MeshPhysicalMaterial(Object.assign({
      color: color, roughness: 0.16, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.15
    }, o));
  };
  M3.crystal = function (color, o) {
    o = o || {};
    return new T.MeshPhysicalMaterial(Object.assign({
      color: color, roughness: 0.04, metalness: 0.0, transmission: 0.92, thickness: 0.5, ior: 1.52,
      clearcoat: 1.0, clearcoatRoughness: 0.03, transparent: false, envMapIntensity: 1.5,
      attenuationColor: new T.Color(color), attenuationDistance: 1.4
    }, o));
  };
  M3.glass = function (o) {
    o = o || {};
    return new T.MeshPhysicalMaterial(Object.assign({
      color: 0xffffff, roughness: 0.03, metalness: 0.0, transmission: 1.0, thickness: 0.35, ior: 1.48,
      clearcoat: 1.0, clearcoatRoughness: 0.02, transparent: true, opacity: 1.0,
      envMapIntensity: 1.35, specularIntensity: 1.0, side: T.DoubleSide
    }, o));
  };
  M3.glowMat = function (colorHex) {
    return new T.MeshBasicMaterial({ color: colorHex, toneMapped: false });
  };

  /* ---------- geometry helpers ---------- */
  M3.roundRectShape = function (w, h, r) {
    const s = new T.Shape();
    const x = -w / 2, y = -h / 2;
    r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  // rounded box centred at origin. w=x, h=y, d=z
  M3.rboxGeo = function (w, h, d, r, bevel) {
    r = r == null ? 0.12 : r;
    bevel = bevel == null ? Math.min(0.05, d * 0.25) : bevel;
    const shape = M3.roundRectShape(Math.max(0.001, w - bevel * 2), Math.max(0.001, h - bevel * 2), Math.max(0.001, r - bevel));
    const g = new T.ExtrudeGeometry(shape, {
      depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 4, curveSegments: 10
    });
    g.translate(0, 0, -(d - bevel * 2) / 2);
    g.computeVertexNormals();
    return g;
  };
  M3.heartShape = function (s) {
    const sh = new T.Shape();
    sh.moveTo(0, -0.52 * s);
    sh.bezierCurveTo(0.12 * s, -0.34 * s, 0.52 * s, -0.08 * s, 0.52 * s, 0.2 * s);
    sh.bezierCurveTo(0.52 * s, 0.46 * s, 0.24 * s, 0.56 * s, 0, 0.3 * s);
    sh.bezierCurveTo(-0.24 * s, 0.56 * s, -0.52 * s, 0.46 * s, -0.52 * s, 0.2 * s);
    sh.bezierCurveTo(-0.52 * s, -0.08 * s, -0.12 * s, -0.34 * s, 0, -0.52 * s);
    return sh;
  };
  M3.heartGeo = function (s, d, bevel) {
    s = s == null ? 1 : s; d = d == null ? 0.18 : d; bevel = bevel == null ? Math.min(0.05, d * 0.35) : bevel;
    const g = new T.ExtrudeGeometry(M3.heartShape(s), {
      depth: Math.max(0.001, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9,
      bevelSegments: 4, curveSegments: 14
    });
    g.translate(0, 0, -(d - bevel * 2) / 2);
    g.computeVertexNormals();
    return g;
  };
  M3.starShape = function (outer, inner, points) {
    const s = new T.Shape();
    const n = points || 5;
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  };
  M3.starGeo = function (outer, inner, d, bevel) {
    d = d == null ? 0.14 : d; bevel = bevel == null ? Math.min(0.035, d * 0.3) : bevel;
    const g = new T.ExtrudeGeometry(M3.starShape(outer, inner, 5), {
      depth: Math.max(0.001, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 3, curveSegments: 8
    });
    g.translate(0, 0, -(d - bevel * 2) / 2);
    g.computeVertexNormals();
    return g;
  };

  /* lathe from array of [radius, y] */
  M3.lathe = function (pts, seg) {
    const v = pts.map((p) => new T.Vector2(Math.max(0.0001, p[0]), p[1]));
    const g = new T.LatheGeometry(v, seg || 64);
    g.computeVertexNormals();
    return g;
  };

  /* soft round glow sprite */
  M3.glowSprite = function (hex, size, opacity) {
    const c = hex.replace('#', '');
    const r = parseInt(c.substring(0, 2), 16), gg = parseInt(c.substring(2, 4), 16), b = parseInt(c.substring(4, 6), 16);
    const tex = M3.canvasTex(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.18, 'rgba(' + r + ',' + gg + ',' + b + ',1)');
      gr.addColorStop(0.45, 'rgba(' + r + ',' + gg + ',' + b + ',0.45)');
      gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    const m = new T.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: opacity == null ? 1 : opacity, toneMapped: false });
    const s = new T.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  };

  /* 4-point sparkle sprite */
  M3.sparkleSprite = function (hex, size, opacity) {
    const c = hex.replace('#', '');
    const r = parseInt(c.substring(0, 2), 16), gg = parseInt(c.substring(2, 4), 16), b = parseInt(c.substring(4, 6), 16);
    const tex = M3.canvasTex(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 60);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.2, 'rgba(' + r + ',' + gg + ',' + b + ',0.9)');
      gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      // cross rays
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath();
      g.moveTo(64, 4); g.quadraticCurveTo(70, 58, 124, 64); g.quadraticCurveTo(70, 70, 64, 124);
      g.quadraticCurveTo(58, 70, 4, 64); g.quadraticCurveTo(58, 58, 64, 4); g.fill();
    });
    const m = new T.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: opacity == null ? 1 : opacity, toneMapped: false });
    const s = new T.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  };

  /* mesh helper: add mesh to parent with pos/rot/scale */
  M3.add = function (parent, geo, mat, pos, o) {
    const m = new T.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    o = o || {};
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.scale) { if (typeof o.scale === 'number') m.scale.setScalar(o.scale); else m.scale.set(o.scale[0], o.scale[1], o.scale[2]); }
    if (o.cast !== false) m.castShadow = true;
    if (o.recv !== false) m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  M3.shadow = function (root) {
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return root;
  };

  /* ---------- studio lights ---------- */
  M3.lights = function (scene, o) {
    o = o || {};
    const hemi = new T.HemisphereLight(o.sky || 0xfff5ec, o.ground || 0xffd8c6, o.hemi == null ? 1.15 : o.hemi);
    scene.add(hemi);
    const key = new T.DirectionalLight(o.keyColor || 0xfff0dc, o.key == null ? 2.5 : o.key);
    key.position.set(o.keyX == null ? -4.6 : o.keyX, o.keyY == null ? 7.8 : o.keyY, o.keyZ == null ? 5.6 : o.keyZ);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const c = o.shadowSize || 6.5;
    key.shadow.camera.left = -c; key.shadow.camera.right = c;
    key.shadow.camera.top = c; key.shadow.camera.bottom = -c;
    key.shadow.camera.near = 1; key.shadow.camera.far = 26;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 3.5;
    scene.add(key);
    scene.add(key.target);
    const fill = new T.DirectionalLight(o.fillColor || 0xffe3ef, o.fill == null ? 0.85 : o.fill);
    fill.position.set(5.5, 4.2, 4.5);
    scene.add(fill);
    const rim = new T.DirectionalLight(o.rimColor || 0xdcebff, o.rim == null ? 0.7 : o.rim);
    rim.position.set(2.5, 5.2, -6.0);
    scene.add(rim);
    return { hemi, key, fill, rim };
  };

  /* ---------- renderer / stage ---------- */
  M3.init = function (opts) {
    opts = opts || {};
    const canvas = document.getElementById('cv');
    const renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    const W = 1280, H = 800;
    renderer.setPixelRatio(opts.dpr || 2);
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposure == null ? 1.08 : opts.exposure;
    renderer.outputColorSpace = T.SRGBColorSpace;

    const scene = new T.Scene();
    scene.background = M3.bgTexture(opts.bgStops || [[0, '#fff8f0'], [0.55, '#ffecdf'], [1, '#ffd9cc']], opts.bgGlows);
    scene.environment = M3.studioEnv(renderer, opts.env);

    const camera = new T.PerspectiveCamera(opts.fov || 33, W / H, 0.1, 120);
    const cp = opts.cam || [4.6, 3.6, 7.6];
    camera.position.set(cp[0], cp[1], cp[2]);
    const la = opts.look || [0, 1.6, 0];
    camera.lookAt(la[0], la[1], la[2]);

    const L = M3.lights(scene, opts.lights);
    return { T, renderer, scene, camera, lights: L, W, H };
  };

  M3.start = function (ctx, tick) {
    let frame = 0;
    function loop(t) {
      frame++;
      if (tick) tick(t, ctx);
      ctx.renderer.render(ctx.scene, ctx.camera);
      if (frame === 3) window.__READY = true;
      if (window.__STOP_LOOP || frame >= 3) return;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  };

  window.M3 = M3;
})();
