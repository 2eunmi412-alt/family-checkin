/* ============================================================
   우리 집 3D 복셀 빌더 — 동숲·심즈풍 85종 메가 확장팩 (mega.js)
   - 둥근 박스·구·원통·캡슐·토러스·아치·쐐기 지붕 파츠 DSL
   - 아이템별 병합 지오메트리 캐시 (64×64 청크 메싱에 그대로 추가)
   - 미니 기차(기관차·객차) 파츠 & 지오메트리
============================================================ */
(function(){
'use strict';
const T = window.THREE;
if(!T) return;

/* ---------- color cache (linear, same as THREE.Color(hex)) ---------- */
const _c3 = new T.Color();
const _colCache = new Map();
function lin(hex){
  let c = _colCache.get(hex);
  if(!c){ _c3.set(hex); c = [_c3.r, _c3.g, _c3.b]; _colCache.set(hex, c); }
  return c;
}
const clampv = (v,a,b)=> v<a?a:v>b?b:v;
const round3 = v => (+v).toFixed(3);

/* ============================================================
   PART GEOMETRY (cached per parameter set)
============================================================ */
const _pg = new Map();

function archGeo(w,h,d,r){
  const hw = w/2, rad = hw, y0 = -h/2, y1 = h/2 - rad;
  const sh = new T.Shape();
  sh.moveTo(-hw,y0); sh.lineTo(-hw,y1); sh.absarc(0,y1,rad,Math.PI,0,true); sh.lineTo(hw,y0); sh.closePath();
  const rr = Math.min(r || 0.02, d/2 - 0.002, 0.05);
  const g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.012, d - 2*rr), bevelEnabled: rr > 0.003,
    bevelThickness: rr, bevelSize: rr*0.8, bevelSegments: 2, curveSegments: 10 });
  g.translate(0,0,-(d - 2*rr)/2);
  return g;
}
/* right-triangle prism: width w along X, high edge at z=-d/2 (y=h) sloping down to z=+d/2 (y=0) */
function wedgeGeo(w,h,d,bev){
  const b = Math.max(0.002, Math.min(bev, w/2-0.006, d/2-0.006, h/2-0.006));
  const sh = new T.Shape();
  sh.moveTo(-d/2, 0); sh.lineTo(d/2 - 0.004, 0); sh.lineTo(-d/2, h - 0.004); sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.012, w - 2*b), bevelEnabled: b > 0.003,
    bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.translate(0,0,-(w - 2*b)/2);
  g.rotateY(-Math.PI/2);   // old x(slope) -> z, old z(extrude) -> -x
  return g;
}
/* symmetric ridge prism: ridge along X at z=0, peak y=h */
function gableGeo(w,h,d,bev){
  const b = Math.max(0.002, Math.min(bev, w/2-0.006, d/2-0.006, h/2-0.006));
  const sh = new T.Shape();
  sh.moveTo(-d/2, 0); sh.lineTo(d/2, 0); sh.lineTo(0.004, h - 0.004); sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.012, w - 2*b), bevelEnabled: b > 0.003,
    bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.translate(0,0,-(w - 2*b)/2);
  g.rotateY(-Math.PI/2);
  return g;
}
function extGeo(pts, depth, bev){
  const b = Math.max(0.002, Math.min(bev || 0.01, depth/2 - 0.006));
  const sh = new T.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for(let i=1;i<pts.length;i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.012, depth - 2*b), bevelEnabled: b > 0.003,
    bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.translate(0,0,-(depth - 2*b)/2);
  return g;
}

function partGeo(p){
  let key, g;
  switch(p.t){
    case 'b': {
      const w=p.w, h=p.h, d=p.d;
      const r = Math.max(0.003, Math.min(p.r === undefined ? 0.03 : p.r, w/2-0.002, h/2-0.002, d/2-0.002));
      const seg = p.seg || 2;
      key = 'b|'+round3(w)+'_'+round3(h)+'_'+round3(d)+'_'+round3(r)+'_'+seg;
      if(_pg.has(key)) return _pg.get(key);
      g = new T.BoxGeometry(w,h,d,seg,seg,seg);
      const pos = g.attributes.position, nor = g.attributes.normal;
      const ix = w/2 - r, iy = h/2 - r, iz = d/2 - r;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
        const cx=clampv(x,-ix,ix), cy=clampv(y,-iy,iy), cz=clampv(z,-iz,iz);
        let dx=x-cx, dy=y-cy, dz=z-cz; const L=Math.hypot(dx,dy,dz)||1;
        dx/=L; dy/=L; dz/=L;
        pos.setXYZ(i, cx+dx*r, cy+dy*r, cz+dz*r);
        nor.setXYZ(i, dx, dy, dz);
      }
      pos.needsUpdate = true; nor.needsUpdate = true;
      break;
    }
    case 's': {
      const ws = p.ws || 12, hs = p.hs || 9;
      const extra = [p.ps||0, p.pl===undefined?Math.PI*2:p.pl, p.ts0||0, p.tl===undefined?Math.PI:p.tl].map(round3).join('_');
      key = 's|'+round3(p.r)+'|'+ws+'_'+hs+'|'+extra;
      if(_pg.has(key)) return _pg.get(key);
      g = new T.SphereGeometry(p.r, ws, hs, p.ps||0, p.pl===undefined?Math.PI*2:p.pl, p.ts0||0, p.tl===undefined?Math.PI:p.tl);
      break;
    }
    case 'c': {
      const seg = p.seg || 14;
      key = 'c|'+round3(p.rt)+'_'+round3(p.rb)+'_'+round3(p.h)+'_'+seg+'_'+(p.open?1:0);
      if(_pg.has(key)) return _pg.get(key);
      g = new T.CylinderGeometry(p.rt, p.rb, p.h, seg, 1, !!p.open);
      break;
    }
    case 'cap': {
      key = 'cap|'+round3(p.r)+'_'+round3(p.len);
      if(_pg.has(key)) return _pg.get(key);
      g = new T.CapsuleGeometry(p.r, p.len, 4, 10);
      break;
    }
    case 'tor': {
      const rs = p.rs || 8, ts = p.ts || 18, arc = p.arc === undefined ? Math.PI*2 : p.arc;
      key = 'tor|'+round3(p.R)+'_'+round3(p.tb)+'_'+rs+'_'+ts+'_'+round3(arc);
      if(_pg.has(key)) return _pg.get(key);
      g = new T.TorusGeometry(p.R, p.tb, rs, ts, arc);
      break;
    }
    case 'cone': {
      const seg = p.seg || 14;
      key = 'cone|'+round3(p.r)+'_'+round3(p.h)+'_'+seg;
      if(_pg.has(key)) return _pg.get(key);
      g = new T.ConeGeometry(p.r, p.h, seg);
      break;
    }
    case 'arch': {
      key = 'arch|'+round3(p.w)+'_'+round3(p.h)+'_'+round3(p.d)+'_'+round3(p.r||0.02);
      if(_pg.has(key)) return _pg.get(key);
      g = archGeo(p.w, p.h, p.d, p.r);
      break;
    }
    case 'wedge': {
      key = 'wedge|'+round3(p.w)+'_'+round3(p.h)+'_'+round3(p.d)+'_'+round3(p.bev===undefined?0.04:p.bev);
      if(_pg.has(key)) return _pg.get(key);
      g = wedgeGeo(p.w, p.h, p.d, p.bev===undefined?0.04:p.bev);
      break;
    }
    case 'gable': {
      key = 'gable|'+round3(p.w)+'_'+round3(p.h)+'_'+round3(p.d)+'_'+round3(p.bev===undefined?0.04:p.bev);
      if(_pg.has(key)) return _pg.get(key);
      g = gableGeo(p.w, p.h, p.d, p.bev===undefined?0.04:p.bev);
      break;
    }
    case 'ext': {
      key = 'ext|'+p.pts.map(a=>a[0]+','+a[1]).join(';')+'|'+round3(p.depth)+'|'+round3(p.bev||0.01);
      if(_pg.has(key)) return _pg.get(key);
      g = extGeo(p.pts, p.depth, p.bev);
      break;
    }
    default:
      return null;
  }
  try { g.computeBoundingBox(); g.computeBoundingSphere(); } catch(e){}
  _pg.set(key, g);
  return g;
}

/* ============================================================
   PART KIT — compact builder helpers (mock-compatible signatures)
   b(w,h,d,r,color,x,y,z,o)  s(rad,color,x,y,z,o)  c(rt,rb,h,color,x,y,z,o)
   cap(rad,len,color,x,y,z,o)  tor(R,t,color,x,y,z,o)  cone(rad,h,color,x,y,z,o)
   arch(w,h,d,r,color,x,y,z,o)  wedge(w,h,d,color,x,y,z,o)  gable(w,h,d,color,x,y,z,o)
   ext(pts,depth,bev,color,x,y,z,o)
   options: rx, ry, rz, sx, sy, sz, seg, op (transparent), e (emissive glow color)
============================================================ */
function makeKit(out, ox, oy, oz){
  ox = ox||0; oy = oy||0; oz = oz||0;
  const push = o => { out.push(o); return o; };
  const K = {
    b:(w,h,d,r,c,x,y,z,o)=>push(Object.assign({t:'b',w,h,d,r,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    s:(r,c,x,y,z,o)=>push(Object.assign({t:'s',r,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    c:(rt,rb,h,c,x,y,z,o)=>push(Object.assign({t:'c',rt,rb,h,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    cap:(r,len,c,x,y,z,o)=>push(Object.assign({t:'cap',r,len,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    tor:(R,TR,c,x,y,z,o)=>push(Object.assign({t:'tor',R,tb:TR,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    cone:(r,h,c,x,y,z,o)=>push(Object.assign({t:'cone',r,h,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    arch:(w,h,d,r,c,x,y,z,o)=>push(Object.assign({t:'arch',w,h,d,r,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    wedge:(w,h,d,c,x,y,z,o)=>push(Object.assign({t:'wedge',w,h,d,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    gable:(w,h,d,c,x,y,z,o)=>push(Object.assign({t:'gable',w,h,d,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    ext:(pts,depth,bev,c,x,y,z,o)=>push(Object.assign({t:'ext',pts,depth,bev,c,x:x+ox,y:y+oy,z:z+oz}, o||{})),
    at:(dx,dy,dz)=>makeKit(out, ox+dx, oy+dy, oz+dz)
  };
  return K;
}

/* ============================================================
   MERGE (parts -> typed arrays per material bucket) + cache
============================================================ */
const _M = new T.Matrix4(), _M2 = new T.Matrix4(), _MV = new T.Vector3();
function partMatrix(p, base, out){
  _M.makeTranslation(p.x||0, p.y||0, p.z||0);
  if(p.ry){ _M2.makeRotationY(p.ry); _M.multiply(_M2); }
  if(p.rx){ _M2.makeRotationX(p.rx); _M.multiply(_M2); }
  if(p.rz){ _M2.makeRotationZ(p.rz); _M.multiply(_M2); }
  if(p.sx !== undefined || p.sy !== undefined || p.sz !== undefined){
    _M2.makeScale(p.sx===undefined?1:p.sx, p.sy===undefined?1:p.sy, p.sz===undefined?1:p.sz);
    _M.multiply(_M2);
  }
  return out.multiplyMatrices(base, _M);
}
function partsBBox(parts){
  const bb = { min:{x:1e9,y:1e9,z:1e9}, max:{x:-1e9,y:-1e9,z:-1e9} };
  const I = new T.Matrix4(), M = new T.Matrix4();
  for(const p of parts){
    let geo; try { geo = partGeo(p); } catch(e){ continue; }
    if(!geo) continue;
    if(!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox;
    if(!b) continue;
    partMatrix(p, I, M);
    for(let i=0;i<8;i++){
      _MV.set(i&1 ? b.max.x : b.min.x, i&2 ? b.max.y : b.min.y, i&4 ? b.max.z : b.min.z).applyMatrix4(M);
      if(_MV.x < bb.min.x) bb.min.x = _MV.x; if(_MV.x > bb.max.x) bb.max.x = _MV.x;
      if(_MV.y < bb.min.y) bb.min.y = _MV.y; if(_MV.y > bb.max.y) bb.max.y = _MV.y;
      if(_MV.z < bb.min.z) bb.min.z = _MV.z; if(_MV.z > bb.max.z) bb.max.z = _MV.z;
    }
  }
  return bb;
}

function mergeParts(parts, opts){
  opts = opts || {};
  const fit = opts.fit === undefined ? 1.0 : opts.fit;
  const bb = partsBBox(parts);
  const sizeX = bb.max.x - bb.min.x, sizeY = bb.max.y - bb.min.y, sizeZ = bb.max.z - bb.min.z;
  let s = 1;
  let cx = 0, cz = 0;
  if(opts.anchor){
    if(opts.scale !== undefined) s = opts.scale;
  } else {
    if(opts.scale !== undefined) s = opts.scale;
    else {
      const mx = Math.max(sizeX, sizeZ);
      if(mx > fit) s = fit / mx;
      if(opts.fitH && sizeY * s > opts.fitH) s = opts.fitH / sizeY;
    }
    cx = (bb.min.x + bb.max.x) / 2;
    cz = (bb.min.z + bb.max.z) / 2;
  }
  const shiftY = bb.min.y < 0 ? -bb.min.y * s : 0;
  const base = new T.Matrix4().makeRotationY(-(opts.rot||0) * Math.PI/2);
  base.multiply(new T.Matrix4().makeTranslation(-cx*s, shiftY, -cz*s));
  base.multiply(new T.Matrix4().makeScale(s,s,s));
  const acc = {
    opaque:{pos:[],nor:[],col:[],idx:[]},
    glow:{pos:[],nor:[],col:[],idx:[]},
    trans:{pos:[],nor:[],col:[],idx:[]}
  };
  const M = new T.Matrix4();
  for(const p of parts){
    let geo; try { geo = partGeo(p); } catch(e){ continue; }
    if(!geo) continue;
    partMatrix(p, base, M);
    const posA = geo.attributes.position, norA = geo.attributes.normal;
    if(!posA || !norA) continue;
    const isTrans = p.op !== undefined && p.op < 1;
    const isGlow = !!p.e;
    const dst = isTrans ? acc.trans : (isGlow ? acc.glow : acc.opaque);
    const c = isGlow ? lin(p.e === true ? p.c : p.e) : lin(p.c);
    const off = dst.pos.length / 3;
    for(let i=0;i<posA.count;i++){
      _MV.set(posA.getX(i), posA.getY(i), posA.getZ(i)).applyMatrix4(M);
      dst.pos.push(_MV.x, _MV.y, _MV.z);
      _MV.set(norA.getX(i), norA.getY(i), norA.getZ(i));
      _MV.transformDirection(M);
      dst.nor.push(_MV.x, _MV.y, _MV.z);
      dst.col.push(c[0], c[1], c[2]);
    }
    if(geo.index){ const ia = geo.index.array; for(let i=0;i<ia.length;i++) dst.idx.push(ia[i]+off); }
    else { for(let i=0;i<posA.count;i++) dst.idx.push(i+off); }
  }
  const out = { scale: s, bbox: bb };
  for(const k of ['opaque','glow','trans']){
    const a = acc[k];
    out[k] = {
      pos: new Float32Array(a.pos), nor: new Float32Array(a.nor),
      col: new Float32Array(a.col), idx: new Uint32Array(a.idx)
    };
  }
  return out;
}

function toBG(m){
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(m.nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(m.col, 3));
  g.setIndex(new T.BufferAttribute(m.idx, 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/* ============================================================
   ITEM REGISTRY
============================================================ */
const ITEMS = {};
const ITEM_LIST = [];
function item(key, label, cat, fn, opts){
  ITEMS[key] = { key, label, cat, fn, opts: opts || {} };
  ITEM_LIST.push(ITEMS[key]);
}
function partsOf(key){
  const it = ITEMS[key];
  if(!it) return null;
  if(!it.parts){
    const A = [];
    try { it.fn(A); } catch(e){ if(window.console) console.warn('item build fail', key, e); }
    it.parts = A;
  }
  return it.parts;
}
const _mc = new Map();
function getMerged(key, rot){
  rot = (rot | 0) & 3;
  const ck = key + '|' + rot;
  let m = _mc.get(ck);
  if(m !== undefined) return m;
  if(!ITEMS[key]){ _mc.set(ck, null); return null; }
  try {
    m = mergeParts(partsOf(key), Object.assign({}, ITEMS[key].opts, { rot }));
  } catch(e){ m = null; if(window.console) console.warn('merge fail', key, e); }
  _mc.set(ck, m);
  return m;
}
const _bgCache = new Map();
function getGeometry(key){
  if(_bgCache.has(key)) return _bgCache.get(key);
  const m = getMerged(key, 0);
  let g = null;
  if(m && m.opaque.idx.length){ try { g = toBG(m.opaque); } catch(e){ g = null; } }
  _bgCache.set(key, g);
  return g;
}

/* ---------- pastel palette ---------- */
const P = {
  cream:'#FFF6E8', white:'#FFFDF8', wall:'#FFE7CF',
  pink:'#FF9FB4', pinkL:'#FFC9D8', pinkD:'#F77F9B',
  coral:'#FF8E7E', peach:'#FFC4A3', butter:'#FFE08C', lemon:'#FFF1B0',
  mint:'#A9E9D0', mintD:'#74D6B6', teal:'#86DCD6',
  sky:'#AEDBFF', blue:'#8CC9F2', blueD:'#6FB2E6',
  lav:'#CFC0F8', purple:'#B49BF5',
  wood:'#E6B585', woodD:'#C99467', woodL:'#F5D5AC',
  leaf:'#8FD47C', leafD:'#6CBC5F', grass:'#A8E08E',
  grey:'#D6DBE2', slate:'#6B6478', dark:'#5C5064', brown:'#B4846C',
  red:'#FF6068', yellow:'#FFD35C'
};

/* ============================================================
   1) 건축·지붕 (build) — 17 new items
============================================================ */

item('roof_slope','경사 지붕','build', A=>{
  const k=makeKit(A); const {b,wedge}=k;
  wedge(1.0, 1.0, 1.0, '#FFB0C4', 0, 0, 0, {bev:0.055});
  const ang=Math.PI/4;
  const band=(t)=>{ const z=-0.5+t, y=1-t; b(0.95,0.055,0.09,0.025,'#FFD0DE', 0, y+Math.cos(ang)*0.035+0.005, z+Math.sin(ang)*0.035, {rx:ang}); };
  band(0.28); band(0.58); band(0.86);
  b(1.0, 0.09, 0.13, 0.04, '#FFE3EA', 0, 0.05, 0.47);
  b(1.0, 0.075, 0.10, 0.03, '#FFE3EA', 0, 0.965, -0.45);
});

item('roof_corner','지붕 코너','build', A=>{
  const k=makeKit(A); const {b,cone,s}=k;
  cone(0.707, 1.0, '#FFA2B8', 0, 0.5, 0, {seg:4, ry:Math.PI/4});
  b(0.99, 0.085, 0.12, 0.035, '#FFE3EA', 0, 0.05, 0.47);
  b(0.99, 0.085, 0.12, 0.035, '#FFE3EA', 0.47, 0.05, 0, {ry:Math.PI/2});
  b(0.99, 0.085, 0.12, 0.035, '#FFE3EA', 0, 0.05, -0.47);
  b(0.99, 0.085, 0.12, 0.035, '#FFE3EA', -0.47, 0.05, 0, {ry:Math.PI/2});
  b(0.95, 0.05, 0.09, 0.02, '#FFD0DE', 0, 0.5, 0.24, {rx:0.785});
  s(0.07, '#FFD35C', 0, 1.02, 0);
});

item('roof_gable','박공 지붕','build', A=>{
  const k=makeKit(A); const {b,gable,cap}=k;
  gable(1.0, 1.0, 1.0, '#FFA2B8', 0, 0, 0, {bev:0.055});
  cap(0.06, 0.9, '#FF8CA6', 0, 0.985, 0, {rz:Math.PI/2});
  b(0.94, 0.05, 0.085, 0.02, '#FFD0DE', 0, 0.52, 0.28, {rx:Math.PI/4});
  b(0.94, 0.05, 0.085, 0.02, '#FFD0DE', 0, 0.52, -0.28, {rx:-Math.PI/4});
});

item('roof_tile','기와 지붕','build', A=>{
  const k=makeKit(A); const {b,wedge,c}=k;
  wedge(1.0, 1.0, 1.0, '#7CA6C9', 0, 0, 0, {bev:0.055});
  const ang=Math.PI/4;
  const band=(t)=>{ const z=-0.5+t, y=1-t; b(0.96,0.065,0.105,0.03,'#A8CCE4', 0, y+Math.cos(ang)*0.035+0.005, z+Math.sin(ang)*0.035, {rx:ang}); };
  band(0.3); band(0.62); band(0.9);
  for(let i=0;i<4;i++) c(0.085,0.085,0.13,'#5E86AC', -0.375+i*0.25, 0.075, 0.44, {rx:Math.PI/2, seg:10});
  b(1.0, 0.09, 0.12, 0.04, '#5E86AC', 0, 0.05, 0.44);
});

/* shared wall panel: 1×1 cell, front face +Z */
function wallPanel(b, col){ b(1.0, 1.0, 0.26, 0.045, col || '#FFE7CF', 0, 0.5, 0, {seg:2}); }

item('arch_window','아치 창문','build', A=>{
  const k=makeKit(A); const {b,arch}=k;
  wallPanel(b);
  arch(0.70, 0.86, 0.10, 0.035, '#FFFDF6', 0, 0.52, 0.13);
  arch(0.54, 0.72, 0.06, 0.02, '#FFE9A6', 0, 0.52, 0.175, {e:'#FFD873'});
  b(0.045, 0.68, 0.05, 0.02, '#FFFDF6', 0, 0.5, 0.20);
  b(0.52, 0.045, 0.05, 0.02, '#FFFDF6', 0, 0.50, 0.20);
  b(0.84, 0.085, 0.18, 0.035, '#FFFDF6', 0, 0.10, 0.14);
});

item('arch_door','아치 현관문','build', A=>{
  const k=makeKit(A); const {b,arch,s}=k;
  wallPanel(b);
  arch(0.72, 0.92, 0.10, 0.035, '#FFFDF6', 0, 0.47, 0.13);
  arch(0.56, 0.82, 0.07, 0.025, '#F6A9C4', 0, 0.45, 0.175);
  arch(0.28, 0.40, 0.04, 0.015, '#FFE9A6', 0, 0.60, 0.205, {e:'#FFD873'});
  s(0.045, '#FFD35C', 0.19, 0.42, 0.225);
  b(0.86, 0.09, 0.28, 0.04, '#FFF1DC', 0, 0.045, 0.32);
});

item('round_column','원통 기둥','build', A=>{
  const k=makeKit(A); const {b,c,cap}=k;
  b(0.38, 0.10, 0.38, 0.05, '#FFE7CF', 0, 0.05, 0);
  c(0.15, 0.17, 0.07, '#FFE7CF', 0, 0.135, 0, {seg:14});
  cap(0.105, 0.60, '#FFFDF6', 0, 0.52, 0);
  c(0.16, 0.16, 0.07, '#FFFDF6', 0, 0.89, 0, {seg:14});
  b(0.40, 0.08, 0.40, 0.04, '#FFE7CF', 0, 0.96, 0);
});

item('balcony_rail','발코니 난간','build', A=>{
  const k=makeKit(A); const {b,c,cap,s}=k;
  b(1.0, 0.07, 0.16, 0.03, '#FFC4D2', 0, 0.04, 0);
  cap(0.05, 0.88, '#FFFDF6', 0, 0.82, 0, {rz:Math.PI/2});
  cap(0.035, 0.88, '#FFFDF6', 0, 0.30, 0, {rz:Math.PI/2});
  for(let i=0;i<=6;i++) c(0.03, 0.03, 0.5, '#FFFDF6', -0.45+i*0.15, 0.54, 0, {seg:8});
  for(const sx of [-1,1]){ c(0.06, 0.06, 0.88, '#FFFDF6', sx*0.46, 0.48, 0, {seg:12}); s(0.075, '#FFD35C', sx*0.46, 0.95, 0); }
});

item('wood_stairs','나무 계단','build', A=>{
  const k=makeKit(A); const {b}=k;
  b(1.0, 0.50, 0.34, 0.06, '#F5D5AC', 0, 0.25, -0.31);
  b(1.0, 0.34, 0.34, 0.06, '#E6B585', 0, 0.17, 0.05);
  b(1.0, 0.18, 0.34, 0.06, '#D9A674', 0, 0.09, 0.37);
  b(0.10, 0.56, 0.90, 0.04, '#C99467', -0.46, 0.28, 0.03);
  b(0.10, 0.56, 0.90, 0.04, '#C99467', 0.46, 0.28, 0.03);
});

item('pastel_wall','파스텔 벽','build', A=>{
  const k=makeKit(A); const {b}=k;
  b(1.0, 1.0, 0.26, 0.05, '#FFE7CF', 0, 0.5, 0, {seg:2});
  b(1.0, 0.085, 0.30, 0.04, '#FFFDF6', 0, 0.955, 0);
  b(1.0, 0.10, 0.30, 0.04, '#FFC4D2', 0, 0.07, 0);
});

item('attic_window','다락 둥근창','build', A=>{
  const k=makeKit(A); const {b,c,tor}=k;
  wallPanel(b);
  tor(0.285, 0.065, '#FFFDF6', 0, 0.55, 0.135, {ts:22, rs:8});
  c(0.265, 0.265, 0.06, '#FFE9A6', 0, 0.55, 0.12, {rx:Math.PI/2, seg:20, e:'#FFD873'});
  b(0.05, 0.51, 0.05, 0.02, '#FFFDF6', 0, 0.55, 0.175);
  b(0.51, 0.05, 0.05, 0.02, '#FFFDF6', 0, 0.55, 0.175);
});

item('window_planter','창가 화단','build', A=>{
  const k=makeKit(A); const {b,s}=k;
  b(0.96, 0.30, 0.30, 0.06, '#C99467', 0, 0.20, 0.04);
  b(0.86, 0.07, 0.22, 0.03, '#6CBC5F', 0, 0.345, 0.04);
  for(let i=0;i<5;i++){
    const x=-0.32+i*0.16;
    s(0.075, i%2 ? '#FF9FB4' : '#FFE08C', x, 0.44+(i%2)*0.03, 0.04+(i%2?0.02:-0.02));
    s(0.03, '#FFE27A', x, 0.485+(i%2)*0.03, 0.04+(i%2?0.02:-0.02));
  }
  b(0.10, 0.14, 0.16, 0.03, '#E6B585', -0.32, 0.05, -0.13);
  b(0.10, 0.14, 0.16, 0.03, '#E6B585', 0.32, 0.05, -0.13);
});

item('brick_chimney','벽돌 굴뚝','build', A=>{
  const k=makeKit(A); const {b}=k;
  b(0.52, 0.86, 0.52, 0.075, '#E8897F', 0, 0.43, 0, {seg:3});
  b(0.535, 0.05, 0.535, 0.02, '#F4B0A6', 0, 0.27, 0);
  b(0.535, 0.05, 0.535, 0.02, '#F4B0A6', 0, 0.55, 0);
  b(0.64, 0.12, 0.64, 0.05, '#FFF0E4', 0, 0.91, 0);
  b(0.34, 0.08, 0.34, 0.03, '#8C6E7A', 0, 0.99, 0);
});

item('round_eave','둥근 처마','build', A=>{
  const k=makeKit(A); const {b,cap,s}=k;
  b(0.98, 0.15, 0.22, 0.05, '#FFE3EA', 0, 0.22, 0);
  cap(0.085, 0.84, '#FFFDF6', 0, 0.44, 0.02, {rz:Math.PI/2});
  for(let i=0;i<5;i++) s(0.085, '#FFC4D2', -0.38+i*0.19, 0.38, 0.05, {sy:0.75});
  b(0.10, 0.10, 0.12, 0.03, '#FFFDF6', -0.36, 0.05, 0);
  b(0.10, 0.10, 0.12, 0.03, '#FFFDF6', 0.36, 0.05, 0);
});

item('window_lattice','창살 격자','build', A=>{
  const k=makeKit(A); const {b}=k;
  wallPanel(b);
  b(0.76, 0.82, 0.09, 0.03, '#FFFDF6', 0, 0.50, 0.125);
  b(0.62, 0.68, 0.05, 0.02, '#BFE6FF', 0, 0.50, 0.165, {e:'#9FDCFF'});
  for(let i=1;i<4;i++) b(0.032, 0.66, 0.04, 0.012, '#FFFDF6', -0.31+i*0.155, 0.50, 0.195);
  for(let j=1;j<4;j++) b(0.60, 0.032, 0.04, 0.012, '#FFFDF6', 0, 0.16+j*0.17, 0.195);
});

item('sliding_door','미닫이 문','build', A=>{
  const k=makeKit(A); const {b,s}=k;
  wallPanel(b);
  b(0.90, 0.86, 0.07, 0.03, '#8A6A55', 0, 0.50, 0.12);
  b(0.40, 0.76, 0.07, 0.025, '#F5D5AC', -0.22, 0.50, 0.17);
  b(0.40, 0.76, 0.07, 0.025, '#FFF1DC', 0.22, 0.50, 0.17);
  b(0.24, 0.30, 0.04, 0.015, '#BFE6FF', -0.22, 0.63, 0.205, {e:'#9FDCFF'});
  b(0.24, 0.30, 0.04, 0.015, '#BFE6FF', 0.22, 0.63, 0.205, {e:'#9FDCFF'});
  s(0.035, '#C99467', -0.06, 0.50, 0.215);
  s(0.035, '#C99467', 0.06, 0.50, 0.215);
});

item('porch_awning','포치 차양','build', A=>{
  const k=makeKit(A); const {b,cap,s}=k;
  const cols=['#FF9FB4','#FFFDF8','#FF9FB4','#FFFDF8','#FF9FB4'];
  for(let i=0;i<5;i++) b(0.2, 0.07, 0.95, 0.035, cols[i], -0.4+i*0.2, 0.86, 0.03, {rx:0.34});
  for(let i=0;i<5;i++) s(0.085, cols[i], -0.4+i*0.2, 0.70, 0.47, {sy:0.8});
  cap(0.035, 0.72, '#FFFDF6', -0.44, 0.40, -0.34);
  cap(0.035, 0.72, '#FFFDF6', 0.44, 0.40, -0.34);
  cap(0.04, 0.90, '#FFFDF6', 0, 0.79, -0.34, {rz:Math.PI/2});
});

/* ============================================================
   2) 침실·거실 (living) — 17 new items
============================================================ */
function rng32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

item('bunk_bed','이층침대','living', A=>{
  const k=makeKit(A); const {b,s,c,cap}=k;
  const bw=1.04, bl=1.7, postH=1.58;
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    b(0.11, postH, 0.11, 0.05, '#FFF4DA', sx*(bw/2-0.055), postH/2, sz*(bl/2-0.055), {seg:2});
    s(0.075, '#FFD98C', sx*(bw/2-0.055), postH+0.02, sz*(bl/2-0.055), {sy:0.7});
  }
  b(bw, 0.14, bl, 0.06, '#FFE7B0', 0, 0.32, 0);
  b(bw-0.08, 0.15, bl-0.08, 0.07, '#FFFDF8', 0, 0.44, 0);
  b(bw-0.16, 0.11, bl*0.62, 0.055, '#A9E9D0', 0, 0.53, bl*0.16);
  b(0.5, 0.1, 0.22, 0.05, '#FFFDF8', 0, 0.555, -bl/2+0.2);
  b(bw, 0.13, bl, 0.06, '#FFE7B0', 0, 0.96, 0);
  b(bw-0.08, 0.14, bl-0.08, 0.07, '#FFFDF8', 0, 1.075, 0);
  b(bw-0.16, 0.1, bl*0.62, 0.05, '#FFB3C4', 0, 1.16, bl*0.16);
  b(0.5, 0.1, 0.22, 0.05, '#FFFDF8', 0, 1.18, -bl/2+0.2);
  cap(0.035, bl-0.36, '#FFF4DA', bw/2-0.02, 1.34, 0, {rx:Math.PI/2});
  for(const zz of [-0.5,0,0.5]) b(0.045, 0.22, 0.045, 0.02, '#FFF4DA', bw/2-0.02, 1.24, zz);
  for(const zz of [-0.2,0.14]) cap(0.035, 1.02, '#FFD98C', bw/2+0.07, 0.52, zz);
  for(let i=0;i<4;i++) cap(0.03, 0.34, '#FFF4DA', bw/2+0.07, 0.18+i*0.25, -0.03, {rx:Math.PI/2});
});

item('round_sofa','둥근 소파','living', A=>{
  const k=makeKit(A); const {s,c,tor}=k;
  c(0.52, 0.52, 0.24, '#8FDCC2', 0, 0.12, 0, {seg:26});
  c(0.46, 0.46, 0.14, '#B6EBD8', 0, 0.29, 0, {seg:26});
  tor(0.42, 0.145, '#7FD3B6', 0, 0.42, 0, {rx:-Math.PI/2, arc:Math.PI, ts:26, rs:12});
  s(0.16, '#FFFDF8', -0.16, 0.44, 0.12, {sy:0.7, sz:1});
  s(0.14, '#FFB3C4', 0.16, 0.43, 0.1, {sy:0.7});
  for(let i=0;i<3;i++){ const a=(i/3)*Math.PI*2+0.5; c(0.05, 0.05, 0.08, '#F5D5AC', Math.cos(a)*0.4, 0.03, Math.sin(a)*0.4, {seg:8}); }
});

item('l_sofa','L자 소파','living', A=>{
  const k=makeKit(A); const {b,s}=k;
  b(1.42, 0.3, 0.56, 0.11, '#FFA98F', -0.02, 0.18, -0.16, {seg:3});
  b(0.64, 0.3, 0.98, 0.11, '#FFA98F', 0.36, 0.18, 0.21, {seg:3});
  b(1.42, 0.42, 0.18, 0.08, '#FF9880', -0.02, 0.5, -0.38, {seg:2});
  b(0.18, 0.42, 0.98, 0.08, '#FF9880', 0.64, 0.5, 0.21, {seg:2});
  b(0.6, 0.14, 0.44, 0.07, '#FFE3D6', -0.36, 0.38, -0.14);
  b(0.56, 0.14, 0.44, 0.07, '#FFE3D6', 0.36, 0.38, 0.28);
  b(0.56, 0.14, 0.42, 0.07, '#FFE3D6', 0.36, 0.38, 0.72);
  s(0.14, '#FFFDF8', -0.46, 0.52, -0.32, {sy:0.75});
  s(0.13, '#FFE08C', 0.4, 0.52, 0.02, {sy:0.75});
});

item('piano','피아노','living', A=>{
  const k=makeKit(A); const {b}=k;
  b(1.3, 0.9, 0.44, 0.07, '#D8A57E', 0, 0.62, 0, {seg:3});
  b(1.36, 0.1, 0.5, 0.05, '#C48F68', 0, 1.09, 0);
  b(1.2, 0.1, 0.26, 0.04, '#E4B48E', 0, 0.44, 0.3);
  b(1.04, 0.05, 0.14, 0.02, '#FFFDF8', 0, 0.51, 0.34);
  for(let i=0;i<6;i++) b(0.06, 0.05, 0.09, 0.015, '#4F4658', -0.42+i*0.17, 0.54, 0.33);
  b(0.42, 0.34, 0.04, 0.02, '#FFF1DC', 0, 1.02, -0.1);
  b(0.72, 0.08, 0.3, 0.05, '#D8A57E', 0, 0.32, 0.78);
  for(const sx of [-1,1]) for(const sz of [-1,1]) b(0.07, 0.3, 0.07, 0.03, '#C48F68', sx*0.28, 0.15, 0.78+sz*0.1);
  b(0.68, 0.08, 0.28, 0.04, '#FF9FB4', 0, 0.4, 0.78);
  b(0.2, 0.14, 0.16, 0.04, '#FFD35C', -0.4, 1.2, 0);
  b(0.06, 0.24, 0.03, 0.012, '#FFFDF8', -0.4, 1.3, 0.0);
});

item('fish_tank','어항','living', A=>{
  const k=makeKit(A); const {b,s,c,cap,cone}=k;
  b(0.8, 0.5, 0.44, 0.06, '#F5D5AC', 0, 0.25, 0);
  b(0.84, 0.06, 0.48, 0.03, '#E6B585', 0, 0.52, 0);
  b(0.74, 0.54, 0.42, 0.07, '#CFEFFF', 0, 0.82, 0, {op:0.42});
  b(0.66, 0.36, 0.34, 0.05, '#7FD2F6', 0, 0.75, 0, {op:0.62});
  b(0.78, 0.06, 0.46, 0.03, '#FFFDF8', 0, 1.11, 0);
  s(0.075, '#FF8A5C', -0.14, 0.78, 0.02, {sx:1.35});
  cone(0.06, 0.1, '#FF8A5C', -0.27, 0.78, 0.02, {rz:Math.PI/2});
  s(0.06, '#FFD35C', 0.16, 0.68, -0.02, {sx:1.3});
  cone(0.05, 0.08, '#FFD35C', 0.27, 0.68, -0.02, {rz:-Math.PI/2});
  cap(0.035, 0.24, '#63C98F', 0.22, 0.68, 0.08, {rz:0.25});
  cap(0.03, 0.18, '#7ED9A4', -0.2, 0.66, -0.08, {rz:-0.2});
  // bubbles
  s(0.028, '#EAF8FF', 0.05, 0.96, 0.02); s(0.02, '#EAF8FF', -0.04, 1.02, 0.06);
});

item('floor_lamp','스탠드','living', A=>{
  const k=makeKit(A); const {s,c,cap}=k;
  c(0.14, 0.16, 0.06, '#FFFDF8', 0, 0.03, 0, {seg:16});
  cap(0.035, 1.0, '#FFF1DC', 0, 0.58, 0);
  c(0.14, 0.27, 0.3, '#FFE08C', 0, 1.22, 0, {seg:20, open:true, e:'#FFCF5A'});
  s(0.085, '#FFF6D8', 0, 1.16, 0, {e:'#FFE08C'});
}, {light:{y:0.55, scale:2.4, color:0xffd27a}});

item('wall_clock','벽시계','living', A=>{
  const k=makeKit(A); const {b,s,c,tor}=k;
  b(1.0, 1.0, 0.16, 0.04, '#FFE1EB', 0, 0.5, 0);
  tor(0.19, 0.05, '#FF9FB4', 0, 0.56, 0.10, {rs:8, ts:24});
  c(0.175, 0.175, 0.05, '#FFFDF8', 0, 0.56, 0.095, {rx:Math.PI/2, seg:20});
  b(0.035, 0.12, 0.03, 0.012, '#7A6472', 0, 0.61, 0.13);
  b(0.09, 0.035, 0.03, 0.012, '#7A6472', 0.035, 0.56, 0.13);
  s(0.025, '#FF8E7E', 0, 0.56, 0.14);
  s(0.05, '#FFD35C', -0.10, 0.80, 0.08);
  s(0.05, '#FFD35C', 0.10, 0.80, 0.08);
  b(0.16, 0.07, 0.05, 0.02, '#FF9FB4', 0, 0.84, 0.08);
});

item('cat_tower','캣타워','living', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(0.54, 0.11, 0.54, 0.05, '#F2E3C8', 0, 0.055, 0);
  c(0.06, 0.06, 0.62, '#E3CDAB', 0, 0.42, 0, {seg:12});
  b(0.46, 0.09, 0.46, 0.04, '#FFC9D8', 0, 0.76, 0);
  c(0.1, 0.1, 0.3, '#E3CDAB', 0.12, 0.95, -0.1, {seg:12});
  b(0.4, 0.36, 0.36, 0.07, '#A9E9D0', -0.02, 1.26, 0.02, {seg:3});
  b(0.42, 0.08, 0.42, 0.04, '#FFF6E8', -0.02, 1.46, 0.02);
  c(0.11, 0.11, 0.06, '#5F5568', -0.02, 1.24, 0.21, {rx:Math.PI/2, seg:18});
  c(0.085, 0.085, 0.08, '#2F2A3A', -0.02, 1.24, 0.215, {rx:Math.PI/2, seg:16});
  c(0.012, 0.012, 0.22, '#FFFDF8', 0.24, 0.9, 0.2, {seg:6});
  s(0.06, '#FF9FB4', 0.24, 0.77, 0.2);
});

item('cloud_bed','구름 침대','living', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(0.9, 0.16, 0.98, 0.07, '#FFFDF8', 0, 0.16, 0.02);
  b(0.82, 0.14, 0.9, 0.07, '#FFE3EC', 0, 0.3, 0.03);
  b(0.82, 0.1, 0.56, 0.06, '#BFE6FF', 0, 0.42, 0.22);
  b(0.62, 0.09, 0.2, 0.045, '#FFFDF8', 0, 0.42, -0.3);
  const cols=['#FFFFFF','#E8F4FF','#FFFFFF','#DCEFFF','#FFFFFF'];
  const blobs=[[-0.34,0.64,-0.44,0.2],[0,0.74,-0.46,0.24],[0.34,0.64,-0.44,0.2],[-0.18,0.57,-0.42,0.17],[0.18,0.59,-0.42,0.17]];
  blobs.forEach((bl,i)=> s(bl[3], cols[i%cols.length], bl[0], bl[1], bl[2]));
  s(0.05, '#FFE08C', -0.2, 0.84, -0.3, {e:'#FFD35C'});
  s(0.04, '#FFE08C', 0.24, 0.88, -0.3, {e:'#FFD35C'});
  for(const sx of [-1,1]) for(const sz of [-1,1]) c(0.045, 0.045, 0.1, '#F5D5AC', sx*0.4, 0.05, 0.02+sz*0.42, {seg:8});
});

item('pastel_bookshelf','파스텔 책장','living', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  const wood='#F5D5AC', wood2='#E6B585';
  b(0.92, 0.06, 0.38, 0.025, wood2, 0, 0.95, 0);
  b(0.92, 0.07, 0.38, 0.025, wood2, 0, 0.045, 0);
  b(0.07, 0.9, 0.38, 0.03, wood2, -0.43, 0.5, 0);
  b(0.07, 0.9, 0.38, 0.03, wood2, 0.43, 0.5, 0);
  b(0.80, 0.86, 0.05, 0.02, '#FFE9D2', 0, 0.5, -0.15);
  b(0.82, 0.05, 0.32, 0.02, wood, 0, 0.34, 0);
  b(0.82, 0.05, 0.32, 0.02, wood, 0, 0.62, 0);
  const cols=['#FF9FB4','#FFE08C','#A9E9D0','#8CC9F2','#CFC0F8','#FF8E7E','#FFF1B0'];
  const rng=rng32(7);
  const tiers=[[0.08,0.32],[0.38,0.60],[0.66,0.91]];
  for(const [y0,y1] of tiers){
    let x=-0.36;
    while(x < 0.3){
      const w=0.055+rng()*0.04;
      if(rng()<0.12){ x+=0.06; continue; }
      const h=(y1-y0)*(0.62+rng()*0.3);
      b(w, h, 0.2, 0.018, cols[(rng()*cols.length)|0], x+w/2, y0+h/2, 0.02);
      x+=w+0.014;
    }
  }
  s(0.075, '#FFD35C', 0.30, 1.03, 0.05);
  // little plant on top
  c(0.06, 0.05, 0.1, '#FFB3C4', -0.28, 1.03, 0.04, {seg:10});
  s(0.075, '#8FD47C', -0.28, 1.12, 0.04);
});

item('beanbag','몽글 빈백','living', A=>{
  const k=makeKit(A); const {s,tor}=k;
  s(0.42, '#CFC0F8', 0, 0.34, 0, {sy:0.78});
  s(0.30, '#E2D8FF', 0, 0.52, -0.12, {sy:0.7});
  s(0.06, '#B49BF5', 0, 0.6, 0.18, {sy:0.5});
  tor(0.34, 0.08, '#B49BF5', 0, 0.09, 0, {rx:Math.PI/2});
  s(0.13, '#FFE08C', 0.2, 0.46, 0.14, {sy:0.7});
});

item('fireplace','벽난로','living', A=>{
  const k=makeKit(A); const {b,s,c,cap,cone,arch}=k;
  wallPanel(b, '#FFE7CF');
  b(0.94, 0.72, 0.36, 0.08, '#FFF6E8', 0, 0.42, 0.06, {seg:3});
  arch(0.56, 0.56, 0.08, 0.03, '#5C4652', 0, 0.36, 0.22);
  cone(0.10, 0.26, '#FF8E4A', -0.08, 0.32, 0.255, {e:'#FF8E4A', seg:8});
  cone(0.12, 0.32, '#FFB347', 0.02, 0.35, 0.255, {e:'#FFB347', seg:8});
  cone(0.09, 0.22, '#FFD35C', 0.11, 0.30, 0.255, {e:'#FFD35C', seg:8});
  cap(0.045, 0.34, '#B4846C', 0, 0.17, 0.265, {rz:Math.PI/2});
  cap(0.04, 0.3, '#9A6E58', 0.02, 0.22, 0.285, {rz:Math.PI/2, ry:0.3});
  b(1.0, 0.09, 0.44, 0.04, '#E6B585', 0, 0.84, 0.08);
  s(0.06, '#FF9FB4', -0.3, 0.95, 0.1);
  s(0.06, '#A9E9D0', 0.3, 0.95, 0.1);
  b(0.9, 0.08, 0.5, 0.04, '#D9D2C6', 0, 0.04, 0.28);
}, {light:{y:0.42, scale:2.4, color:0xff9a4b}});

item('round_rug','동그란 러그','living', A=>{
  const k=makeKit(A); const {c,tor}=k;
  c(0.47, 0.47, 0.035, '#FFC9D8', 0, 0.02, 0, {seg:28});
  tor(0.44, 0.035, '#FFFDF8', 0, 0.035, 0, {rx:Math.PI/2, ts:28, rs:6});
  tor(0.30, 0.03, '#FFE08C', 0, 0.04, 0, {rx:Math.PI/2, ts:24, rs:6});
  c(0.13, 0.13, 0.02, '#FFFDF8', 0, 0.045, 0, {seg:20});
});

item('plant_shelf','화분 선반','living', A=>{
  const k=makeKit(A); const {b,s,c,tor}=k;
  for(const sx of [-1,1]){
    b(0.07, 0.98, 0.07, 0.03, '#E6B585', sx*0.36, 0.49, -0.18);
    b(0.07, 0.6, 0.07, 0.03, '#E6B585', sx*0.36, 0.3, 0.2);
  }
  b(0.92, 0.07, 0.5, 0.03, '#F5D5AC', 0, 0.66, 0.0);
  b(0.92, 0.07, 0.42, 0.03, '#F5D5AC', 0, 0.36, 0.1);
  const pot=(x,y,z,sc,pcol,fcol)=>{
    c(0.1*sc, 0.08*sc, 0.12*sc, pcol, x, y+0.06*sc, z, {seg:12});
    tor(0.1*sc, 0.025*sc, pcol, x, y+0.12*sc, z, {rx:Math.PI/2, ts:14, rs:6});
    s(0.115*sc, fcol, x, y+0.2*sc, z, {sy:0.85});
    s(0.075*sc, fcol, x+0.08*sc, y+0.26*sc, z, {sy:0.85});
  };
  pot(-0.26, 0.69, 0.0, 1.0, '#FFB3C4', '#8FD47C');
  pot(0.02, 0.69, 0.02, 0.85, '#A9E9D0', '#6CBC5F');
  pot(0.28, 0.69, 0.0, 0.95, '#FFE08C', '#8FD47C');
  pot(-0.18, 0.39, 0.12, 0.9, '#CFC0F8', '#6CBC5F');
  pot(0.16, 0.39, 0.12, 0.95, '#FFC4A3', '#8FD47C');
});

item('wardrobe','옷장','living', A=>{
  const k=makeKit(A); const {b,s}=k;
  b(0.9, 0.95, 0.5, 0.08, '#BFE0F7', 0, 0.52, 0, {seg:3});
  b(0.98, 0.1, 0.56, 0.05, '#FFF6E8', 0, 1.0, 0);
  b(0.38, 0.72, 0.07, 0.03, '#E4F2FD', -0.21, 0.56, 0.24);
  b(0.38, 0.72, 0.07, 0.03, '#E4F2FD', 0.21, 0.56, 0.24);
  b(0.22, 0.44, 0.03, 0.02, '#FFFDF8', 0.21, 0.64, 0.285, {e:'#EAF6FF'});
  s(0.04, '#FFD35C', -0.05, 0.56, 0.28);
  s(0.04, '#FFD35C', 0.05, 0.56, 0.28);
  for(const sx of [-1,1]) b(0.1, 0.08, 0.12, 0.03, '#E6B585', sx*0.34, 0.04, 0.16);
  s(0.07, '#FF9FB4', -0.08, 1.1, 0.1);
  s(0.07, '#FF9FB4', 0.08, 1.1, 0.1);
  s(0.035, '#FFC9D8', 0, 1.1, 0.12);
});

item('cushion','쿠션','living', A=>{
  const k=makeKit(A); const {b,s,tor}=k;
  s(0.26, '#FFB3C4', -0.06, 0.14, 0, {sy:0.55});
  tor(0.22, 0.05, '#FF9FB4', -0.06, 0.13, 0, {rx:Math.PI/2, ts:20, rs:6});
  s(0.05, '#FFFDF8', -0.06, 0.27, 0, {sy:0.5});
  b(0.28, 0.11, 0.28, 0.055, '#A9E9D0', 0.24, 0.09, 0.1, {ry:0.4});
  s(0.045, '#FFFDF8', 0.24, 0.155, 0.1, {sy:0.5});
});

item('tv_stand','TV장','living', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(0.95, 0.26, 0.42, 0.06, '#F5D5AC', 0, 0.3, 0.02, {seg:3});
  b(0.4, 0.15, 0.04, 0.02, '#FFE9D2', -0.22, 0.31, 0.225);
  b(0.4, 0.15, 0.04, 0.02, '#FFE9D2', 0.22, 0.31, 0.225);
  s(0.03, '#C99467', -0.22, 0.31, 0.255);
  s(0.03, '#C99467', 0.22, 0.31, 0.255);
  for(const sx of [-1,1]) c(0.035, 0.035, 0.16, '#C99467', sx*0.36, 0.09, 0.02, {seg:8});
  b(0.32, 0.07, 0.2, 0.03, '#5C5064', 0, 0.47, 0.0);
  b(0.78, 0.48, 0.08, 0.04, '#5C5064', 0, 0.78, 0.0);
  b(0.68, 0.38, 0.04, 0.02, '#8FD8FF', 0, 0.78, 0.045, {e:'#8FD8FF'});
  b(0.16, 0.045, 0.03, 0.012, '#D6F1FF', -0.16, 0.88, 0.068);
  b(0.26, 0.04, 0.03, 0.012, '#63B4EF', -0.11, 0.78, 0.068);
  c(0.055, 0.045, 0.09, '#FFB3C4', 0.36, 0.475, 0.08, {seg:10});
  s(0.07, '#8FD47C', 0.36, 0.56, 0.08);
});

/* ============================================================
   3) 주방·욕실 (kitchen) — 16 new items
============================================================ */

item('fridge','냉장고','kitchen', A=>{
  const k=makeKit(A); const {b,s,c,cap}=k;
  b(0.72, 1.46, 0.64, 0.1, '#A9E9D0', 0, 0.73, 0, {seg:3});
  b(0.36, 0.62, 0.04, 0.02, '#8ADCC0', -0.18, 1.08, 0.33);
  b(0.68, 0.035, 0.05, 0.015, '#6FCBAB', 0, 0.66, 0.335);
  cap(0.025, 0.24, '#FFFDF8', -0.04, 1.1, 0.36);
  cap(0.025, 0.2, '#FFFDF8', -0.04, 0.44, 0.36);
  s(0.055, '#FF8E9E', 0.16, 1.2, 0.345, {sy:1.15});
  b(0.14, 0.13, 0.02, 0.01, '#FFF1B0', 0.16, 0.9, 0.342);
  s(0.04, '#FFD35C', 0.16, 1.0, 0.345);
});

item('gas_range','가스레인지','kitchen', A=>{
  const k=makeKit(A); const {b,s,c,cap,tor}=k;
  b(0.72, 0.72, 0.62, 0.08, '#FFFDF8', 0, 0.4, 0, {seg:3});
  b(0.76, 0.07, 0.66, 0.035, '#FFE1EB', 0, 0.78, 0);
  b(0.54, 0.36, 0.04, 0.03, '#FFC9D8', 0, 0.38, 0.3);
  b(0.42, 0.22, 0.05, 0.03, '#8B7C8E', 0, 0.38, 0.31);
  cap(0.03, 0.44, '#FFFDF8', 0, 0.6, 0.345, {rz:Math.PI/2});
  for(const kx of [-0.24,-0.08,0.08,0.24]) c(0.035, 0.035, 0.05, kx<0 ? '#FF9FB4' : '#FFD35C', kx, 0.72, 0.325, {rx:Math.PI/2, seg:10});
  for(const bx of [-0.18,0.18]){
    tor(0.11, 0.025, '#6B6478', bx, 0.825, 0.02, {rx:-Math.PI/2, ts:20, rs:8});
    c(0.05, 0.05, 0.02, '#6B6478', bx, 0.822, 0.02, {seg:12});
  }
  c(0.16, 0.14, 0.17, '#FF8E7E', -0.18, 0.92, 0.02, {seg:20});
  c(0.175, 0.175, 0.035, '#FFB3A4', -0.18, 1.02, 0.02, {seg:20});
  s(0.035, '#FFF6E8', -0.18, 1.05, 0.02);
  for(const sg of [-1,1]) cap(0.022, 0.07, '#FFD6CC', -0.18+sg*0.19, 0.95, 0.02, {rz:Math.PI/2});
  for(let i=0;i<2;i++) s(0.07+i*0.03, '#FFFFFF', -0.12+i*0.06, 1.13+i*0.12, 0.02, {op:0.7-i*0.2});
  s(0.1, '#FFD35C', 0.18, 0.92, 0.02, {sy:0.85});
  c(0.03, 0.04, 0.06, '#FFD35C', 0.18, 1.0, 0.02, {seg:10});
  cap(0.022, 0.1, '#FFD35C', 0.28, 0.94, 0.02, {rz:-0.9});
});

item('round_table','원목 원탁','kitchen', A=>{
  const k=makeKit(A); const {s,c,cap,tor}=k;
  c(0.52, 0.52, 0.09, '#F1C48F', 0, 0.62, 0, {seg:26});
  tor(0.5, 0.055, '#E0B07C', 0, 0.615, 0, {rx:Math.PI/2, ts:26, rs:10});
  c(0.09, 0.11, 0.52, '#D9A674', 0, 0.33, 0, {seg:14});
  c(0.3, 0.32, 0.07, '#E0B07C', 0, 0.05, 0, {seg:22});
  s(0.11, '#A9E9D0', 0.12, 0.74, -0.06, {sy:0.85});
  c(0.045, 0.05, 0.05, '#8ADCC0', 0.12, 0.84, -0.06, {seg:12});
  s(0.032, '#FFF6E8', 0.12, 0.875, -0.06);
  cap(0.025, 0.12, '#A9E9D0', 0.25, 0.78, -0.06, {rz:-1.0});
  for(const a of [0.4, 2.3]) c(0.055, 0.045, 0.08, '#FFFDF8', Math.cos(a)*0.3, 0.705, Math.sin(a)*0.3, {seg:14});
  for(const st of [[-0.52,0.52,'#FFB3C4'],[0.5,0.58,'#FFE08C']]){
    const sx=st[0], sz=st[1], col=st[2];
    c(0.17, 0.15, 0.2, col, sx, 0.24, sz, {seg:20});
    c(0.18, 0.18, 0.06, '#FFF6E8', sx, 0.35, sz, {seg:20});
    for(let i=0;i<4;i++){ const a=i*Math.PI/2+0.4; c(0.025, 0.025, 0.15, '#D9A674', sx+Math.cos(a)*0.11, 0.075, sz+Math.sin(a)*0.11, {seg:8}); }
  }
});

item('toilet','변기','kitchen', A=>{
  const k=makeKit(A); const {b,c}=k;
  b(0.4, 0.4, 0.44, 0.1, '#FFFDF8', 0, 0.2, 0.04, {seg:3});
  c(0.215, 0.19, 0.16, '#FFFDF8', 0, 0.44, 0.06, {seg:22});
  c(0.235, 0.235, 0.06, '#FFD9E4', 0, 0.53, 0.06, {seg:22});
  c(0.235, 0.235, 0.04, '#FFFDF8', 0, 0.57, 0.06, {seg:22});
  b(0.44, 0.5, 0.19, 0.08, '#FFFDF8', 0, 0.6, -0.2, {seg:3});
  c(0.045, 0.045, 0.03, '#8FD8F0', 0.1, 0.86, -0.2, {seg:12});
});

item('washbasin','세면대','kitchen', A=>{
  const k=makeKit(A); const {b,c,tor}=k;
  b(1.0, 1.0, 0.14, 0.04, '#FFF0CF', 0, 0.5, -0.19);
  c(0.1, 0.13, 0.52, '#FFFDF8', 0, 0.28, 0.04, {seg:16});
  c(0.27, 0.2, 0.15, '#FFFDF8', 0, 0.6, 0.06, {seg:22, sx:0.82});
  c(0.2, 0.13, 0.06, '#BFE9FF', 0, 0.655, 0.06, {seg:20, sx:0.82});
  tor(0.085, 0.025, '#9FD3F2', 0, 0.76, -0.06, {arc:Math.PI, rz:Math.PI, ts:14, rs:8});
  c(0.028, 0.028, 0.16, '#9FD3F2', 0, 0.71, -0.11, {seg:10});
  tor(0.24, 0.05, '#FFC9D8', 0, 0.66, -0.06, {ts:24, rs:8});
  c(0.22, 0.22, 0.05, '#D6F0FF', 0, 0.66, -0.075, {rx:Math.PI/2, e:'#BFE8FA', seg:22});
  // soap
  b(0.1, 0.06, 0.07, 0.03, '#FF9FB4', 0.2, 0.72, 0.06);
});

item('washer','세탁기','kitchen', A=>{
  const k=makeKit(A); const {b,c,tor}=k;
  b(0.68, 0.86, 0.66, 0.09, '#FFFDF8', 0, 0.47, 0, {seg:3});
  b(0.68, 0.13, 0.66, 0.06, '#BFE9FF', 0, 0.84, 0);
  tor(0.19, 0.05, '#8FDCC2', 0, 0.47, 0.335, {ts:24, rs:10});
  c(0.16, 0.16, 0.04, '#9FD9F5', 0, 0.47, 0.33, {rx:Math.PI/2, seg:24});
  c(0.04, 0.04, 0.04, '#FF9FB4', -0.14, 0.86, 0.34, {rx:Math.PI/2, seg:12});
  b(0.16, 0.05, 0.03, 0.015, '#FFF6E8', 0.08, 0.86, 0.335);
  b(0.05, 0.05, 0.03, 0.015, '#7FD3B6', 0.22, 0.86, 0.335);
});

item('sink','싱크대','kitchen', A=>{
  const k=makeKit(A); const {b,s,c,tor,cap}=k;
  b(0.84, 0.8, 0.56, 0.07, '#FFFDF8', 0, 0.42, 0, {seg:3});
  b(0.88, 0.09, 0.6, 0.04, '#BFE6FF', 0, 0.86, 0);
  b(0.36, 0.52, 0.04, 0.025, '#FFE3EC', -0.2, 0.42, 0.27);
  b(0.36, 0.52, 0.04, 0.025, '#FFE3EC', 0.2, 0.42, 0.27);
  s(0.03, '#FF9FB4', -0.05, 0.42, 0.3);
  s(0.03, '#FF9FB4', 0.05, 0.42, 0.3);
  c(0.27, 0.24, 0.05, '#8FD3F5', -0.04, 0.9, 0.04, {seg:22, sx:1.05, e:'#6FC4F0'});
  c(0.03, 0.03, 0.22, '#D3DAE1', -0.04, 1.0, -0.18, {seg:10});
  tor(0.09, 0.028, '#D3DAE1', -0.04, 1.09, -0.09, {arc:Math.PI, ts:14, rs:8});
  // towel bar + towel on the front
  cap(0.022, 0.5, '#D6DBE2', 0, 0.76, 0.3, {rz:Math.PI/2});
  b(0.24, 0.24, 0.04, 0.02, '#FFC9D8', 0.16, 0.65, 0.32);
  // soap bottle by the faucet
  c(0.04, 0.04, 0.13, '#FFE08C', 0.3, 0.96, -0.14, {seg:10});
  c(0.015, 0.015, 0.05, '#C99467', 0.3, 1.05, -0.14, {seg:8});
});

item('microwave','전자레인지','kitchen', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(0.72, 0.42, 0.5, 0.07, '#FFFDF8', 0, 0.28, 0, {seg:3});
  b(0.5, 0.3, 0.05, 0.02, '#5C5064', -0.08, 0.28, 0.25);
  b(0.4, 0.22, 0.035, 0.015, '#FFE9A6', -0.1, 0.28, 0.265, {e:'#FFD873'});
  b(0.05, 0.26, 0.05, 0.02, '#FF9FB4', 0.3, 0.28, 0.27);
  c(0.05, 0.05, 0.05, '#8CC9F2', 0.22, 0.38, 0.27, {rx:Math.PI/2, seg:12});
  c(0.05, 0.05, 0.05, '#8CC9F2', 0.22, 0.26, 0.27, {rx:Math.PI/2, seg:12});
  c(0.035, 0.035, 0.04, '#FFE08C', 0.22, 0.15, 0.27, {rx:Math.PI/2, seg:10});
  for(const sx of [-1,1]) c(0.04, 0.04, 0.07, '#C99467', sx*0.28, 0.035, 0.18, {seg:8});
  // plate inside peeking
  s(0.06, '#FFF6E8', -0.06, 0.16, 0.25, {sy:0.4});
});

item('toaster','토스터','kitchen', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(0.5, 0.32, 0.3, 0.09, '#A9E9D0', 0, 0.2, 0, {seg:3});
  b(0.42, 0.05, 0.2, 0.02, '#74D6B6', 0, 0.36, 0);
  // toast slices
  b(0.17, 0.17, 0.06, 0.03, '#E8B36A', -0.09, 0.42, 0, {rz:0.1});
  b(0.17, 0.17, 0.06, 0.03, '#F1C48F', 0.11, 0.43, 0, {rz:-0.08});
  // lever + knob
  b(0.05, 0.1, 0.05, 0.02, '#FF9FB4', 0.27, 0.24, 0.02);
  s(0.04, '#FF9FB4', 0.3, 0.24, 0.09);
  c(0.04, 0.04, 0.04, '#FFE08C', -0.17, 0.2, 0.16, {rx:Math.PI/2, seg:12});
  for(const sx of [-1,1]) s(0.04, '#C99467', sx*0.18, 0.03, 0.1);
});

item('dish_rack','식기 선반','kitchen', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(0.9, 0.06, 0.38, 0.03, '#F5D5AC', 0, 0.1, 0);
  for(const sx of [-1,1]) b(0.06, 0.5, 0.06, 0.025, '#E6B585', sx*0.42, 0.3, -0.14);
  b(0.9, 0.05, 0.3, 0.025, '#F5D5AC', 0, 0.34, -0.07);
  // plates leaning at the back
  c(0.17, 0.17, 0.03, '#FFFDF8', -0.24, 0.47, -0.06, {rx:1.25, seg:18});
  c(0.17, 0.17, 0.03, '#FFE3EC', 0, 0.47, -0.06, {rx:1.25, seg:18});
  c(0.17, 0.17, 0.03, '#BFE6FF', 0.24, 0.47, -0.06, {rx:1.25, seg:18});
  // cups on lower shelf
  c(0.06, 0.05, 0.1, '#FF9FB4', -0.25, 0.17, 0.06, {seg:14});
  c(0.06, 0.05, 0.1, '#FFE08C', -0.05, 0.17, 0.06, {seg:14});
  c(0.06, 0.05, 0.1, '#A9E9D0', 0.15, 0.17, 0.06, {seg:14});
  // stack of small bowls
  c(0.1, 0.07, 0.06, '#FFFDF8', 0.32, 0.17, 0.02, {seg:16});
  c(0.1, 0.07, 0.06, '#FFC9D8', 0.32, 0.23, 0.02, {seg:16});
});

item('bubble_bathtub','버블 욕조','kitchen', A=>{
  const k=makeKit(A); const {b,s,c,tor,cone,cap}=k;
  b(0.94, 0.5, 0.58, 0.16, '#FFFDF8', 0, 0.29, 0, {seg:3});
  b(0.82, 0.05, 0.46, 0.02, '#8FD0F5', 0, 0.51, 0, {e:'#BDE6FA'});
  const bub=[[-0.3,0.56,0.08,0.11],[-0.1,0.6,-0.06,0.13],[0.12,0.58,0.1,0.12],[0.3,0.55,-0.04,0.1],[0,0.62,0.04,0.1],[0.18,0.62,-0.1,0.09]];
  for(const bb of bub) s(bb[3], '#FFFFFF', bb[0], bb[1], bb[2]);
  c(0.03, 0.03, 0.2, '#FFD35C', 0.4, 0.6, -0.16, {seg:10});
  cap(0.025, 0.1, '#FFD35C', 0.35, 0.7, -0.16, {rz:Math.PI/2});
  for(const sx of [-1,1]) s(0.06, '#FFD35C', sx*0.34, 0.04, 0.18);
  // rubber duck
  s(0.075, '#FFE08C', -0.2, 0.62, 0.1, {sx:1.1});
  s(0.055, '#FFE08C', -0.15, 0.69, 0.1);
  cone(0.025, 0.05, '#FF9A4E', -0.09, 0.69, 0.1, {rz:-Math.PI/2});
  s(0.014, '#4F4658', -0.13, 0.71, 0.12);
});

item('shower_curtain','샤워 커튼','kitchen', A=>{
  const k=makeKit(A); const {b,cap,tor}=k;
  cap(0.03, 0.94, '#D6DBE2', 0, 0.95, 0, {rz:Math.PI/2});
  for(const sx of [-1,1]) cap(0.04, 0.88, '#FFFDF6', sx*0.44, 0.47, 0);
  for(const sx of [-1,1]) b(0.14, 0.05, 0.14, 0.02, '#FFC4D2', sx*0.44, 0.03, 0);
  const cols=['#FFC9D8','#FFFDF8','#BFE6FF','#FFFDF8','#FFC9D8'];
  for(let i=0;i<5;i++) b(0.19, 0.78, 0.045, 0.022, cols[i], -0.36+i*0.18, 0.54, 0, {rz:(i%2 ? 0.02 : -0.02)});
  for(let i=0;i<5;i++) tor(0.04, 0.016, '#FF9FB4', -0.36+i*0.18, 0.93, 0, {ts:12, rs:6});
  // bath mitt hanging
  b(0.12, 0.14, 0.03, 0.015, '#FFE08C', 0.38, 0.82, 0.04);
});

item('laundry_basket','빨래 바구니','kitchen', A=>{
  const k=makeKit(A); const {s,c,tor}=k;
  c(0.3, 0.24, 0.4, '#F5D5AC', 0, 0.2, 0, {seg:18});
  tor(0.3, 0.045, '#E6B585', 0, 0.4, 0, {rx:Math.PI/2, ts:20, rs:8});
  tor(0.24, 0.035, '#E6B585', 0, 0.15, 0, {rx:Math.PI/2, ts:20, rs:8});
  s(0.16, '#FF9FB4', -0.1, 0.44, 0.04, {sy:0.7});
  s(0.15, '#A9E9D0', 0.12, 0.45, -0.02, {sy:0.7});
  s(0.12, '#8CC9F2', 0.02, 0.5, 0.06, {sy:0.7});
});

item('towel_shelf','수건 선반','kitchen', A=>{
  const k=makeKit(A); const {b,c}=k;
  b(0.9, 0.06, 0.3, 0.03, '#F5D5AC', 0, 0.62, 0);
  b(0.9, 0.06, 0.3, 0.03, '#F5D5AC', 0, 0.3, 0);
  for(const sx of [-1,1]) b(0.06, 0.56, 0.06, 0.025, '#E6B585', sx*0.4, 0.46, -0.1);
  b(0.34, 0.09, 0.24, 0.04, '#FFC9D8', -0.2, 0.7, 0);
  b(0.34, 0.08, 0.24, 0.04, '#FFFDF8', -0.2, 0.785, 0);
  b(0.34, 0.08, 0.24, 0.04, '#FFC9D8', -0.2, 0.865, 0);
  b(0.34, 0.09, 0.24, 0.04, '#A9E9D0', 0.2, 0.7, 0);
  b(0.34, 0.08, 0.24, 0.04, '#BFE6FF', 0.2, 0.785, 0);
  b(0.3, 0.09, 0.24, 0.04, '#FFE08C', -0.2, 0.38, 0);
  b(0.3, 0.08, 0.24, 0.04, '#FFFDF8', 0.2, 0.38, 0);
  c(0.08, 0.08, 0.26, '#FFB3C4', 0.2, 0.47, 0, {rz:Math.PI/2, seg:14});
  b(0.08, 0.04, 0.3, 0.02, '#FF9FB4', 0.14, 0.47, 0);
});

item('oven','오븐','kitchen', A=>{
  const k=makeKit(A); const {b,c,tor}=k;
  b(0.8, 0.86, 0.56, 0.08, '#FFFDF8', 0, 0.45, 0, {seg:3});
  b(0.84, 0.09, 0.6, 0.04, '#5C5064', 0, 0.9, 0);
  for(const bx of [-0.2,0.2]) tor(0.1, 0.022, '#FF9FB4', bx, 0.955, 0, {rx:-Math.PI/2, ts:18, rs:6});
  b(0.64, 0.44, 0.05, 0.025, '#FFD9A8', 0, 0.46, 0.28, {e:'#FFB86B'});
  c(0.05, 0.05, 0.1, '#FF8E7E', -0.1, 0.5, 0.27, {rx:Math.PI/2, seg:12});
  b(0.7, 0.08, 0.06, 0.025, '#8CC9F2', 0, 0.72, 0.3);
  for(const kx of [-0.24,-0.08,0.08,0.24]) c(0.045, 0.045, 0.05, '#FFE08C', kx, 0.81, 0.29, {rx:Math.PI/2, seg:12});
  for(const sx of [-1,1]) c(0.05, 0.05, 0.05, '#C99467', sx*0.3, 0.025, 0.2, {seg:8});
  b(0.24, 0.24, 0.03, 0.02, '#FFC9D8', 0.24, 0.58, 0.31);
});

item('island_table','아일랜드 식탁','kitchen', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  b(1.0, 0.68, 0.56, 0.08, '#FFFDF8', 0, 0.42, 0, {seg:3});
  b(1.02, 0.1, 0.62, 0.05, '#E6B585', 0, 0.82, 0);
  b(0.42, 0.46, 0.04, 0.025, '#FFE3EC', -0.24, 0.42, 0.27);
  b(0.42, 0.46, 0.04, 0.025, '#FFE3EC', 0.24, 0.42, 0.27);
  s(0.03, '#FF9FB4', -0.08, 0.42, 0.3);
  s(0.03, '#FF9FB4', 0.08, 0.42, 0.3);
  c(0.16, 0.11, 0.07, '#FFF6E8', 0.16, 0.905, 0.02, {seg:18});
  s(0.06, '#FF8E7E', 0.1, 0.95, 0.02);
  s(0.055, '#FFE08C', 0.2, 0.95, 0.04);
  s(0.05, '#A9E9D0', 0.15, 0.95, -0.06);
  for(const st of [[-0.28,'#FFB3C4'],[0.26,'#FFE08C']]){
    const sx=st[0], col=st[1];
    c(0.15, 0.13, 0.08, col, sx, 0.36, 0.44, {seg:18});
    for(let i=0;i<4;i++){ const a=i*Math.PI/2+0.4; c(0.022, 0.022, 0.3, '#D9A674', sx+Math.cos(a)*0.09, 0.2, 0.44+Math.sin(a)*0.09, {seg:6}); }
  }
});

/* ============================================================
   4) 정원·놀이터 (garden) — 18 new items
============================================================ */

item('slide','미끄럼틀','garden', A=>{
  const k=makeKit(A); const {b,s,cap}=k;
  const pH=1.0;
  b(0.66, 0.09, 0.66, 0.05, '#FFF6E8', 0, pH, 0);
  for(const sx of [-1,1]) for(const sz of [-1,1]) cap(0.055, pH-0.1, '#7FD3B6', sx*0.3, pH/2, sz*0.3);
  for(const sg of [-1,1]) b(0.9, 0.08, 0.52, 0.04, sg<0 ? '#8FDCC6' : '#FFD98C', 0, 1.62, sg*0.17, {rx: sg*0.62});
  cap(0.07, 0.86, '#FF9FB4', 0, 1.79, 0, {rz:Math.PI/2});
  for(const sx of [-1,1]) cap(0.035, 0.54, '#FFFDF8', sx*0.33, 1.44, 0);
  for(const sx of [-1,1]) cap(0.04, 1.18, '#FFD98C', sx*0.2, 0.52, -0.5, {rx:0.56});
  for(let i=0;i<4;i++) cap(0.032, 0.42, '#FFF6E8', 0, 0.22+i*0.24, -0.68+i*0.15, {rz:Math.PI/2});
  const run=1.5, drop=0.98, len=Math.hypot(run,drop), a=Math.atan2(drop,run);
  const cy=(pH+0.04)/2+0.04, cz=0.33+run/2;
  b(0.5, 0.07, len, 0.035, '#FFE08C', 0, cy, cz, {rx:a});
  for(const sx of [-1,1]) b(0.07, 0.17, len, 0.035, '#FFF6E8', sx*0.26, cy+0.07, cz, {rx:a});
  b(0.72, 0.06, 0.34, 0.03, '#A9E9D0', 0, 0.03, cz + len/2*Math.cos(a) + 0.1);
});

item('swing','그네','garden', A=>{
  const k=makeKit(A); const {b,s,cap}=k;
  const topY=1.55, half=0.95, spread=0.52;
  const legLen=Math.hypot(topY,spread), ang=Math.atan2(spread,topY);
  for(const sx of [-1,1]){
    cap(0.055, legLen-0.1, '#8FDCC6', sx*half, topY/2, -spread/2, {rx:-ang});
    cap(0.055, legLen-0.1, '#8FDCC6', sx*half, topY/2, spread/2, {rx:ang});
    s(0.08, '#FFD98C', sx*half, topY, 0);
  }
  cap(0.06, half*2+0.1, '#7FD3B6', 0, topY+0.03, 0, {rz:Math.PI/2});
  const sx0=0.05, seatY=0.52;
  for(const sg of [-1,1]) cap(0.02, topY-seatY-0.05, '#FFFDF8', sx0+sg*0.21, (topY+seatY)/2, 0);
  b(0.5, 0.07, 0.22, 0.035, '#FF9E8E', sx0, seatY, 0);
  b(0.5, 0.18, 0.05, 0.025, '#FF8E7E', sx0, seatY+0.1, -0.09);
  for(const sg of [-1,1]){ cap(0.02, 0.5, '#FFFDF8', -0.58+sg*0.2, topY-0.28, 0); s(0.05, '#FFD35C', -0.58+sg*0.2, topY-0.55, 0); }
});

item('trampoline','트램폴린','garden', A=>{
  const k=makeKit(A); const {s,c,cap,tor}=k;
  const r=0.92, hy=0.52;
  c(r-0.1, r-0.1, 0.05, '#9CD1F2', 0, hy, 0, {seg:32, e:'#7FC2EE'});
  c(0.3, 0.3, 0.02, '#8AC6EE', 0, hy+0.03, 0, {seg:24});
  tor(r-0.06, 0.085, '#6FB6E8', 0, hy+0.02, 0, {rx:Math.PI/2, ts:34, rs:12});
  tor(r-0.3, 0.012, '#DDF1FD', 0, hy+0.032, 0, {rx:Math.PI/2, ts:30, rs:6});
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+0.26;
    cap(0.05, hy-0.06, '#8E9BB0', Math.cos(a)*(r-0.22), (hy-0.04)/2, Math.sin(a)*(r-0.22));
    c(0.09, 0.09, 0.04, '#FFD98C', Math.cos(a)*(r-0.22), 0.02, Math.sin(a)*(r-0.22), {seg:12});
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+Math.PI/4;
    const px=Math.cos(a)*(r-0.02), pz=Math.sin(a)*(r-0.02);
    cap(0.035, 0.95, '#FFFDF8', px, hy+0.5, pz);
    s(0.06, '#FF9FB4', px, hy+1.02, pz);
  }
  s(0.07, '#FFE08C', 0.1, hy+0.55, 0.05, {e:'#FFD35C'});
});

item('pool_ring','수영장 튜브','garden', A=>{
  const k=makeKit(A); const {s,c,tor,cone}=k;
  c(0.72, 0.72, 0.16, '#BFE6FF', 0, 0.08, 0, {seg:30});
  tor(0.68, 0.115, '#E4F4FF', 0, 0.17, 0, {rx:Math.PI/2, ts:30, rs:12});
  c(0.6, 0.6, 0.03, '#8FD3F5', 0, 0.15, 0, {seg:30, e:'#6FC4F0'});
  tor(0.3, 0.125, '#FF9FB4', -0.12, 0.25, 0.05, {rx:Math.PI/2-0.1, ts:28, rs:14});
  tor(0.3, 0.128, '#FFFDF8', -0.12, 0.25, 0.05, {rx:Math.PI/2-0.1, ts:12, rs:14, arc:0.6, ry:0.9});
  s(0.11, '#FFE08C', 0.26, 0.24, -0.12, {sx:1.2});
  s(0.08, '#FFE08C', 0.33, 0.33, -0.12);
  cone(0.035, 0.07, '#FF9A4E', 0.41, 0.32, -0.12, {rz:-Math.PI/2});
  s(0.018, '#4F4658', 0.35, 0.35, -0.06);
});

item('tent','캠핑 텐트','garden', A=>{
  const k=makeKit(A); const {b,s,c,cap,ext}=k;
  const half=0.85, h=1.28, len=1.55;
  const sl=Math.hypot(half,h), ang=Math.atan2(half,h);
  for(const sg of [-1,1]) b(0.075, sl, len, 0.037, sg>0 ? '#FFB877' : '#FFC48A', sg*half/2, h/2, 0, {rz: sg*ang});
  for(const sz of [-1,1]) ext([[-half+0.05,0],[half-0.05,0],[0,h-0.04]], 0.06, 0.03, sz>0 ? '#FFF1DC' : '#FFE7C8', 0, 0.01, sz*(len/2-0.03));
  ext([[-0.34,0],[0.34,0],[0.05,0.82],[-0.05,0.82]], 0.04, 0.02, '#E98B63', 0, 0.02, len/2+0.02);
  cap(0.04, len+0.22, '#E0B07C', 0, h+0.02, 0, {rx:Math.PI/2});
  cap(0.028, 0.34, '#FFFDF8', 0, h+0.18, 0.72);
  ext([[0,0],[0.3,-0.07],[0,-0.15]], 0.02, 0.006, '#FF6068', 0.0, h+0.48, 0.71, {ry:Math.PI/2});
  c(0.07, 0.08, 0.14, '#FFE9A0', 0.72, 0.1, 0.72, {seg:12, e:'#FFD35C'});
  cap(0.09, 0.38, '#C99467', -0.95, 0.1, 0.55, {rz:Math.PI/2});
}, {fit:1.0});

item('fountain','분수','garden', A=>{
  const k=makeKit(A); const {s,c,tor}=k;
  c(1.0, 1.0, 0.34, '#EAF7FB', 0, 0.17, 0, {seg:30});
  tor(0.98, 0.085, '#D9EFF8', 0, 0.36, 0, {rx:Math.PI/2, ts:30, rs:10});
  c(0.86, 0.86, 0.04, '#8FD3F5', 0, 0.35, 0, {seg:30, e:'#6FC4F0'});
  c(0.13, 0.16, 0.6, '#FFFDF8', 0, 0.64, 0, {seg:16});
  c(0.44, 0.2, 0.1, '#EAF7FB', 0, 0.94, 0, {seg:24});
  tor(0.43, 0.045, '#D9EFF8', 0, 1.0, 0, {rx:Math.PI/2, ts:24, rs:8});
  c(0.36, 0.36, 0.035, '#A5DCF8', 0, 1.01, 0, {seg:24});
  c(0.075, 0.11, 0.34, '#FFFDF8', 0, 1.19, 0, {seg:14});
  c(0.24, 0.1, 0.08, '#EAF7FB', 0, 1.37, 0, {seg:20});
  c(0.19, 0.19, 0.03, '#A5DCF8', 0, 1.42, 0, {seg:20});
  s(0.085, '#FFE08C', 0, 1.5, 0);
  for(let i=0;i<5;i++){
    const a=i*(Math.PI*2/5)+0.3;
    s(0.055, '#CFEFFF', 0.08+Math.cos(a)*0.12, 1.32, 0.08+Math.sin(a)*0.12, {op:0.85});
    s(0.05, '#CFEFFF', Math.cos(a)*0.3, 1.02, Math.sin(a)*0.3, {op:0.8});
    s(0.06, '#E4F6FF', Math.cos(a)*0.55, 0.52, Math.sin(a)*0.55, {op:0.7});
  }
});

item('bench','벤치','garden', A=>{
  const k=makeKit(A); const {b,cap}=k;
  b(1.34, 0.1, 0.46, 0.05, '#E6B585', 0, 0.44, 0, {seg:2});
  b(1.26, 0.08, 0.4, 0.04, '#A9E9D0', 0, 0.51, 0.01);
  b(1.34, 0.42, 0.1, 0.05, '#E6B585', 0, 0.76, -0.22, {rx:-0.14});
  cap(0.06, 1.3, '#C99467', 0, 0.98, -0.25, {rz:Math.PI/2, rx:-0.14});
  for(const sx of [-1,1]){
    b(0.1, 0.46, 0.44, 0.045, '#C99467', sx*0.58, 0.22, 0);
    b(0.09, 0.1, 0.5, 0.04, '#C99467', sx*0.62, 0.62, 0.0);
  }
});

item('lamp_post','가로등','garden', A=>{
  const k=makeKit(A); const {s,c,cap,cone}=k;
  c(0.15, 0.19, 0.1, '#7FD3B6', 0, 0.05, 0, {seg:14});
  cap(0.05, 2.05, '#7FD3B6', 0, 1.15, 0);
  c(0.14, 0.2, 0.1, '#FFFDF8', 0, 2.24, 0, {seg:14});
  c(0.19, 0.19, 0.3, '#FFE9A0', 0, 2.44, 0, {seg:18, e:'#FFD35C'});
  for(let i=0;i<4;i++){ const a=i*Math.PI/2+0.4; c(0.022, 0.022, 0.32, '#FFFDF8', Math.cos(a)*0.2, 2.44, Math.sin(a)*0.2, {seg:6}); }
  cone(0.31, 0.24, '#FF9FB4', 0, 2.72, 0, {seg:18});
  s(0.07, '#FFD35C', 0, 2.86, 0);
}, {fitH:1.6, light:{y:0.98, scale:2.6, color:0xffd48a}});

item('sakura','벚꽃나무','garden', A=>{
  const k=makeKit(A); const {s,c,cap}=k;
  c(0.2, 0.3, 1.7, '#B08272', 0, 0.85, 0, {seg:14});
  cap(0.13, 0.8, '#B98C7C', 0.34, 1.85, 0.1, {rz:-0.75});
  cap(0.12, 0.7, '#B98C7C', -0.32, 1.8, -0.05, {rz:0.7});
  c(0.3, 0.34, 0.14, '#B08272', 0, 0.07, 0, {seg:16});
  const blobs=[
    [0, 2.72, 0, 0.95, '#FFC6DA'], [-0.78, 2.5, 0.18, 0.72, '#FFD6E5'], [0.82, 2.55, -0.08, 0.74, '#FFBFD5'],
    [0.12, 3.28, 0.1, 0.68, '#FFD9E7'], [-0.42, 2.38, -0.55, 0.6, '#FFC6DA'], [0.44, 2.42, 0.56, 0.62, '#FFB4CE'],
    [-0.92, 2.95, -0.22, 0.5, '#FFD6E5'], [0.58, 3.02, -0.48, 0.52, '#FFC6DA'], [0.05, 3.75, -0.05, 0.42, '#FFD9E7']
  ];
  for(const bl of blobs) s(bl[3], bl[4], bl[0], bl[1], bl[2]);
  for(let i=0;i<10;i++){
    const a=i*2.4, rr=0.9+(i%4)*0.32;
    c(0.07, 0.07, 0.02, i%2 ? '#FFD0E0' : '#FFC0D6', Math.cos(a)*rr, 0.035, Math.sin(a)*rr+0.2, {seg:8});
  }
}, {fit:1.5});

item('dog_fig','강아지 피규어','garden', A=>{
  const k=makeKit(A); const {s,cap,tor}=k;
  s(0.25, '#F8E3C4', 0, 0.24, 0, {sy:0.95, sz:1.05});
  s(0.17, '#FFF4E4', 0, 0.22, 0.14, {sy:1.0, sz:0.7});
  for(const sx of [-1,1]) cap(0.062, 0.2, '#F8E3C4', sx*0.11, 0.12, 0.2, {rx:0.15});
  s(0.2, '#F8E3C4', 0, 0.56, 0.04);
  s(0.115, '#FFF6E8', 0, 0.5, 0.17, {sy:0.8});
  s(0.045, '#5C4652', 0, 0.535, 0.275);
  for(const sx of [-1,1]){
    s(0.07, '#B98A6E', sx*0.19, 0.6, 0.0, {sz:0.55, rz: sx*0.5});
    s(0.03, '#3F3548', sx*0.085, 0.63, 0.18);
    s(0.04, '#FFB3C0', sx*0.14, 0.54, 0.15, {sy:0.6});
  }
  cap(0.05, 0.16, '#F8E3C4', 0, 0.3, -0.27, {rx:-0.9});
  tor(0.16, 0.032, '#FF8E7E', 0, 0.4, 0.03, {rx:Math.PI/2-0.25, ts:20, rs:8});
});

item('cat_fig','고양이 피규어','garden', A=>{
  const k=makeKit(A); const {s,cone,tor}=k;
  s(0.2, '#E7E1F0', 0, 0.24, 0, {sy:1.18});
  s(0.13, '#FFFDF8', 0, 0.24, 0.13, {sy:1.15, sz:0.6});
  for(const sx of [-1,1]) s(0.06, '#FFFDF8', sx*0.1, 0.05, 0.16, {sy:0.8});
  s(0.185, '#E7E1F0', 0, 0.55, 0.03);
  for(const sx of [-1,1]){
    cone(0.075, 0.15, '#E7E1F0', sx*0.115, 0.72, 0.02, {seg:4, ry:Math.PI/4, rz: sx*-0.15});
    s(0.028, '#3F3548', sx*0.07, 0.58, 0.19);
    s(0.035, '#FFB3C0', sx*0.125, 0.5, 0.15, {sy:0.65});
  }
  s(0.02, '#FF9FB4', 0, 0.53, 0.215);
  tor(0.19, 0.05, '#E7E1F0', 0, 0.07, -0.2, {rx:Math.PI/2, arc:3.6, ts:24, rs:10});
});

item('rabbit_fig','토끼 피규어','garden', A=>{
  const k=makeKit(A); const {s,cap}=k;
  s(0.21, '#FFF9F2', 0, 0.22, 0, {sy:1.08});
  s(0.17, '#FFF9F2', 0, 0.52, 0.03);
  for(const sx of [-1,1]){
    cap(0.058, 0.3, '#FFF9F2', sx*0.075, 0.82, 0.0, {rz: sx*-0.14});
    cap(0.032, 0.22, '#FFC3D3', sx*0.072, 0.82, 0.045, {rz: sx*-0.14});
    s(0.028, '#3F3548', sx*0.07, 0.55, 0.175);
    s(0.04, '#FFB3C0', sx*0.12, 0.47, 0.13, {sy:0.65});
  }
  s(0.02, '#FF9FB4', 0, 0.5, 0.2);
  s(0.085, '#FFFDF8', 0, 0.16, -0.22);
  s(0.07, '#FFF9F2', 0.1, 0.05, 0.14, {sy:0.75});
  s(0.07, '#FFF9F2', -0.1, 0.05, 0.14, {sy:0.75});
});

item('flower_fence','꽃 울타리','garden', A=>{
  const k=makeKit(A); const {b,s,cap}=k;
  for(let i=0;i<=6;i++) b(0.075, 0.42, 0.075, 0.03, '#FFFDF8', -0.48+i*0.16, 0.21, 0, {seg:2});
  cap(0.035, 0.94, '#FFFDF8', 0, 0.30, 0, {rz:Math.PI/2});
  cap(0.035, 0.94, '#FFFDF8', 0, 0.15, 0, {rz:Math.PI/2});
  const cols=['#FF9FB4','#FFE08C','#CFC0F8','#FF8E7E'];
  for(let i=0;i<5;i++) s(0.075, cols[i%4], -0.4+i*0.2, 0.50+(i%2)*0.03, 0.04);
  for(const sx of [-1,1]) s(0.05, '#8FD47C', sx*0.46, 0.08, 0.1, {sy:0.6});
});

item('postbox','우체통','garden', A=>{
  const k=makeKit(A); const {b,s,c}=k;
  c(0.055, 0.06, 0.42, '#E8B98C', 0, 0.21, 0, {seg:12});
  b(0.3, 0.3, 0.24, 0.07, '#FF6068', 0, 0.56, 0, {seg:2});
  s(0.15, '#E8454F', 0, 0.71, 0, {sy:0.55, tl:Math.PI/2});
  b(0.2, 0.035, 0.03, 0.01, '#5C4652', 0, 0.61, 0.125);
  b(0.12, 0.1, 0.02, 0.01, '#FFF1B0', 0, 0.5, 0.125);
});

item('seesaw','시소','garden', A=>{
  const k=makeKit(A); const {b,s,cap,ext}=k;
  ext([[-0.16,0],[0.16,0],[0,0.34]], 0.3, 0.03, '#FFD35C', 0, 0, 0);
  b(1.0, 0.09, 0.24, 0.045, '#FF9FB4', 0, 0.42, 0, {rz:0.22});
  b(0.2, 0.07, 0.28, 0.035, '#FFE08C', -0.4, 0.38, 0, {rz:0.22});
  b(0.2, 0.07, 0.28, 0.035, '#A9E9D0', 0.4, 0.55, 0, {rz:0.22});
  for(const sx of [-1,1]){
    const yy=0.42 - sx*0.3*Math.sin(0.22) + 0.1;
    cap(0.025, 0.12, '#FFFDF8', sx*0.3, yy, 0);
    s(0.04, sx<0 ? '#FFE08C' : '#A9E9D0', sx*0.3, yy+0.09, 0);
  }
});

item('pine_tree','소나무','garden', A=>{
  const k=makeKit(A); const {s,c,cone}=k;
  c(0.11, 0.16, 0.5, '#B4846C', 0, 0.25, 0, {seg:12});
  cone(0.46, 0.42, '#6CBC5F', 0, 0.56, 0, {seg:14});
  cone(0.38, 0.4, '#7FCB6B', 0, 0.82, 0, {seg:14});
  cone(0.29, 0.36, '#8FD47C', 0, 1.06, 0, {seg:14});
  cone(0.19, 0.3, '#A2DE8C', 0, 1.28, 0, {seg:14});
  s(0.06, '#FFD35C', 0, 1.46, 0);
  s(0.06, '#FF9FB4', 0.22, 0.06, 0.14, {sy:0.7});
  s(0.05, '#FF9FB4', -0.2, 0.05, -0.08, {sy:0.7});
});

item('flower_bed','꽃밭','garden', A=>{
  const k=makeKit(A); const {b,s,cap}=k;
  b(0.94, 0.09, 0.94, 0.16, '#C99467', 0, 0.045, 0, {seg:3});
  b(0.86, 0.07, 0.86, 0.14, '#8A6A55', 0, 0.1, 0, {seg:3});
  const cols=['#FF9FB4','#FFE08C','#CFC0F8','#FF8E7E','#FFFDF8','#8FD8F0'];
  const pts=[[-0.28,-0.24],[0.02,-0.3],[0.3,-0.2],[-0.32,0.06],[-0.04,0.02],[0.26,0.08],[-0.2,0.3],[0.1,0.3],[0.34,0.3]];
  for(let i=0;i<pts.length;i++){
    const x=pts[i][0], z=pts[i][1];
    cap(0.022, 0.2, '#7CC46C', x, 0.22, z);
    s(0.085, cols[i%cols.length], x, 0.36+(i%2)*0.04, z);
    s(0.032, '#FFE27A', x, 0.41+(i%2)*0.04, z);
  }
});

item('pond','연못','garden', A=>{
  const k=makeKit(A); const {b,s,c,tor,cone,ext}=k;
  c(0.48, 0.48, 0.05, '#8FD3F5', 0, 0.03, 0, {seg:30, sx:1.0, sz:0.64, e:'#6FC4F0'});
  tor(1, 0.075, '#E4F4FF', 0, 0.06, 0, {rx:Math.PI/2, sx:0.48, sy:0.30, ts:32, rs:8});
  c(0.07, 0.07, 0.025, '#8FD47C', -0.26, 0.075, 0.03, {seg:12});
  c(0.055, 0.055, 0.025, '#8FD47C', 0.2, 0.075, -0.06, {seg:12});
  s(0.035, '#FFC0D4', -0.26, 0.095, 0.03);
  // little sail boat
  b(0.3, 0.09, 0.14, 0.045, '#FFF6E8', 0.06, 0.1, 0.02, {seg:2});
  c(0.016, 0.016, 0.3, '#D9A674', 0.06, 0.28, 0.02, {seg:8});
  ext([[0.02,0.3],[0.22,0.08],[0.02,0.08]], 0.025, 0.006, '#FF8E7E', 0.065, 0.11, 0.02);
});

/* ============================================================
   5) 특별·기차 (special) — 17 new items + train parts + export
============================================================ */

/* ---- rails (anchored: local origin = cell center, no auto-center/scale) ---- */
item('rail_straight','직선 기차 레일','special', A=>{
  const k=makeKit(A); const {b,cap}=k;
  for(let i=0;i<4;i++) b(0.13, 0.06, 0.56, 0.025, '#DBA97C', -0.375+i*0.25, 0.05, 0, {seg:2});
  for(const sg of [-1,1]) cap(0.035, 0.93, '#C9D4E0', 0, 0.11, sg*0.2, {rz:Math.PI/2});
}, {anchor:true});

item('rail_curve','곡선 기차 레일','special', A=>{
  const k=makeKit(A); const {b,tor}=k;
  const cx=0.5, cz=0.5, R=0.5;
  for(let i=0;i<4;i++){
    const th=Math.PI*(0.5 + (i+0.5)/4);
    const px=cx + R*Math.cos(th), pz=cz + R*Math.sin(th);
    b(0.13, 0.06, 0.56, 0.025, '#DBA97C', px, 0.05, pz, {ry: Math.PI/2 - th, seg:2});
  }
  tor(0.3, 0.035, '#C9D4E0', cx, 0.11, cz, {rx:Math.PI/2, ry:Math.PI, arc:Math.PI/2, ts:14, rs:8});
  tor(0.7, 0.035, '#C9D4E0', cx, 0.11, cz, {rx:Math.PI/2, ry:Math.PI, arc:Math.PI/2, ts:14, rs:8});
}, {anchor:true});

/* ---- train parts (mock scale; merged with TRAIN_SCALE or fit) ---- */
function buildEngineParts(A){
  const k=makeKit(A); const {b,s,c,cap,tor}=k;
  const RED='#FF5A62', REDD='#E8454F';
  b(0.86, 0.1, 0.4, 0.05, '#D94450', 0.0, 0.19, 0);
  for(const sg of [-1,1]){
    c(0.115, 0.115, 0.07, '#5E5870', -0.22, 0.115, sg*0.19, {rx:Math.PI/2, seg:16});
    c(0.115, 0.115, 0.07, '#5E5870', 0.16, 0.115, sg*0.19, {rx:Math.PI/2, seg:16});
    c(0.075, 0.075, 0.07, '#5E5870', 0.4, 0.075, sg*0.19, {rx:Math.PI/2, seg:14});
    c(0.05, 0.05, 0.085, '#FFE08C', -0.22, 0.115, sg*0.19, {rx:Math.PI/2, seg:10});
    c(0.05, 0.05, 0.085, '#FFE08C', 0.16, 0.115, sg*0.19, {rx:Math.PI/2, seg:10});
  }
  c(0.17, 0.17, 0.6, RED, 0.13, 0.37, 0, {rz:Math.PI/2, seg:18});
  s(0.17, RED, 0.43, 0.37, 0);
  s(0.06, '#FFE08C', 0.585, 0.39, 0, {e:'#FFD35C'});
  tor(0.172, 0.028, '#FFD35C', 0.33, 0.37, 0, {ry:Math.PI/2, ts:20, rs:6});
  s(0.09, '#FFE08C', 0.05, 0.53, 0, {sy:0.85});
  c(0.06, 0.07, 0.24, REDD, 0.32, 0.61, 0, {seg:14});
  c(0.085, 0.075, 0.05, '#FFD35C', 0.32, 0.74, 0, {seg:14});
  b(0.36, 0.44, 0.42, 0.07, RED, -0.3, 0.47, 0, {seg:3});
  b(0.44, 0.08, 0.48, 0.04, REDD, -0.3, 0.72, 0);
  for(const sg of [-1,1]) b(0.17, 0.16, 0.02, 0.02, '#BFE6FF', -0.3, 0.55, sg*0.212);
  b(0.06, 0.04, 0.34, 0.02, '#FFD35C', -0.3, 0.3, 0);
  cap(0.028, 0.14, '#5E5870', -0.56, 0.19, 0, {rz:Math.PI/2});
}
function buildCarParts(A, bodyCol, roofCol){
  const k=makeKit(A); const {b,c,cap}=k;
  b(0.68, 0.34, 0.38, 0.07, bodyCol, 0, 0.36, 0, {seg:2});
  b(0.74, 0.075, 0.44, 0.035, roofCol, 0, 0.56, 0);
  for(const sg of [-1,1]){
    b(0.16, 0.14, 0.02, 0.02, '#BFE6FF', -0.15, 0.4, sg*0.19);
    b(0.16, 0.14, 0.02, 0.02, '#BFE6FF', 0.07, 0.4, sg*0.19);
    c(0.085, 0.085, 0.06, '#5E5870', -0.2, 0.085, sg*0.17, {rx:Math.PI/2, seg:14});
    c(0.085, 0.085, 0.06, '#5E5870', 0.2, 0.085, sg*0.17, {rx:Math.PI/2, seg:14});
    c(0.04, 0.04, 0.075, '#FFE08C', -0.2, 0.085, sg*0.17, {rx:Math.PI/2, seg:10});
    c(0.04, 0.04, 0.075, '#FFE08C', 0.2, 0.085, sg*0.17, {rx:Math.PI/2, seg:10});
  }
  b(0.68, 0.07, 0.38, 0.03, roofCol, 0, 0.23, 0);
  cap(0.028, 0.14, '#5E5870', 0.4, 0.19, 0, {rz:Math.PI/2});
  cap(0.028, 0.14, '#5E5870', -0.4, 0.19, 0, {rz:Math.PI/2});
}

item('train_engine','빨간 꼬마 기차','special', A=>{ buildEngineParts(A); }, {fit:0.64});
item('train_car','분홍 객차','special', A=>{ buildCarParts(A, '#FFB7C8', '#FF93AA'); }, {fit:0.48});

item('station','간이 기차역','special', A=>{
  const k=makeKit(A); const {b,c,cap}=k;
  b(0.8, 0.16, 1.7, 0.06, '#FFF1DC', 0, 0.08, 0, {seg:2});
  b(0.8, 0.05, 1.7, 0.02, '#FFD9C2', 0, 0.165, 0);
  for(const sx of [-0.3,0.3]) for(const sz of [-0.72,0.72]) cap(0.04, 1.02, '#FFFDF8', sx, 0.7, sz);
  const cols=['#FF9FB4','#FFFDF8','#FF9FB4','#FFFDF8'];
  for(let i=0;i<4;i++) b(1.04, 0.09, 0.44, 0.045, cols[i], 0, 1.31, -0.66+i*0.44);
  cap(0.055, 1.7, '#FF8FA3', 0, 1.39, 0, {rx:Math.PI/2});
  cap(0.03, 0.86, '#FFFDF8', -0.3, 0.66, -0.78);
  b(0.06, 0.32, 0.56, 0.05, '#8FDCC6', -0.3, 1.06, -0.78);
  b(0.02, 0.07, 0.4, 0.02, '#FFFDF8', -0.265, 1.1, -0.78);
  b(0.02, 0.05, 0.28, 0.02, '#FFFDF8', -0.265, 0.99, -0.8);
  // little bench on the platform
  b(0.3, 0.06, 0.5, 0.025, '#E6B585', 0.16, 0.3, 0.3);
  b(0.08, 0.2, 0.5, 0.03, '#E6B585', 0.3, 0.4, 0.3);
  // clock sign
  c(0.12, 0.12, 0.04, '#FFFDF8', -0.2, 1.06, 0.55, {rx:Math.PI/2, seg:16});
  c(0.14, 0.14, 0.03, '#8FDCC6', -0.2, 1.06, 0.53, {rx:Math.PI/2, seg:16});
}, {fit:1.0});

item('signal_post','철길 신호등','special', A=>{
  const k=makeKit(A); const {b,c,s}=k;
  c(0.045, 0.05, 0.82, '#FFFDF8', 0, 0.41, 0, {seg:12});
  b(0.14, 0.34, 0.2, 0.05, '#6B6478', 0, 0.92, 0);
  c(0.045, 0.045, 0.05, '#FF6068', 0.08, 1.0, 0, {rz:Math.PI/2, seg:14, e:'#FF6068'});
  c(0.045, 0.045, 0.05, '#7FE3A8', 0.08, 0.85, 0, {rz:Math.PI/2, seg:14, e:'#8FE8B4'});
  b(0.16, 0.07, 0.16, 0.04, '#FFD35C', 0, 0.035, 0);
  s(0.05, '#FFD35C', 0, 1.14, 0);
}, {light:{y:0.85, scale:1.6, color:0xff7a7a}});

item('tunnel_arch','터널 아치','special', A=>{
  const k=makeKit(A); const {b,tor}=k;
  b(0.8, 0.4, 0.16, 0.05, '#E9D6BE', 0, 0.2, 0.37, {seg:2});
  b(0.8, 0.4, 0.16, 0.05, '#E9D6BE', 0, 0.2, -0.37, {seg:2});
  b(0.82, 0.06, 0.18, 0.02, '#D9B08C', 0, 0.3, 0.37);
  b(0.82, 0.06, 0.18, 0.02, '#D9B08C', 0, 0.3, -0.37);
  tor(0.37, 0.08, '#F3E3CC', 0, 0.42, 0, {ry:Math.PI/2, arc:Math.PI, ts:18, rs:8});
  b(0.86, 0.12, 0.96, 0.05, '#FFB0C4', 0, 0.9, 0);
  b(0.6, 0.1, 0.3, 0.04, '#FF9FB4', 0, 0.99, 0);
  b(0.06, 0.5, 0.06, 0.02, '#FFD35C', 0.36, 0.96, 0.4);
  b(0.06, 0.5, 0.06, 0.02, '#FFD35C', 0.36, 0.96, -0.4);
}, {anchor:true});

item('crossing_sign','건널목 표지','special', A=>{
  const k=makeKit(A); const {b,s,c,cap}=k;
  cap(0.035, 0.78, '#FFFDF8', 0, 0.44, 0);
  c(0.09, 0.11, 0.06, '#FFD35C', 0, 0.03, 0, {seg:12});
  b(0.46, 0.09, 0.05, 0.025, '#FF6068', 0, 0.8, 0.05, {rz:0.62});
  b(0.46, 0.09, 0.05, 0.025, '#FF6068', 0, 0.8, 0.05, {rz:-0.62});
  b(0.34, 0.22, 0.05, 0.03, '#FFE08C', 0, 0.5, 0.06);
  b(0.05, 0.14, 0.03, 0.012, '#5C4652', 0, 0.51, 0.09);
  s(0.03, '#5C4652', 0, 0.43, 0.09);
  s(0.075, '#FFD35C', 0, 1.0, 0.02, {e:'#FFD35C'});
});

item('carousel','회전 목마','special', A=>{
  const k=makeKit(A); const {b,s,c,cone,tor}=k;
  c(0.46, 0.5, 0.08, '#FFF6E8', 0, 0.04, 0, {seg:24});
  c(0.4, 0.4, 0.04, '#FFC9D8', 0, 0.1, 0, {seg:24});
  c(0.06, 0.08, 0.78, '#FFD35C', 0, 0.5, 0, {seg:14});
  cone(0.52, 0.3, '#FF9FB4', 0, 1.06, 0, {seg:20});
  tor(0.5, 0.05, '#FFFDF8', 0, 0.92, 0, {rx:Math.PI/2, ts:24, rs:8});
  c(0.08, 0.1, 0.08, '#FFFDF8', 0, 0.9, 0, {seg:12});
  s(0.06, '#FFD35C', 0, 1.24, 0);
  for(let i=0;i<8;i++){ const a=i*Math.PI/4; s(0.07, i%2 ? '#FFFDF8' : '#FFD0DE', Math.cos(a)*0.47, 0.87, Math.sin(a)*0.47, {sy:0.7}); }
  const horse=(a, col)=>{
    const hx=Math.cos(a)*0.3, hz=Math.sin(a)*0.3;
    c(0.015, 0.015, 0.72, '#FFD35C', hx, 0.5, hz, {seg:6});
    s(0.1, col, hx, 0.52, hz, {sx:1.4, sy:0.8});
    s(0.06, col, hx+Math.cos(a)*0.12, 0.62, hz+Math.sin(a)*0.12);
  };
  horse(0.3, '#FFFDF8'); horse(2.4, '#FFE08C'); horse(4.5, '#BFE6FF');
});

item('ferris_wheel','미니 관람차','special', A=>{
  const k=makeKit(A); const {b,s,c,cap,tor}=k;
  for(const sx of [-1,1]) cap(0.04, 0.86, '#FFB3C4', sx*0.26, 0.43, 0, {rz: sx*0.42});
  cap(0.035, 0.56, '#FFFDF8', 0, 0.86, 0, {rz:Math.PI/2});
  tor(0.44, 0.04, '#8CC9F2', 0, 0.9, 0.02, {ts:28, rs:8});
  tor(0.24, 0.025, '#BFE6FF', 0, 0.9, 0.02, {ts:20, rs:6});
  c(0.07, 0.07, 0.1, '#FFD35C', 0, 0.9, 0, {rx:Math.PI/2, seg:14});
  for(let i=0;i<6;i++){ const a=i*Math.PI/6; b(0.02, 0.82, 0.02, 0.01, '#BFE6FF', 0, 0.9, 0.02, {rz:a}); }
  const gcol=['#FF9FB4','#FFE08C','#A9E9D0','#CFC0F8','#FF8E7E','#8CC9F2'];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3 + 0.3;
    const gx=Math.cos(a)*0.44, gy=0.9+Math.sin(a)*0.44;
    b(0.16, 0.13, 0.14, 0.05, gcol[i], gx, gy-0.06, 0.04, {seg:2});
  }
  s(0.05, '#FFD35C', 0, 1.42, 0.02);
});

item('rainbow_arch','무지개 아치','special', A=>{
  const k=makeKit(A); const {s,tor}=k;
  const cols=[['#FF9FB4',0.5],['#FFD35C',0.42],['#A9E9D0',0.34],['#8CC9F2',0.26]];
  for(const cc of cols) tor(cc[1], 0.045, cc[0], 0, 0.16, 0, {arc:Math.PI, ts:22, rs:8});
  const cloud=(x)=>{
    s(0.13, '#FFFFFF', x, 0.2, 0.02);
    s(0.11, '#F0F7FF', x-0.1, 0.15, 0.04);
    s(0.11, '#FFFFFF', x+0.1, 0.15, -0.02);
    s(0.09, '#E8F3FF', x, 0.1, 0.04);
  };
  cloud(-0.5); cloud(0.5);
});

item('balloons','하늘 풍선','special', A=>{
  const k=makeKit(A); const {b,s,cap}=k;
  b(0.16, 0.12, 0.16, 0.05, '#E6B585', 0, 0.06, 0, {seg:2});
  const cols=['#FF9FB4','#FFE08C','#A9E9D0','#8CC9F2','#CFC0F8'];
  const bs=[[-0.2,0.86,-0.05],[0.18,0.92,-0.08],[0.02,1.08,0.05],[-0.08,0.78,0.12],[0.22,0.76,0.1]];
  for(let i=0;i<bs.length;i++){
    const p=bs[i], col=cols[i%cols.length];
    s(0.15, col, p[0], p[1], p[2], {sy:1.2});
    s(0.04, col, p[0], p[1]-0.19, p[2], {sy:0.6});
    cap(0.008, Math.max(0.1, p[1]-0.34), '#FFFDF8', p[0]*0.5, (p[1]-0.19+0.12)/2, p[2]*0.5);
  }
  s(0.07, '#FF9FB4', -0.02, 0.2, 0.1);
});

item('windmill','풍차','special', A=>{
  const k=makeKit(A); const {b,s,c,cone,arch}=k;
  c(0.2, 0.34, 0.7, '#FFF6E8', 0, 0.35, 0, {seg:16});
  c(0.34, 0.36, 0.1, '#FFB0C4', 0, 0.05, 0, {seg:16});
  cone(0.3, 0.26, '#FF9FB4', 0, 0.82, 0, {seg:16});
  arch(0.14, 0.22, 0.04, 0.02, '#E6B585', 0, 0.16, 0.32);
  s(0.04, '#FFE08C', 0.1, 0.52, 0.29, {e:'#FFD35C'});
  c(0.05, 0.05, 0.1, '#FFD35C', 0, 0.72, 0.36, {rx:Math.PI/2, seg:12});
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2 + Math.PI/4;
    const bx=Math.cos(a)*0.26, by=0.72+Math.sin(a)*0.26;
    b(0.46, 0.12, 0.03, 0.02, '#FFFDF8', bx, by, 0.38, {rz:a});
    b(0.12, 0.06, 0.04, 0.015, '#FF9FB4', bx, by, 0.4, {rz:a});
  }
});

item('boat','꼬마 배','special', A=>{
  const k=makeKit(A); const {b,s,cap,ext}=k;
  b(0.8, 0.1, 0.44, 0.1, '#8FD3F5', 0, 0.06, 0, {seg:3, e:'#7DC8F0'});
  b(0.62, 0.2, 0.26, 0.09, '#FFF6E8', 0, 0.2, 0, {seg:3});
  b(0.64, 0.06, 0.28, 0.03, '#FF9FB4', 0, 0.25, 0);
  cap(0.02, 0.5, '#D9A674', 0, 0.55, 0);
  ext([[0,0.05],[0.34,0.05],[0,0.5]], 0.03, 0.008, '#FFFDF8', 0.03, 0.32, 0);
  ext([[0,0.05],[-0.24,0.05],[0,0.36]], 0.03, 0.008, '#FFC9D8', -0.03, 0.32, 0);
  s(0.045, '#FF6068', 0, 0.85, 0);
  s(0.06, '#DDF1FD', -0.34, 0.11, 0.12);
  s(0.05, '#DDF1FD', 0.32, 0.1, -0.1);
});

item('lighthouse','미니 등대','special', A=>{
  const k=makeKit(A); const {b,s,c,cone}=k;
  c(0.34, 0.38, 0.16, '#FFF6E8', 0, 0.08, 0, {seg:22});
  c(0.24, 0.3, 0.34, '#FF6E7C', 0, 0.33, 0, {seg:22});
  c(0.2, 0.24, 0.3, '#FFFDF8', 0, 0.65, 0, {seg:22});
  c(0.16, 0.2, 0.3, '#FF6E7C', 0, 0.95, 0, {seg:22});
  c(0.25, 0.25, 0.07, '#FFF6E8', 0, 1.13, 0, {seg:22});
  c(0.16, 0.16, 0.24, '#FFE9A0', 0, 1.28, 0, {seg:18, e:'#FFD35C'});
  cone(0.24, 0.24, '#FF6E7C', 0, 1.52, 0, {seg:20});
  s(0.055, '#FFD35C', 0, 1.67, 0);
  for(const a of [0.3, 1.7, 3.1, 4.5]) b(0.09, 0.07, 0.035, 0.015, '#BFE9FF', Math.cos(a)*0.205, 0.65, Math.sin(a)*0.205, {ry:-a});
}, {light:{y:0.75, scale:2.4, color:0xffe08a}});

item('bicycle','자전거','special', A=>{
  const k=makeKit(A); const {b,s,c,cap,tor}=k;
  const wheel=(x)=>{
    tor(0.17, 0.032, '#5C5064', x, 0.2, 0, {ts:20, rs:8});
    c(0.04, 0.04, 0.05, '#FFD35C', x, 0.2, 0, {rx:Math.PI/2, seg:10});
    s(0.03, '#FFFDF8', x, 0.2, 0.035);
  };
  wheel(-0.32); wheel(0.32);
  cap(0.022, 0.42, '#FF9FB4', -0.09, 0.3, 0, {rz:1.0});
  cap(0.022, 0.4, '#FF9FB4', 0.11, 0.32, 0, {rz:-0.9});
  cap(0.022, 0.36, '#FF9FB4', 0, 0.42, 0, {rz:Math.PI/2});
  cap(0.022, 0.36, '#FF9FB4', 0.16, 0.34, 0, {rz:1.2});
  b(0.14, 0.05, 0.1, 0.03, '#5C5064', -0.14, 0.5, 0);
  cap(0.02, 0.18, '#5C5064', 0.3, 0.5, 0, {rz:Math.PI/2});
  cap(0.02, 0.26, '#8E9BB0', 0.32, 0.4, 0, {rz:0.2});
  b(0.16, 0.14, 0.16, 0.04, '#F5D5AC', 0.44, 0.42, 0, {seg:2});
  s(0.05, '#FF9FB4', 0.44, 0.52, 0.02);
  s(0.045, '#FFE08C', 0.4, 0.5, -0.04);
  // little bell
  s(0.035, '#FFD35C', 0.22, 0.53, 0.04);
});

item('campfire','모닥불','special', A=>{
  const k=makeKit(A); const {s,cap,cone}=k;
  for(let i=0;i<7;i++){ const a=i*Math.PI*2/7; s(0.085, i%2 ? '#CFC9C0' : '#B8B2A8', Math.cos(a)*0.3, 0.06, Math.sin(a)*0.3, {sy:0.7}); }
  cap(0.055, 0.36, '#B4846C', 0, 0.12, 0, {rz:Math.PI/2, ry:0.3});
  cap(0.055, 0.36, '#9A6E58', 0, 0.12, 0, {rz:Math.PI/2, ry:-0.9});
  cap(0.045, 0.32, '#C99467', 0.02, 0.18, 0, {rx:Math.PI/2, ry:0.5});
  cone(0.13, 0.34, '#FF8E4A', 0, 0.36, 0, {e:'#FF8E4A', seg:8});
  cone(0.1, 0.28, '#FFB347', 0.02, 0.4, 0.02, {e:'#FFB347', seg:8});
  cone(0.06, 0.2, '#FFD35C', -0.02, 0.44, 0, {e:'#FFD35C', seg:8});
  s(0.03, '#FFE08C', 0.12, 0.6, 0.06, {e:'#FFE08C'});
  s(0.025, '#FFE08C', -0.1, 0.66, -0.04, {e:'#FFE08C'});
  cap(0.014, 0.42, '#C99467', 0.2, 0.4, 0.16, {rz:-0.5});
  s(0.05, '#FFFDF8', 0.3, 0.52, 0.16);
}, {light:{y:0.45, scale:2.8, color:0xff9a4b}});

/* ============================================================
   TRAIN GEOMETRY (moving train) + export
============================================================ */
const TRAIN_SCALE = 0.58;
const _tg = {};
function trainGeometry(kind){
  if(_tg[kind]) return _tg[kind];
  const A = [];
  if(kind === 'engine') buildEngineParts(A);
  else if(kind === 'carPink') buildCarParts(A, '#FFB7C8', '#FF93AA');
  else buildCarParts(A, '#FFE08C', '#FFC94E');
  const m = mergeParts(A, { scale: TRAIN_SCALE });
  _tg[kind] = { geo: toBG(m.opaque), glow: m.glow.idx.length ? toBG(m.glow) : null };
  return _tg[kind];
}

window.VOXEL_MEGA = {
  defs: ITEM_LIST.map(it => ({ key: it.key, label: it.label, cat: it.cat, light: it.opts.light || null })),
  get: getMerged,
  geometry: getGeometry,
  trainGeometry: trainGeometry,
  TRAIN_SCALE: TRAIN_SCALE
};

})();
