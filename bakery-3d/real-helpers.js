/* 실물풍(리얼) 3D 시안 공통 헬퍼 — Three.js r160 global build, 로컬 전용 */
(function () {
  const T = THREE;
  const R = {};
  const TAU = Math.PI * 2;
  R.TAU = TAU;

  /* ---------- deterministic rng / noise ---------- */
  R.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  R.hash = function (x, y, seed) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  R.vnoise = function (x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = R.hash(xi, yi, seed), b = R.hash(xi + 1, yi, seed);
    const c = R.hash(xi, yi + 1, seed), d = R.hash(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  R.fbm = function (x, y, seed, oct, lac, gain) {
    let amp = 0.5, f = 1, sum = 0, norm = 0;
    oct = oct || 4; lac = lac || 2; gain = gain || 0.5;
    for (let i = 0; i < oct; i++) {
      sum += amp * R.vnoise(x * f, y * f, seed + i * 17);
      norm += amp; amp *= gain; f *= lac;
    }
    return sum / norm;
  };
  R.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  R.smooth = function (a, b, x) { const t = R.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  R.lerp = function (a, b, t) { return a + (b - a) * t; };
  R.mix3 = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

  /* ---------- textures ---------- */
  R.texture = function (canvas, opts) {
    opts = opts || {};
    const t = new T.CanvasTexture(canvas);
    t.colorSpace = opts.data ? T.NoColorSpace : (opts.linear ? T.NoColorSpace : T.SRGBColorSpace);
    t.anisotropy = opts.aniso == null ? 8 : opts.aniso;
    if (opts.repeat) {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(opts.repeat[0], opts.repeat[1]);
    } else if (opts.wrap) {
      t.wrapS = t.wrapT = T.RepeatWrapping;
    }
    t.needsUpdate = true;
    return t;
  };
  R.canvas = function (w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    draw(g, w, h, c);
    return c;
  };
  R.tex = function (w, h, draw, opts) {
    return R.texture(R.canvas(w, h, draw), opts);
  };
  // per-pixel texture. fn(x, y, w, h) -> [r,g,b] or [r,g,b,a] 0..255
  R.pixTex = function (w, h, fn, opts) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    const img = g.createImageData(w, h);
    const d = img.data;
    let k = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = fn(x, y, w, h);
        d[k++] = p[0]; d[k++] = p[1]; d[k++] = p[2]; d[k++] = p.length > 3 ? p[3] : 255;
      }
    }
    g.putImageData(img, 0, 0);
    return R.texture(c, opts);
  };

  function rgb(c) { return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
  R.rgb = rgb; R.rgba = rgba;

  /* ---------- procedural wood (map / bump / rough canvases) ---------- */
  R.woodSet = function (o) {
    o = o || {};
    const w = o.w || 1024, h = o.h || 512;
    const seed = o.seed || 7;
    const base = o.base || [126, 82, 50];
    const dark = o.dark || [72, 42, 24];
    const light = o.light || [176, 124, 78];
    const lines = o.lines == null ? 190 : o.lines;
    const knots = o.knots == null ? 1 : o.knots;

    function paint(kind) {
      const rnd = R.rng(seed * 977 + 13);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      const isB = kind === 'bump', isR = kind === 'rough';
      g.fillStyle = isB ? '#808080' : isR ? 'rgb(148,148,148)' : rgb(base);
      g.fillRect(0, 0, w, h);
      const colOf = (darkSide, k) => {
        if (isB) return darkSide ? [58, 58, 58] : [176, 176, 176];
        if (isR) return darkSide ? [182, 182, 182] : [118, 118, 118];
        return darkSide ? dark : light;
      };
      // broad tonal bands
      const nb = 26;
      for (let i = 0; i < nb; i++) {
        const y0 = rnd() * h, bh = (0.02 + rnd() * 0.10) * h;
        const ds = rnd() < 0.5;
        const cc = colOf(ds, 0);
        const a = (isB || isR ? 0.05 : 0.07) + rnd() * (isB || isR ? 0.08 : 0.12);
        const gr = g.createLinearGradient(0, y0 - bh, 0, y0 + bh);
        gr.addColorStop(0, rgba(cc, 0)); gr.addColorStop(0.5, rgba(cc, a)); gr.addColorStop(1, rgba(cc, 0));
        g.fillStyle = gr; g.fillRect(0, y0 - bh, w, bh * 2);
      }
      // knots
      for (let k = 0; k < knots; k++) {
        const kx = (0.12 + rnd() * 0.76) * w, ky = (0.15 + rnd() * 0.7) * h;
        const kr = (0.035 + rnd() * 0.05) * h;
        for (let r = 0; r < 7; r++) {
          const rx = kr * (1 + r * 0.55) * 1.9, ry = kr * (1 + r * 0.55);
          g.strokeStyle = rgba(colOf(true, 0), isB || isR ? 0.20 : 0.26 - r * 0.025);
          g.lineWidth = Math.max(1, kr * 0.12);
          g.beginPath(); g.ellipse(kx, ky, rx, ry, 0, 0, TAU); g.stroke();
        }
        const rg = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.2);
        rg.addColorStop(0, rgba(colOf(true, 0), isB || isR ? 0.25 : 0.5));
        rg.addColorStop(1, rgba(colOf(true, 0), 0));
        g.fillStyle = rg; g.beginPath(); g.ellipse(kx, ky, kr * 2.3, kr * 1.5, 0, 0, TAU); g.fill();
      }
      // flowing grain lines
      for (let i = 0; i < lines; i++) {
        const y0 = rnd() * h;
        const amp1 = (0.002 + rnd() * 0.022) * h, f1 = 1 + Math.floor(rnd() * 3), ph1 = rnd() * TAU;
        const amp2 = (0.001 + rnd() * 0.008) * h, f2 = 3 + Math.floor(rnd() * 6), ph2 = rnd() * TAU;
        const lw = 0.5 + rnd() * (isB ? 1.6 : 2.0);
        const ds = rnd() < 0.66;
        const cc = colOf(ds, 0);
        const a = (isB || isR ? 0.10 : 0.06) + rnd() * (isB || isR ? 0.22 : 0.20);
        g.strokeStyle = rgba(cc, a); g.lineWidth = lw; g.lineCap = 'round';
        g.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = y0 + amp1 * Math.sin(TAU * (x / w) * f1 + ph1) + amp2 * Math.sin(TAU * (x / w) * f2 + ph2);
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      // pores
      const np = lines * 3;
      for (let i = 0; i < np; i++) {
        const x = rnd() * w, y = rnd() * h, len = 2 + rnd() * 9;
        g.strokeStyle = rgba(colOf(true, 0), (isB || isR ? 0.18 : 0.16) + rnd() * 0.18);
        g.lineWidth = 0.5 + rnd() * 0.8;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 2); g.stroke();
      }
      // fine grain noise via ImageData
      const img = g.getImageData(0, 0, w, h), d = img.data;
      const ns = seed * 31 + (isB ? 5 : isR ? 9 : 3);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const i = (y * w + x) * 4;
          const n = (R.hash(x, y, ns) - 0.5) * (isB ? 16 : 9);
          d[i] = R.clamp(d[i] + n, 0, 255); d[i + 1] = R.clamp(d[i + 1] + n, 0, 255); d[i + 2] = R.clamp(d[i + 2] + n, 0, 255);
        }
      }
      g.putImageData(img, 0, 0);
      return c;
    }
    return { mapC: paint('map'), bumpC: paint('bump'), roughC: paint('rough') };
  };
  // Builds a set of CanvasTextures with a shared repeat
  R.woodTex = function (o, repeat) {
    o = o || {};
    const set = R.woodSet(o);
    return {
      map: R.texture(set.mapC, { repeat: repeat || [1, 1], aniso: 8 }),
      bump: R.texture(set.bumpC, { linear: true, repeat: repeat || [1, 1], aniso: 4 }),
      rough: R.texture(set.roughC, { linear: true, repeat: repeat || [1, 1], aniso: 4 })
    };
  };

  /* ---------- HDR equirect environment -> PMREM ---------- */
  R.hdrEnv = function (renderer, fn, w, h) {
    w = w || 512; h = h || 256;
    const data = new Float32Array(w * h * 4);
    let k = 0;
    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w;
        const c = fn(u, v);
        data[k++] = c[0]; data[k++] = c[1]; data[k++] = c[2]; data[k++] = 1;
      }
    }
    const dt = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
    dt.mapping = T.EquirectangularReflectionMapping;
    dt.colorSpace = T.LinearSRGBColorSpace;
    dt.minFilter = T.LinearFilter; dt.magFilter = T.LinearFilter;
    dt.generateMipmaps = false;
    dt.needsUpdate = true;
    const pm = new T.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    const rt = pm.fromEquirectangular(dt);
    dt.dispose(); pm.dispose();
    return rt.texture;
  };
  // rect soft light blob in equirect uv space; returns coverage 0..1
  R.envRect = function (u, v, cx, cy, hw, hh, soft) {
    const dx = Math.abs(u - cx), dy = Math.abs(v - cy);
    const fx = 1 - R.smooth(hw - soft, hw + soft, dx);
    const fy = 1 - R.smooth(hh - soft, hh + soft, dy);
    return fx * fy;
  };

  /* ---------- geometry helpers ---------- */
  // Sweep a tube along curve with variable radius, uv(u along, v around starting at 'up'), optional vertex colors.
  R.sweep = function (curve, radiusFn, opt) {
    opt = opt || {};
    const S = opt.segments || 64, RS = opt.radial || 12;
    const up = opt.up || new T.Vector3(0, 1, 0);
    const positions = [], uvs = [], colors = [], indices = [];
    let prevN = null;
    const P = new T.Vector3(), Tn = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3();
    for (let i = 0; i <= S; i++) {
      const t = i / S;
      curve.getPointAt(t, P); curve.getTangentAt(t, Tn).normalize();
      if (!prevN) {
        prevN = up.clone();
        if (Math.abs(prevN.dot(Tn)) > 0.97) prevN.set(1, 0, 0);
      }
      N.copy(prevN).addScaledVector(Tn, -prevN.dot(Tn)).normalize();
      B.crossVectors(Tn, N).normalize();
      prevN = N.clone();
      const r = typeof radiusFn === 'function' ? radiusFn(t) : radiusFn;
      for (let j = 0; j <= RS; j++) {
        const v = j / RS, th = v * TAU;
        const c = Math.cos(th) * r, s = Math.sin(th) * r;
        const px = P.x + N.x * c + B.x * s, py = P.y + N.y * c + B.y * s, pz = P.z + N.z * c + B.z * s;
        positions.push(px, py, pz);
        uvs.push(t * (opt.uRepeat || 1), v * (opt.vRepeat || 1));
        if (opt.colorFn) { const col = opt.colorFn(t, th, px, py, pz); colors.push(col[0], col[1], col[2]); }
      }
    }
    const row = RS + 1;
    for (let i = 0; i < S; i++) {
      for (let j = 0; j < RS; j++) {
        const a = i * row + j, b = a + row, c = a + 1, d = b + 1;
        indices.push(a, d, b, a, c, d);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    if (opt.colorFn) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };

  // Lathe with radial fluting modulation. profile: [[r,y],...]
  R.flutedLathe = function (profile, seg, flute) {
    const P = [], U = [], I = [];
    const rows = profile.length;
    for (let i = 0; i < rows; i++) {
      const r0 = profile[i][0], y = profile[i][1];
      for (let j = 0; j <= seg; j++) {
        const th = j / seg * TAU;
        let f = 1;
        if (flute) {
          const w = flute.fn ? flute.fn(i, y) : 1;
          f = 1 + flute.amp * Math.sin(th * flute.n + (flute.phase || 0)) * w;
        }
        const r = r0 * f;
        P.push(Math.cos(th) * r, y, Math.sin(th) * r);
        U.push(j / seg, i / (rows - 1));
      }
    }
    const row = seg + 1;
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const a = i * row + j, b = a + row, c = a + 1, d = b + 1;
        I.push(a, b, d, a, d, c);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  };

  // normalized UV for ShapeGeometry (planar world coords -> 0..1)
  R.normUV = function (geo) {
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
    }
    uv.needsUpdate = true;
    return geo;
  };

  // simple mesh add helper
  R.add = function (parent, geo, mat, pos, o) {
    const m = new T.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    o = o || {};
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.scale) { if (typeof o.scale === 'number') m.scale.setScalar(o.scale); else m.scale.set(o.scale[0], o.scale[1], o.scale[2]); }
    m.castShadow = o.cast !== false;
    m.receiveShadow = o.recv !== false;
    parent.add(m);
    return m;
  };

  // directional sun/studio key light with a tight shadow frustum
  R.sun = function (scene, o) {
    o = o || {};
    const l = new T.DirectionalLight(o.color || 0xffe9d2, o.intensity == null ? 3 : o.intensity);
    l.position.set(o.pos ? o.pos[0] : -4.5, o.pos ? o.pos[1] : 8.2, o.pos ? o.pos[2] : 5.2);
    if (o.target) l.target.position.set(o.target[0], o.target[1], o.target[2]);
    l.castShadow = true;
    const ms = o.mapSize || 2048;
    l.shadow.mapSize.set(ms, ms);
    const c = o.size || 5.5;
    l.shadow.camera.left = -c; l.shadow.camera.right = c;
    l.shadow.camera.top = c; l.shadow.camera.bottom = -c;
    l.shadow.camera.near = o.near == null ? 1 : o.near;
    l.shadow.camera.far = o.far == null ? 30 : o.far;
    l.shadow.bias = o.bias == null ? -0.00025 : o.bias;
    l.shadow.normalBias = o.normalBias == null ? 0.02 : o.normalBias;
    scene.add(l); scene.add(l.target);
    return l;
  };

  /* ---------- renderer / stage ---------- */
  R.init = function (o) {
    const canvas = document.getElementById('cv');
    const renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    const W = 1280, H = 800;
    renderer.setPixelRatio(o.dpr || 2);
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = o.exposure == null ? 1.0 : o.exposure;
    renderer.outputColorSpace = T.SRGBColorSpace;

    const scene = new T.Scene();
    if (o.background) scene.background = o.background;
    if (o.envFn) scene.environment = R.hdrEnv(renderer, o.envFn, o.envW || 512, o.envH || 256);
    const camera = new T.PerspectiveCamera(o.fov || 32, W / H, 0.1, 120);
    camera.position.set(o.cam[0], o.cam[1], o.cam[2]);
    camera.lookAt(o.look[0], o.look[1], o.look[2]);
    return { T, renderer, scene, camera, W, H };
  };

  R.start = function (ctx) {
    let frame = 0;
    function loop() {
      frame++;
      ctx.renderer.render(ctx.scene, ctx.camera);
      if (frame === 2) window.__READY = true;
      if (frame >= 2) return;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  };

  window.R = R;
})();
