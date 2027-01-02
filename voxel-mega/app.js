/* ============================================================
   우리 집 3D 복셀 빌더 — app.js
   Three.js (r160, bundled locally) voxel house-building sandbox
============================================================ */
(function(){
'use strict';

const T = window.THREE;
const MEGA = window.VOXEL_MEGA || null;
if(!T){
  // 3D 엔진 파일을 읽지 못한 경우: 조용히 멈추지 않고 화면에 이유를 보여 준다.
  if(window.__voxelFatal){
    window.__voxelFatal('3D 엔진 파일을 불러오지 못했어요',
      '앱을 완전히 껐다가 다시 열어 주세요. 계속 이 화면이 나오면 아래 [오류 내용]을 캡처해서 보내 주세요.',
      'three.global.js 를 읽지 못했어요');
  } else {
    document.body.innerHTML = '<p style="padding:24px">3D 엔진을 불러오지 못했어요.</p>';
  }
  return;
}

/* ============================================================
   Utilities
============================================================ */
function mulberry32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, z){
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function hash3(x, y, z){
  const s = Math.sin(x * 127.1 + y * 269.5 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ============================================================
   Pixel-art texture tiles (16x16) — same art as the preview engine
============================================================ */
const TILE = 16;
const tileCanvases = {};
function mkTile(name, seed, fn){
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d');
  fn(g, mulberry32(seed));
  tileCanvases[name] = c;
}
const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

function dirtFill(g, r){
  px(g, 0, 0, 16, 16, '#8a593a');
  const pal = ['#7a4c30', '#966442', '#6d4329', '#9c6d4b', '#845434'];
  for(let i = 0; i < 86; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, pal[(r() * pal.length) | 0]);
  for(let i = 0; i < 7; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 1, '#684026');
}

mkTile('grass_top', 11, (g, r) => {
  px(g, 0, 0, 16, 16, '#6dbf47');
  const pal = ['#7bd158', '#63b23f', '#5aa938', '#86d963', '#4f9f35'];
  for(let i = 0; i < 96; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, pal[(r() * pal.length) | 0]);
  for(let i = 0; i < 12; i++) px(g, (r() * 14) | 0, (r() * 16) | 0, 2, 1, r() < 0.5 ? '#7bd158' : '#63b23f');
});

mkTile('grass_side', 12, (g, r) => {
  dirtFill(g, r);
  for(let x = 0; x < 16; x++){
    let h = 3 + (r() < 0.55 ? 1 : 0) + (r() < 0.22 ? 1 : 0);
    px(g, x, 0, 1, h, '#6dbf47');
    px(g, x, 0, 1, 1, r() < 0.5 ? '#86d963' : '#7bd158');
    px(g, x, h - 1, 1, 1, '#5aa938');
    if(r() < 0.22) px(g, x, h, 1, 1, '#4f9f35');
  }
});

mkTile('dirt', 13, (g, r) => dirtFill(g, r));

mkTile('stone', 14, (g, r) => {
  px(g, 0, 0, 16, 16, '#99a2aa');
  const pal = ['#8b949c', '#a6afb6', '#9099a1', '#b0b8bf', '#848d95'];
  for(let i = 0; i < 76; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, pal[(r() * pal.length) | 0]);
  const cracks = [[2, 3, 3], [9, 6, 4], [11, 11, 3], [4, 12, 2]];
  for(const [x, y, l] of cracks){
    px(g, x, y, l, 1, '#7a838b');
    px(g, x, y + 1, 1, 2, '#7a838b');
  }
});

mkTile('cobble', 15, (g, r) => {
  px(g, 0, 0, 16, 16, '#8a8375');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    const off = (row % 2) ? -4 : 0;
    for(let bx = off; bx < 16; bx += 8){
      for(let yy = 0; yy < 3; yy++){
        for(let xx = 1; xx < 7; xx++){
          const X = bx + xx;
          if(X < 0 || X > 15) continue;
          let c = yy === 0 ? '#c7c1b4' : yy === 2 ? '#a39c8e' : '#b6afa2';
          if(xx === 5) c = '#a8a194';
          if(r() < 0.12) c = '#bdb6a9';
          px(g, X, y + yy, 1, 1, c);
        }
      }
    }
  }
});

mkTile('oak_log_side', 16, (g, r) => {
  px(g, 0, 0, 16, 16, '#8a5a33');
  for(let x = 0; x < 16; x++){
    const t = r();
    const c = t < 0.25 ? '#744828' : t < 0.5 ? '#96643a' : t < 0.72 ? '#80512d' : '#8d5c35';
    for(let y = 0; y < 16; y++) if(r() < 0.86) px(g, x, y, 1, 1, c);
  }
  for(const x of [3, 9, 14]) for(let y = 0; y < 16; y++) if(r() < 0.8) px(g, x, y, 1, 1, '#68401f');
  px(g, 6, 7, 2, 3, '#5c3819'); px(g, 6, 8, 1, 1, '#74482a');
});

mkTile('oak_log_top', 17, (g, r) => {
  px(g, 0, 0, 16, 16, '#c49258');
  const ring = (inset, c) => {
    px(g, inset, inset, 16 - 2 * inset, 1, c);
    px(g, inset, 15 - inset, 16 - 2 * inset, 1, c);
    px(g, inset, inset, 1, 16 - 2 * inset, c);
    px(g, 15 - inset, inset, 1, 16 - 2 * inset, c);
  };
  ring(1, '#8a5a33'); ring(3, '#d6a670'); ring(5, '#9a6a3f'); ring(7, '#8a5a33');
  px(g, 7, 7, 2, 2, '#7a4d2a');
  for(let i = 0; i < 18; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, 'rgba(120,80,40,0.35)');
});

mkTile('oak_plank', 18, (g, r) => {
  px(g, 0, 0, 16, 16, '#c99a5b');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#dcb178');
    px(g, 0, y + 3, 16, 1, '#a87a42');
    px(g, 0, y + 1, 16, 1, '#cf9f60');
    for(let i = 0; i < 4; i++) px(g, (r() * 13) | 0, y + 1 + ((r() * 2) | 0), 2 + ((r() * 2) | 0), 1, '#bd8d50');
    const jx = (row % 2 === 0) ? 4 : 11;
    px(g, jx, y, 1, 4, '#9c6f3a');
  }
});

mkTile('birch_plank', 29, (g, r) => {
  px(g, 0, 0, 16, 16, '#ecdfc0');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#f8f0da');
    px(g, 0, y + 3, 16, 1, '#c6b186');
    px(g, 0, y + 1, 16, 1, '#e7d8b4');
    for(let i = 0; i < 4; i++) px(g, (r() * 13) | 0, y + 1 + ((r() * 2) | 0), 2 + ((r() * 2) | 0), 1, '#d8c69d');
    const jx = (row % 2 === 0) ? 5 : 12;
    px(g, jx, y, 1, 4, '#b7a277');
    if(row === 1) px(g, 3, y + 1, 2, 2, '#cbb78c');
    if(row === 3) px(g, 9, y + 1, 2, 1, '#cbb78c');
  }
});

mkTile('brick', 19, (g, r) => {
  px(g, 0, 0, 16, 16, '#d7cdbc');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    const off = (row % 2) ? 4 : 0;
    for(let bx = off - 8; bx < 16; bx += 8){
      for(let yy = 0; yy < 3; yy++){
        for(let xx = 1; xx < 7; xx++){
          const X = bx + xx;
          if(X < 0 || X > 15) continue;
          let c = yy === 0 ? '#c66a50' : yy === 2 ? '#a14b36' : '#b65a43';
          if(xx === 5) c = '#a04a35';
          if(r() < 0.10) c = yy === 0 ? '#bd6048' : '#ad523c';
          px(g, X, y + yy, 1, 1, c);
        }
      }
    }
  }
});

mkTile('plaster', 20, (g, r) => {
  px(g, 0, 0, 16, 16, '#f4ead4');
  for(let i = 0; i < 46; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#ece0c8', '#faf3e3', '#e7dabf'][(r() * 3) | 0]);
  px(g, 2, 2, 4, 1, '#faf4e6'); px(g, 9, 11, 4, 1, '#ece1c9');
});

mkTile('glass', 21, (g, r) => {
  g.clearRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(168,224,255,0.36)'; g.fillRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(120,200,246,0.22)'; g.fillRect(1, 9, 14, 6);
  g.fillStyle = 'rgba(238,251,255,0.97)';
  g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
  g.fillStyle = 'rgba(255,255,255,0.82)';
  for(let i = 0; i < 5; i++) g.fillRect(4 + i, 10 - i, 1, 1);
  for(let i = 0; i < 3; i++) g.fillRect(10 + i, 12 - i, 1, 1);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(3, 12, 1, 1); g.fillRect(12, 5, 1, 1);
});

mkTile('water', 22, (g, r) => {
  g.clearRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(40,166,224,0.90)'; g.fillRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(26,128,196,0.52)';
  for(let i = 0; i < 4; i++) g.fillRect((r() * 14) | 0, (r() * 16) | 0, 2, 1);
  g.fillStyle = 'rgba(88,216,238,0.92)';
  for(let i = 0; i < 9; i++) g.fillRect((r() * 12) | 0, (r() * 16) | 0, 3 + ((r() * 2) | 0), 1);
  g.fillStyle = 'rgba(158,246,240,0.95)';
  for(let i = 0; i < 6; i++) g.fillRect((r() * 12) | 0, (r() * 16) | 0, 2, 1);
  // 반짝이는 물결 스파클
  g.fillStyle = 'rgba(240,255,255,0.98)';
  for(let i = 0; i < 7; i++) g.fillRect((r() * 15) | 0, (r() * 16) | 0, 1, 1);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.fillRect(4, 3, 1, 1); g.fillRect(5, 2, 1, 1); g.fillRect(11, 11, 1, 1); g.fillRect(12, 10, 1, 1);
});

mkTile('roof_terracotta', 23, (g, r) => {
  px(g, 0, 0, 16, 16, '#cd5f37');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#ea8a62');
    px(g, 0, y + 1, 16, 1, '#d96d43');
    px(g, 0, y + 2, 16, 1, '#c75a34');
    px(g, 0, y + 3, 16, 1, '#9c4327');
    const off = (row % 2) * 2;
    for(let x = off; x < 16; x += 4){
      px(g, x, y, 1, 3, '#a84c2c');
      px(g, x + 1, y, 2, 1, '#f09772');
    }
  }
});

mkTile('roof_mint', 30, (g, r) => {
  px(g, 0, 0, 16, 16, '#5fbfa7');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#9ae5d2');
    px(g, 0, y + 1, 16, 1, '#74cdb8');
    px(g, 0, y + 2, 16, 1, '#57b19b');
    px(g, 0, y + 3, 16, 1, '#3a8876');
    const off = (row % 2) * 2;
    for(let x = off; x < 16; x += 4){
      px(g, x, y, 1, 3, '#3f8f7d');
      px(g, x + 1, y, 2, 1, '#a9efdd');
    }
  }
});

mkTile('roof_slate', 24, (g, r) => {
  px(g, 0, 0, 16, 16, '#5c6f85');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#8a9fb6');
    px(g, 0, y + 1, 16, 1, '#677a92');
    px(g, 0, y + 2, 16, 1, '#56687e');
    px(g, 0, y + 3, 16, 1, '#3b4b60');
    const off = (row % 2) * 2;
    for(let x = off; x < 16; x += 4){
      px(g, x, y, 1, 3, '#46566b');
      px(g, x + 1, y, 2, 1, '#93a8bf');
    }
  }
});

mkTile('leaves', 25, (g, r) => {
  px(g, 0, 0, 16, 16, '#4b9a3c');
  const pal = ['#3c8431', '#5db24e', '#2f6e29', '#69bd58', '#35792c', '#4ea542'];
  for(let i = 0; i < 120; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, pal[(r() * pal.length) | 0]);
  for(let i = 0; i < 7; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 2, '#2b6624');
});

mkTile('leaves2', 26, (g, r) => {
  px(g, 0, 0, 16, 16, '#61ae4a');
  const pal = ['#4e993e', '#7bc763', '#3f8532', '#8ad272', '#569f41', '#70ba59'];
  for(let i = 0; i < 120; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, pal[(r() * pal.length) | 0]);
  for(let i = 0; i < 6; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 2, '#397a2e');
});

mkTile('lantern', 27, (g, r) => {
  px(g, 0, 0, 16, 16, '#33281d');
  px(g, 1, 1, 14, 14, '#4a3a2a');
  px(g, 2, 2, 12, 12, '#ffbb42');
  px(g, 3, 3, 10, 10, '#ffd35e');
  px(g, 4, 4, 8, 8, '#ffe58a');
  px(g, 6, 6, 4, 4, '#fff6c4');
  px(g, 7, 2, 2, 12, 'rgba(70,52,34,0.5)');
  px(g, 2, 7, 12, 2, 'rgba(70,52,34,0.35)');
  px(g, 0, 0, 16, 2, '#33281d'); px(g, 0, 14, 16, 2, '#33281d');
  px(g, 0, 0, 2, 16, '#33281d'); px(g, 14, 0, 2, 16, '#33281d');
  px(g, 3, 3, 1, 1, '#8a6a48'); px(g, 12, 3, 1, 1, '#8a6a48');
  px(g, 3, 12, 1, 1, '#8a6a48'); px(g, 12, 12, 1, 1, '#8a6a48');
});

mkTile('door', 28, (g, r) => {
  px(g, 0, 0, 16, 16, '#6b4423');
  px(g, 1, 1, 14, 14, '#a9703e');
  for(let x = 5; x < 15; x += 4) px(g, x, 1, 1, 14, '#8a5a30');
  for(const [py, ph] of [[2, 5], [9, 5]]){
    px(g, 3, py, 10, ph, '#8a5a30');
    px(g, 4, py + 1, 8, ph - 2, '#b17a48');
    px(g, 4, py + 1, 8, 1, '#cd9665');
  }
  px(g, 12, 8, 2, 2, '#ffd35e'); px(g, 12, 8, 1, 1, '#fff2b0');
});

const TILE_NAMES = [
  'grass_top', 'grass_side', 'dirt', 'stone', 'cobble', 'oak_log_side', 'oak_log_top', 'oak_plank',
  'birch_plank', 'brick', 'plaster', 'glass', 'water', 'roof_terracotta', 'roof_mint', 'roof_slate',
  'leaves', 'leaves2', 'lantern', 'door'
];
const ATLAS_COLS = 8, ATLAS_ROWS = 4;
const ATLAS_W = ATLAS_COLS * TILE, ATLAS_H = ATLAS_ROWS * TILE;
const tileIndex = {};
TILE_NAMES.forEach((n, i) => { tileIndex[n] = i; });

const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = ATLAS_W; atlasCanvas.height = ATLAS_H;
{
  const g = atlasCanvas.getContext('2d');
  TILE_NAMES.forEach((n, i) => {
    const col = i % ATLAS_COLS, row = (i / ATLAS_COLS) | 0;
    g.drawImage(tileCanvases[n], col * TILE, row * TILE);
  });
}
const atlasTex = new T.CanvasTexture(atlasCanvas);
atlasTex.magFilter = T.NearestFilter;
atlasTex.minFilter = T.NearestFilter;
atlasTex.generateMipmaps = false;
atlasTex.colorSpace = T.SRGBColorSpace;

const _uvCache = {};
function tileUV(name){
  let t = _uvCache[name];
  if(t) return t;
  const i = tileIndex[name];
  const col = i % ATLAS_COLS, row = (i / ATLAS_COLS) | 0;
  const inset = 0.12;
  t = {
    u0: (col * TILE + inset) / ATLAS_W,
    u1: ((col + 1) * TILE - inset) / ATLAS_W,
    vt: 1 - (row * TILE + inset) / ATLAS_H,
    vb: 1 - ((row + 1) * TILE - inset) / ATLAS_H
  };
  _uvCache[name] = t;
  return t;
}

/* ============================================================
   3D furniture / garden mini-models  [x0,y0,z0, x1,y1,z1, color]
============================================================ */
function bedBoxes(main, light, dark){
  return [
    [0.06, 0.00, 0.04, 0.94, 0.80, 0.12, '#b07a48'], // headboard
    [0.11, 0.12, 0.055, 0.89, 0.72, 0.125, dark],     // headboard panel
    [0.06, 0.00, 0.10, 0.94, 0.16, 0.96, '#b07a48'], // frame
    [0.06, 0.00, 0.90, 0.94, 0.40, 0.97, '#b07a48'], // footboard
    [0.09, 0.16, 0.12, 0.91, 0.40, 0.92, main],       // mattress + blanket
    [0.09, 0.40, 0.44, 0.91, 0.47, 0.92, light],      // folded blanket
    [0.09, 0.40, 0.40, 0.91, 0.44, 0.44, dark],       // stripe
    [0.16, 0.40, 0.15, 0.84, 0.54, 0.38, '#fff7ee']   // pillow
  ];
}
const MODEL_BOXES = {};

MODEL_BOXES.bed_pink = bedBoxes('#f48fb4', '#ffc2d9', '#dd6f97');
MODEL_BOXES.bed_mint = bedBoxes('#7fd9c0', '#b3f0df', '#54b89c');
MODEL_BOXES.bed_blue = bedBoxes('#78b4f2', '#b0d4fb', '#4f8fd6');

MODEL_BOXES.sofa = [
  [0.04, 0.00, 0.10, 0.96, 0.24, 0.92, '#4f9aa6'], // base
  [0.04, 0.24, 0.08, 0.96, 0.68, 0.26, '#428a97'], // backrest
  [0.04, 0.24, 0.26, 0.16, 0.52, 0.92, '#4f9aa6'], // arm L
  [0.84, 0.24, 0.26, 0.96, 0.52, 0.92, '#4f9aa6'], // arm R
  [0.17, 0.24, 0.28, 0.49, 0.38, 0.90, '#73c1cb'], // cushion L
  [0.51, 0.24, 0.28, 0.83, 0.38, 0.90, '#73c1cb'], // cushion R
  [0.20, 0.38, 0.30, 0.40, 0.56, 0.48, '#ffd166']  // pillow
];

MODEL_BOXES.chair = [
  [0.14, 0.00, 0.14, 0.24, 0.36, 0.24, '#a06d3b'],
  [0.76, 0.00, 0.14, 0.86, 0.36, 0.24, '#a06d3b'],
  [0.14, 0.00, 0.76, 0.24, 0.36, 0.86, '#a06d3b'],
  [0.76, 0.00, 0.76, 0.86, 0.36, 0.86, '#a06d3b'],
  [0.12, 0.36, 0.12, 0.88, 0.46, 0.88, '#cf9a5e'], // seat
  [0.14, 0.46, 0.14, 0.24, 0.92, 0.24, '#b47f48'], // back post L
  [0.76, 0.46, 0.14, 0.86, 0.92, 0.24, '#b47f48'], // back post R
  [0.14, 0.66, 0.15, 0.86, 0.90, 0.23, '#cf9a5e'], // slat upper
  [0.14, 0.50, 0.15, 0.86, 0.58, 0.23, '#bf8a50']  // slat lower
];

MODEL_BOXES.table = [
  [0.08, 0.46, 0.08, 0.92, 0.56, 0.92, '#dba966'], // top
  [0.10, 0.38, 0.10, 0.90, 0.46, 0.90, '#b98650'], // apron
  [0.12, 0.00, 0.12, 0.24, 0.46, 0.24, '#b07a48'],
  [0.76, 0.00, 0.12, 0.88, 0.46, 0.24, '#b07a48'],
  [0.12, 0.00, 0.76, 0.24, 0.46, 0.88, '#b07a48'],
  [0.76, 0.00, 0.76, 0.88, 0.46, 0.88, '#b07a48'],
  [0.40, 0.56, 0.38, 0.62, 0.60, 0.60, '#f7f0e2'], // plate
  [0.46, 0.60, 0.44, 0.56, 0.70, 0.54, '#ef5340']  // apple
];

MODEL_BOXES.desk = [
  [0.04, 0.48, 0.10, 0.96, 0.58, 0.94, '#cfa46c'], // top
  [0.06, 0.42, 0.12, 0.94, 0.48, 0.92, '#b3884f'], // apron
  [0.06, 0.00, 0.16, 0.16, 0.48, 0.28, '#b3884f'], // leg front
  [0.06, 0.00, 0.76, 0.16, 0.48, 0.88, '#b3884f'], // leg back
  [0.58, 0.10, 0.12, 0.94, 0.42, 0.84, '#bd9157'], // drawer cabinet
  [0.64, 0.26, 0.84, 0.88, 0.32, 0.88, '#f2d98c'], // handle upper
  [0.64, 0.14, 0.84, 0.88, 0.20, 0.88, '#f2d98c'], // handle lower
  [0.12, 0.58, 0.22, 0.24, 0.76, 0.34, '#6fa8dc'], // pencil cup
  [0.15, 0.76, 0.25, 0.17, 0.86, 0.27, '#ffd23f'], // pencil
  [0.19, 0.76, 0.26, 0.21, 0.84, 0.28, '#ef5340'],
  [0.42, 0.58, 0.32, 0.76, 0.63, 0.66, '#ef7d74'], // book
  [0.44, 0.63, 0.34, 0.74, 0.65, 0.64, '#fff1e8']  // pages
];

(function buildBookshelf(){
  const b = [];
  const wood = '#a9743f', wood2 = '#8d5f31';
  b.push([0.08, 0.90, 0.14, 0.92, 0.98, 0.86, wood]); // top
  b.push([0.08, 0.00, 0.14, 0.92, 0.08, 0.86, wood]); // bottom
  b.push([0.08, 0.08, 0.14, 0.16, 0.90, 0.86, wood2]); // left
  b.push([0.84, 0.08, 0.14, 0.92, 0.90, 0.86, wood2]); // right
  b.push([0.16, 0.08, 0.14, 0.84, 0.90, 0.22, '#6e4a28']); // back
  b.push([0.16, 0.34, 0.22, 0.84, 0.39, 0.84, wood]); // shelf 1
  b.push([0.16, 0.62, 0.22, 0.84, 0.66, 0.84, wood]); // shelf 2
  const cols = ['#ef6a5a', '#f7b24b', '#67c3a5', '#6fa8dc', '#b58be0', '#f28cb0', '#ffd95e', '#e8e2d4'];
  const rng = mulberry32(42);
  const tiers = [[0.08, 0.34], [0.39, 0.62], [0.66, 0.90]];
  for(const [y0, y1] of tiers){
    let x = 0.19;
    while(x < 0.79){
      const w = 0.05 + rng() * 0.035;
      if(rng() < 0.14){ x += 0.055; continue; }
      const h = (y1 - y0) * (0.62 + rng() * 0.32);
      b.push([x, y0, 0.50, Math.min(0.82, x + w), y0 + h, 0.82, cols[(rng() * cols.length) | 0]]);
      x += w + 0.012;
    }
  }
  MODEL_BOXES.bookshelf = b;
})();

MODEL_BOXES.sink = [
  [0.04, 0.00, 0.08, 0.96, 0.60, 0.90, '#ece5d6'], // cabinet
  [0.08, 0.08, 0.90, 0.48, 0.54, 0.93, '#d6ccb8'], // door L
  [0.52, 0.08, 0.90, 0.92, 0.54, 0.93, '#d6ccb8'], // door R
  [0.42, 0.28, 0.93, 0.47, 0.38, 0.96, '#a89270'],
  [0.53, 0.28, 0.93, 0.58, 0.38, 0.96, '#a89270'],
  [0.02, 0.60, 0.04, 0.98, 0.68, 0.94, '#bcc4cc'], // counter
  [0.08, 0.68, 0.12, 0.62, 0.71, 0.84, '#dfe5ea'], // basin rim
  [0.14, 0.71, 0.18, 0.56, 0.72, 0.78, '#5d6a76'], // basin inside
  [0.72, 0.68, 0.46, 0.80, 0.92, 0.52, '#d3dae1'], // faucet stem
  [0.56, 0.86, 0.46, 0.80, 0.92, 0.52, '#d3dae1']  // spout
];

MODEL_BOXES.bathtub = [
  [0.04, 0.06, 0.08, 0.96, 0.52, 0.92, '#f2f6fa'], // body
  [0.10, 0.52, 0.14, 0.90, 0.58, 0.86, '#e2e9f1'], // rim
  [0.14, 0.58, 0.18, 0.86, 0.60, 0.82, '#8fd0f5'], // water
  [0.22, 0.60, 0.26, 0.36, 0.66, 0.40, '#ffffff'], // foam
  [0.44, 0.60, 0.30, 0.56, 0.65, 0.42, '#ffffff'],
  [0.62, 0.60, 0.50, 0.72, 0.64, 0.60, '#ffffff'],
  [0.10, 0.00, 0.18, 0.22, 0.10, 0.30, '#e8c15a'], // feet
  [0.78, 0.00, 0.70, 0.90, 0.10, 0.82, '#e8c15a'],
  [0.88, 0.52, 0.44, 0.94, 0.80, 0.50, '#e8c15a'], // faucet
  [0.78, 0.74, 0.44, 0.88, 0.80, 0.50, '#e8c15a']
];

MODEL_BOXES.tv = [
  [0.06, 0.00, 0.14, 0.94, 0.26, 0.86, '#7a5a3e'], // console
  [0.10, 0.06, 0.86, 0.46, 0.22, 0.90, '#5f452e'], // drawer L
  [0.54, 0.06, 0.86, 0.90, 0.22, 0.90, '#5f452e'], // drawer R
  [0.42, 0.26, 0.46, 0.58, 0.34, 0.56, '#3a3f4a'], // stand
  [0.08, 0.34, 0.44, 0.92, 0.96, 0.54, '#2e3440'], // frame
  [0.14, 0.40, 0.54, 0.86, 0.90, 0.56, '#8fd8ff'], // screen
  [0.18, 0.44, 0.56, 0.46, 0.58, 0.57, '#d6f1ff'], // shine
  [0.18, 0.60, 0.56, 0.38, 0.64, 0.57, '#d6f1ff'],
  [0.18, 0.82, 0.56, 0.82, 0.87, 0.57, '#63b4ef']
];

MODEL_BOXES.carpet = [
  [0.03, 0.00, 0.03, 0.97, 0.045, 0.97, '#e8799a'],
  [0.10, 0.045, 0.10, 0.90, 0.060, 0.90, '#ffe3ec'],
  [0.18, 0.060, 0.18, 0.82, 0.070, 0.82, '#f7b7c9'],
  [0.34, 0.070, 0.34, 0.66, 0.078, 0.66, '#ffe3ec']
];

MODEL_BOXES.flower_red = [
  [0.46, 0.00, 0.46, 0.54, 0.32, 0.54, '#3f8f3a'],
  [0.30, 0.08, 0.44, 0.46, 0.15, 0.56, '#4aa043'],
  [0.54, 0.14, 0.44, 0.70, 0.21, 0.56, '#4aa043'],
  [0.32, 0.32, 0.32, 0.68, 0.46, 0.68, '#ef5340'],
  [0.40, 0.46, 0.40, 0.60, 0.52, 0.60, '#ffd95e'],
  [0.40, 0.34, 0.26, 0.60, 0.44, 0.32, '#ef5340'],
  [0.40, 0.34, 0.68, 0.60, 0.44, 0.74, '#ef5340'],
  [0.26, 0.34, 0.40, 0.32, 0.44, 0.60, '#ef5340'],
  [0.68, 0.34, 0.40, 0.74, 0.44, 0.60, '#ef5340']
];

MODEL_BOXES.flower_yellow = [
  [0.46, 0.00, 0.46, 0.54, 0.32, 0.54, '#3f8f3a'],
  [0.30, 0.08, 0.44, 0.46, 0.15, 0.56, '#4aa043'],
  [0.54, 0.14, 0.44, 0.70, 0.21, 0.56, '#4aa043'],
  [0.32, 0.32, 0.32, 0.68, 0.46, 0.68, '#ffd23f'],
  [0.40, 0.46, 0.40, 0.60, 0.52, 0.60, '#f59f2d'],
  [0.40, 0.34, 0.26, 0.60, 0.44, 0.32, '#ffd23f'],
  [0.40, 0.34, 0.68, 0.60, 0.44, 0.74, '#ffd23f'],
  [0.26, 0.34, 0.40, 0.32, 0.44, 0.60, '#ffd23f'],
  [0.68, 0.34, 0.40, 0.74, 0.44, 0.60, '#ffd23f']
];

MODEL_BOXES.tulip = [
  [0.46, 0.00, 0.46, 0.54, 0.42, 0.54, '#3f8f3a'],
  [0.28, 0.10, 0.44, 0.46, 0.17, 0.56, '#4aa043'],
  [0.54, 0.18, 0.44, 0.72, 0.25, 0.56, '#4aa043'],
  [0.34, 0.42, 0.34, 0.66, 0.66, 0.66, '#ff7fae'],
  [0.34, 0.62, 0.34, 0.42, 0.74, 0.42, '#ffa6c9'],
  [0.58, 0.62, 0.34, 0.66, 0.74, 0.42, '#ffa6c9'],
  [0.46, 0.60, 0.42, 0.54, 0.72, 0.50, '#ffc2dc'],
  [0.42, 0.42, 0.26, 0.58, 0.60, 0.34, '#ff6b9d']
];

MODEL_BOXES.plant_pot = [
  [0.26, 0.00, 0.26, 0.74, 0.30, 0.74, '#cc6a48'],
  [0.22, 0.28, 0.22, 0.78, 0.38, 0.78, '#b35537'],
  [0.30, 0.38, 0.30, 0.70, 0.40, 0.70, '#6b4a33'],
  [0.46, 0.40, 0.46, 0.54, 0.82, 0.54, '#4a9440'],
  [0.30, 0.52, 0.44, 0.46, 0.60, 0.56, '#66bd57'],
  [0.54, 0.60, 0.44, 0.72, 0.68, 0.56, '#66bd57'],
  [0.40, 0.72, 0.34, 0.60, 0.80, 0.54, '#4a9440'],
  [0.42, 0.80, 0.40, 0.58, 0.92, 0.56, '#5fb84f']
];

MODEL_BOXES.bush = [
  [0.12, 0.00, 0.12, 0.88, 0.42, 0.88, '#4d9b40'],
  [0.22, 0.42, 0.22, 0.78, 0.66, 0.78, '#63b452'],
  [0.36, 0.66, 0.36, 0.64, 0.82, 0.64, '#74c460'],
  [0.20, 0.22, 0.80, 0.48, 0.40, 0.93, '#58a949'],
  [0.06, 0.16, 0.28, 0.16, 0.34, 0.56, '#58a949'],
  [0.30, 0.26, 0.88, 0.38, 0.34, 0.95, '#ef5340'],
  [0.62, 0.42, 0.78, 0.70, 0.50, 0.86, '#ef5340']
];

MODEL_BOXES.mushroom = [
  [0.40, 0.00, 0.40, 0.60, 0.34, 0.60, '#f3e6cf'],
  [0.18, 0.34, 0.18, 0.82, 0.58, 0.82, '#e24a3c'],
  [0.26, 0.58, 0.26, 0.74, 0.66, 0.74, '#ef5c4c'],
  [0.28, 0.66, 0.36, 0.40, 0.70, 0.48, '#fff4e6'],
  [0.60, 0.66, 0.52, 0.72, 0.70, 0.64, '#fff4e6'],
  [0.44, 0.66, 0.62, 0.54, 0.70, 0.72, '#fff4e6'],
  [0.26, 0.44, 0.82, 0.42, 0.54, 0.85, '#fff4e6']
];

const FENCE_ICON_BOXES = [
  [0.44, 0.00, 0.44, 0.56, 0.78, 0.56, '#c99a5b'],
  [0.40, 0.78, 0.40, 0.60, 0.90, 0.60, '#dcb178'],
  [0.10, 0.40, 0.46, 0.44, 0.50, 0.54, '#c99a5b'],
  [0.56, 0.40, 0.46, 0.90, 0.50, 0.54, '#c99a5b'],
  [0.10, 0.64, 0.46, 0.44, 0.74, 0.54, '#dcb178'],
  [0.56, 0.64, 0.46, 0.90, 0.74, 0.54, '#dcb178']
];
const SLAB_ICON_BOXES = [
  [0.00, 0.00, 0.00, 1.00, 0.18, 1.00, '#a8a194'],
  [0.12, 0.18, 0.12, 0.36, 0.24, 0.36, '#c7c1b4'],
  [0.52, 0.18, 0.40, 0.80, 0.24, 0.68, '#bdb6a9'],
  [0.30, 0.18, 0.66, 0.52, 0.24, 0.86, '#c7c1b4']
];

/* ============================================================
   Block registry — 35 buildable items in 3 categories
============================================================ */
const BLOCK_DEFS = [
  // 🧱 건축 (14)
  { key:'grass', label:'잔디', cat:'build', kind:'cube', top:'grass_top', side:'grass_side', bottom:'dirt' },
  { key:'dirt', label:'흙', cat:'build', kind:'cube', all:'dirt' },
  { key:'oak_plank', label:'참나무 판자', cat:'build', kind:'cube', all:'oak_plank' },
  { key:'birch_plank', label:'자작나무 판자', cat:'build', kind:'cube', all:'birch_plank' },
  { key:'brick', label:'벽돌', cat:'build', kind:'cube', all:'brick' },
  { key:'plaster', label:'크림 회벽', cat:'build', kind:'cube', all:'plaster' },
  { key:'stone', label:'돌', cat:'build', kind:'cube', all:'stone' },
  { key:'roof_slate', label:'슬레이트', cat:'build', kind:'cube', all:'roof_slate' },
  { key:'roof_terracotta', label:'테라코타 지붕', cat:'build', kind:'cube', all:'roof_terracotta' },
  { key:'roof_mint', label:'민트 지붕', cat:'build', kind:'cube', all:'roof_mint' },
  { key:'glass', label:'유리창', cat:'build', kind:'glass', all:'glass' },
  { key:'door', label:'나무 문', cat:'build', kind:'cube', all:'door' },
  { key:'fence', label:'울타리', cat:'build', kind:'fence' },
  { key:'water', label:'물', cat:'build', kind:'water', all:'water' },
  // 🛋️ 침실·거실 (9) — legacy furniture, remapped to the new 5-tab layout
  { key:'bed_pink', label:'핑크 침대', cat:'living', kind:'model' },
  { key:'bed_mint', label:'민트 침대', cat:'living', kind:'model' },
  { key:'bed_blue', label:'블루 침대', cat:'living', kind:'model' },
  { key:'sofa', label:'소파', cat:'living', kind:'model' },
  { key:'chair', label:'원목 의자', cat:'living', kind:'model' },
  { key:'desk', label:'책상', cat:'living', kind:'model' },
  { key:'bookshelf', label:'원목 책장', cat:'living', kind:'model' },
  { key:'tv', label:'TV', cat:'living', kind:'model' },
  { key:'carpet', label:'카펫', cat:'living', kind:'model' },
  // 🍳 주방·욕실 legacy (3)
  { key:'table', label:'테이블', cat:'kitchen', kind:'model' },
  { key:'sink', label:'주방 싱크대', cat:'kitchen', kind:'model' },
  { key:'bathtub', label:'욕조', cat:'kitchen', kind:'model' },
  // 🌳 정원·빛 (9)
  { key:'lantern', label:'랜턴', cat:'garden', kind:'lantern', all:'lantern' },
  { key:'flower_red', label:'빨강 꽃', cat:'garden', kind:'model' },
  { key:'flower_yellow', label:'노랑 꽃', cat:'garden', kind:'model' },
  { key:'tulip', label:'튤립', cat:'garden', kind:'model' },
  { key:'plant_pot', label:'화분', cat:'garden', kind:'model' },
  { key:'bush', label:'덤불', cat:'garden', kind:'model' },
  { key:'leaves', label:'나무 잎', cat:'garden', kind:'cube', all:'leaves' },
  { key:'mushroom', label:'버섯', cat:'garden', kind:'model' },
  { key:'path_cobble', label:'조약돌 길', cat:'garden', kind:'slab' },
  // hidden helpers used by the island terrain
  { key:'oak_log', label:'참나무 원목', cat:'hidden', kind:'cube', top:'oak_log_top', side:'oak_log_side', bottom:'oak_log_top' },
  { key:'leaves2', label:'연두 잎', cat:'hidden', kind:'cube', all:'leaves2' },
  { key:'cobble', label:'조약돌', cat:'hidden', kind:'cube', all:'cobble' }
];
/* mega.js rounded/sloped items become kind:'item' blocks with stable ids.
   기존 163종 ID를 그대로 지키려고: 기존 메가 아이템 → 반 블록 6종 → 🏙️ 도로·도시(신규 164~) 순서로 붙인다. */
const HALF_DEFS = [
  { key:'half_oak', label:'참나무 반블록', cat:'build', kind:'half', all:'oak_plank' },
  { key:'half_birch', label:'자작나무 반블록', cat:'build', kind:'half', all:'birch_plank' },
  { key:'half_brick', label:'벽돌 반블록', cat:'build', kind:'half', all:'brick' },
  { key:'half_plaster', label:'회벽 반블록', cat:'build', kind:'half', all:'plaster' },
  { key:'half_stone', label:'돌 반블록', cat:'build', kind:'half', all:'stone' },
  { key:'half_mint', label:'민트 반블록', cat:'build', kind:'half', all:'roof_mint' }
];
const CITY_DEFS = [];
const HIDDEN_DEFS = [];
const LATE_DEFS = [];      // 나중에 추가된 도시 탭 아이템(직업·반려동물·이웃) — ID는 맨 뒤에 붙여 기존 저장 ID를 1도 바꾸지 않는다
if(MEGA && MEGA.defs){
  MEGA.defs.forEach(md => {
    const d = { key: md.key, label: md.label, cat: md.cat, kind: 'item', light: md.light || undefined };
    if(md.cat === 'city'){ if(md.late) LATE_DEFS.push(d); else CITY_DEFS.push(d); }
    else if(md.cat === 'hidden') HIDDEN_DEFS.push(d);   // 🪄 지붕 메뉴 전용 숨김 아이템: 아이템 목록엔 안 보이고 ID는 맨 뒤에 붙어 기존 저장과 100% 호환
    else BLOCK_DEFS.push(d);
  });
}
HALF_DEFS.forEach(d => BLOCK_DEFS.push(d));
CITY_DEFS.forEach(d => BLOCK_DEFS.push(d));
HIDDEN_DEFS.forEach(d => BLOCK_DEFS.push(d));
LATE_DEFS.forEach(d => BLOCK_DEFS.push(d));
const BLOCKS = {};
const BLOCKS_UI = [];
const BLOCK_ID = {};
const ID2KEY = [null];
const BLOCKS_UI_PRE = [];
BLOCK_DEFS.forEach((def, i) => {
  def.id = i + 1;
  BLOCKS[def.key] = def;
  BLOCK_ID[def.key] = i + 1;
  ID2KEY[i + 1] = def.key;
  if(def.cat !== 'hidden') BLOCKS_UI_PRE.push(def);
});
BLOCKS_UI.push(...BLOCKS_UI_PRE);
/* 물 블록을 건축 탭 맨 앞에 눈에 띄게 (표시 순서만 이동 · 블록 ID는 그대로) */
(function(){
  const wi = BLOCKS_UI.findIndex(d => d.key === 'water');
  if(wi > 0){
    const w = BLOCKS_UI.splice(wi, 1)[0];
    const fb = BLOCKS_UI.findIndex(d => d.cat === 'build');
    BLOCKS_UI.splice(fb < 0 ? 0 : fb, 0, w);
  }
})();

function faceTile(def, di){
  if(def.all) return def.all;
  if(di === 2) return def.top;
  if(di === 3) return def.bottom || def.side;
  return def.side;
}
function isOpaque(name){
  const d = BLOCKS[name];
  return !!d && (d.kind === 'cube' || d.kind === 'lantern');
}

/* ============================================================
   World
============================================================ */
/* 64×64 world: x, z from -32..31, editable height -2..20 (terrain columns reach down to -5) */
const GX0 = -32, GX1 = 31, GZ0 = -32, GZ1 = 31;
const MIN_EDIT_Y = -2, MAX_EDIT_Y = 20;
const KY0 = -8, KY1 = 23;      // encoded y range (5 bits: y + 8)
/* Compact integer key ((x+32)<<11) | ((z+32)<<5) | (y+8) — no string allocation in hot loops */
const K = (x, y, z) => ((x - GX0) << 11) | ((z - GZ0) << 5) | (y - KY0);
const DK = k => [((k >> 11) & 63) + GX0, (k & 31) + KY0, ((k >> 5) & 63) + GZ0];
const keyStr = (x, y, z) => x + ',' + y + ',' + z;

let preset = 'flat';   // fresh start opens the wide 64×64 meadow; 'starter' (cabin) lives in the 🏠+ menu
let baseWorld = new Map();
let world = new Map();
const overrides = new Map();   // numeric key -> numeric id (0 = removed)

let cutaway = false;
let cutY = 4;
let baseRots = new Map();      // preset rotations (cell key -> 0..3)
let rotOverrides = new Map();  // user rotations differing from preset
let placeRot = 0;              // rotation applied to the next placed item
/* ---- 📏 가구·소품·건물·주민 크기 조절 (0.7× / 1× / 2× / 3× / 4× / 6×) ----
   기존 저장에는 scale 이 없으므로 기본값 1 — 새로 크기를 바꾼 칸만 scaleOverrides 에 저장한다.
   예전 저장에 남아 있는 1.5× 는 그대로 1.5× 로 읽어(집이 바뀌지 않게) 한 번 누르면 2× 로 이어진다. */
const SCALES = [0.7, 1, 2, 3, 4, 6];
const LEGACY_SCALES = [1.5];
const SCALE_ORDER = [0.7, 1, 1.5, 2, 3, 4, 6];
const SCALE_WORDS = { 0.7: '작게', 1: '보통', 1.5: '옛 크게', 2: '크게', 3: '왕크게', 4: '초대형', 6: '궁전급' };
let placeScale = 1;            // size applied to the next placed item
const scaleOverrides = new Map();   // cell key -> 0.7 | 2 | 3 | 4 | 6 | (옛 1.5) (1 이면 삭제 = 기본)
function normScale(s){
  s = +s;
  if(!(s > 0)) return 1;
  let best = 1, bd = 1e9;
  for(const v of SCALE_ORDER){ const d = Math.abs(v - s); if(d < bd){ bd = d; best = v; } }
  return best;
}
/* 크기 바꾸기 도구로 톡톡 누를 때 순환: 0.7 → 1 → 2 → 3 → 4 → 6 → 0.7 (옛 1.5 저장값은 한 번 누르면 2) */
function nextScaleOf(cur){
  cur = normScale(cur);
  if(LEGACY_SCALES.indexOf(cur) >= 0) return 2;
  const idx = SCALES.indexOf(cur);
  return SCALES[(idx + 1) % SCALES.length];
}
function fmtScale(s){ return normScale(s) + '×'; }
function getScale(x, y, z){
  const k = K(x, y, z);
  const v = scaleOverrides.get(k);
  return v === undefined ? 1 : v;
}
/* 크기를 바꿀 수 있는 것: 가구·소품·식물·놀이터·도시·특별 오브젝트(둥근/모델 아이템).
   바닥·벽 같은 큐브, 집 구조(지붕·문·창문·계단), 기차·코스터 레일과 도로는 칸 맞춤이라 제외. */
const NO_SCALE_KEYS = {
  rail_straight: 1, rail_curve: 1,
  coaster_rail_straight: 1, coaster_rail_curve: 1, coaster_rail_slope: 1,
  road_straight: 1, road_corner: 1, road_cross: 1, crosswalk: 1, sidewalk: 1, parking_lot: 1, overpass: 1
};
function isScalable(def){
  if(!def) return false;
  if(def.kind === 'model') return true;
  if(def.kind !== 'item') return false;
  if(def.cat === 'build' || def.cat === 'hidden') return false;
  return !NO_SCALE_KEYS[def.key];
}
function setScaleOverride(x, y, z, s){
  const key = K(x, y, z);
  const v = normScale(s);
  if(v === 1) scaleOverrides.delete(key); else scaleOverrides.set(key, v);
  return v;
}
function scaleModelBox(b, s){
  if(!s || s === 1) return b;
  const f = v => 0.5 + (v - 0.5) * s;
  return [f(b[0]), b[1] * s, f(b[2]), f(b[3]), b[4] * s, f(b[5]), b[6]];
}
function getRot(x, y, z){
  const k = K(x, y, z);
  if(rotOverrides.has(k)) return rotOverrides.get(k);
  const b = baseRots.get(k);
  return b === undefined ? 0 : b;
}
function isRotatable(def){
  return !!def && (def.kind === 'item' || def.kind === 'model' || def.kind === 'slab');
}

function getB(x, y, z){
  if(x < GX0 || x > GX1 || z < GZ0 || z > GZ1 || y < KY0 || y > KY1) return undefined;
  return world.get(K(x, y, z));
}
function blockAt(x, y, z){
  if(x < GX0 || x > GX1 || z < GZ0 || z > GZ1 || y < KY0 || y > KY1) return null;
  const n = world.get(K(x, y, z));
  if(!n) return null;
  if(cutaway && y > cutY) return null;
  return n;
}
function inGrid(x, z){ return x >= GX0 && x <= GX1 && z >= GZ0 && z <= GZ1; }

/* ---- Island + starter cottage generators (64×64 world) ---- */
const POND_CELLS = [[-9,6],[-8,6],[-7,6],[-9,7],[-8,7],[-7,7],[-8,8],[-7,8]];
const STREAM_CELLS = [[-8,5],[-8,4],[-7,3],[-7,2],[-7,1],[-6,0],[-7,0],[-7,-1],[-8,-2],[-7,-2],[-7,-3]];
const PATH_CELLS = [[3,7],[3,8],[4,8],[4,9],[4,10],[4,11],
  [4,12],[4,13],[5,14],[5,15],[6,16],[6,17],[7,18],[7,19],[8,20]];
const hillA = (x, z) => x >= -11 && x <= -6 && z >= -11 && z <= -6;
const hillB = (x, z) => x >= -10 && x <= -7 && z >= -10 && z <= -7;

const HX0 = 0, HX1 = 6, HZ0 = -2, HZ1 = 4;

/* starter countryside: gentle rolling hills outside the 32×32 flat home meadow */
const H_GRID_W = 64;
const hi64 = (x, z) => (x - GX0) + (z - GZ0) * H_GRID_W;
function starterBump(x, z){
  return 0.55 * Math.sin(x * 0.23 + 0.6) * Math.cos(z * 0.21 - 0.4)
       + 0.30 * Math.sin(x * 0.11 + z * 0.14 + 1.9)
       + 0.15 * Math.cos((x - z) * 0.27 + 0.8);
}

function buildBase(presetName){
  baseWorld = new Map();
  baseRots = new Map();
  const S = (x, y, z, n) => {
    const k = K(x, y, z);
    if(n) baseWorld.set(k, n); else baseWorld.delete(k);
  };
  const R = (x, y, z, r) => { if(r) baseRots.set(K(x, y, z), r & 3); };
  if(presetName === 'village'){ buildVillageBase(S, R); return; }
  if(presetName === 'flat'){
    // clean, massive 64×64 flat grass meadow (4,096 grass tiles)
    for(let x = GX0; x <= GX1; x++){
      for(let z = GZ0; z <= GZ1; z++){
        S(x, 0, z, 'grass');
        S(x, -1, z, 'dirt');
        S(x, -2, z, 'dirt');
        S(x, -3, z, 'stone');
        S(x, -4, z, 'stone');
        if(hash2(x * 2.1 + 0.3, z * 1.7 - 0.9) < 0.55) S(x, -5, z, 'stone');
      }
    }
    return;
  }

  /* ---------- starter: cozy cabin in the middle of a 64×64 countryside ---------- */
  // 1) water layout (winding stream + ponds + waterfall)
  const waterSet = new Set();
  const addWater = (x, z) => { if(inGrid(x, z)) waterSet.add(x + ',' + z); };
  const isWaterAt = (x, z) => waterSet.has(x + ',' + z);
  for(const [x, z] of [...STREAM_CELLS, ...POND_CELLS]) addWater(x, z);
  // 4-connected meandering stream walker
  const addStream = (startX, startZ, stepZ, count, amp, freq) => {
    let px = startX;
    for(let i = 1; i <= count; i++){
      const z = startZ + stepZ * i;
      if(z < GZ0 || z > GZ1) break;
      const x = startX + Math.round(amp * Math.sin(i * freq));
      addWater(x, z);
      if(x !== px) addWater(px, z);   // bridge so the stream stays 4-connected
      px = x;
    }
    return px;
  };
  // south stream: pond → winds through the front meadow → spills off the front rim as a waterfall
  const southEndX = addStream(-8, 8, 1, 23, 2.4, 0.30);
  // north stream: behind the cabin → winds up through the back hills → back rim
  addStream(-7, -3, -1, 29, 2.5, 0.32);
  // big pond in the south-west meadow, with a tiny 2×2 grass island
  for(let x = -27; x <= -16; x++){
    for(let z = 3; z <= 16; z++){
      const d = Math.hypot(x + 21.5, z - 9.5) + (hash2(x * 1.7 + 2.2, z * 1.3 + 5.5) - 0.5) * 0.9;
      if(d <= 4.4) addWater(x, z);
    }
  }
  for(const [x, z] of [[-22, 9], [-21, 9], [-22, 10], [-21, 10]]) waterSet.delete(x + ',' + z);

  // 2) terrain height table
  const H = new Int8Array(H_GRID_W * H_GRID_W);
  for(let x = GX0; x <= GX1; x++){
    for(let z = GZ0; z <= GZ1; z++){
      // 32×32 flat home meadow centered on the cabin (x -16..15, z -15..16)
      const m = Math.max(Math.abs(x + 0.5), Math.abs(z - 0.5));
      let h = hillB(x, z) ? 2 : hillA(x, z) ? 1 : 0;   // cozy mound behind the cabin (as before)
      if(m > 15.5){
        const w = clamp((m - 15.5) / 8, 0, 1);
        const ho = Math.floor(w * (1.35 + 1.35 * starterBump(x, z)) + 0.0001);
        h = Math.max(h, clamp(ho, 0, 2));
      }
      H[hi64(x, z)] = h;
    }
  }
  // carve water channels; land right next to water never rises above +1
  for(const s of waterSet){
    const c = s.indexOf(',');
    const x = +s.slice(0, c), z = +s.slice(c + 1);
    H[hi64(x, z)] = -1;
  }
  for(const s of waterSet){
    const c = s.indexOf(',');
    const x = +s.slice(0, c), z = +s.slice(c + 1);
    for(const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
      const nx = x + dx, nz = z + dz;
      if(!inGrid(nx, nz) || isWaterAt(nx, nz)) continue;
      if(H[hi64(nx, nz)] > 1) H[hi64(nx, nz)] = 1;
    }
  }

  // 3) terrain columns (grass/dirt/stone body, irregular underside)
  for(let x = GX0; x <= GX1; x++){
    for(let z = GZ0; z <= GZ1; z++){
      const h = H[hi64(x, z)];
      const nearRim = x === GX0 || x === GX1 || z === GZ0 || z === GZ1;
      if(h < 0){
        S(x, 0, z, 'water');
      } else {
        for(let y = 0; y <= h; y++) S(x, y, z, y === h ? 'grass' : 'dirt');
      }
      let dep = 3 + (hash2(x * 2.1 + 0.3, z * 1.7 - 0.9) < 0.55 ? 1 : 0) + (hash2(x * 1.3 + 4.1, z * 2.3 + 1.9) < 0.35 ? 1 : 0);
      if(nearRim) dep = 2 + (hash2(x * 3.1, z * 2.7) < 0.45 ? 1 : 0);
      for(let k = 1; k <= dep; k++){
        if(k === dep && hash2(x * 5.1 + k, z * 4.3 + k * 2.1) < 0.22) continue;
        S(x, -k, z, k <= 2 ? 'dirt' : 'stone');
      }
    }
  }
  // waterfall spilling down the front rim cliff where the south stream leaves the island
  for(let y = 0; y >= -5; y--) S(southEndX, y, GZ1, 'water');
  // cobble path from the garden gate out into the front meadow
  for(const [x, z] of PATH_CELLS){
    const h = H[hi64(x, z)];
    if(h >= 0) S(x, h, z, 'cobble');
  }

  // ---- house ----
  const isEdge = (x, z) => x === HX0 || x === HX1 || z === HZ0 || z === HZ1;
  for(let x = HX0 + 1; x < HX1; x++) for(let z = HZ0 + 1; z < HZ1; z++) S(x, 1, z, 'oak_plank');
  for(let x = HX0; x <= HX1; x++){
    for(let z = HZ0; z <= HZ1; z++){
      if(!isEdge(x, z)) continue;
      S(x, 1, z, 'brick');
      for(let y = 2; y <= 4; y++) S(x, y, z, 'plaster');
      S(x, 5, z, 'oak_plank');
    }
  }
  for(const [x, z] of [[HX0, HZ0], [HX1, HZ0], [HX0, HZ1], [HX1, HZ1]]){
    for(let y = 2; y <= 5; y++) S(x, y, z, 'oak_log');
  }
  const windows = [];
  for(const x of [1, 2, 4, 5]) windows.push([x, HZ1]);
  for(const x of [1, 2, 4, 5]) windows.push([x, HZ0]);
  for(const z of [-1, 0, 2, 3]){ windows.push([HX0, z]); windows.push([HX1, z]); }
  for(const [x, z] of windows) for(const y of [2, 3]) S(x, y, z, 'glass');
  S(3, 2, HZ1, 'door'); S(3, 3, HZ1, 'door');
  S(3, 5, 1, 'lantern'); // interior hanging lantern

  // porch deck + posts + pergola
  for(let x = -1; x <= 7; x++){ S(x, 1, 5, 'oak_plank'); S(x, 1, 6, 'oak_plank'); }
  for(const x of [-1, 7]) for(let y = 2; y <= 4; y++) S(x, y, 6, 'oak_log');
  for(let x = -1; x <= 7; x++) S(x, 5, 6, 'oak_plank');
  S(-1, 5, 5, 'oak_plank'); S(7, 5, 5, 'oak_plank');
  S(-1, 4, 5, 'lantern'); S(7, 4, 5, 'lantern');
  S(7, 4, 2, 'lantern');

  // stepped gable roof, y = 6..10
  for(let L = 0; L <= 4; L++){
    const y = 6 + L;
    const zA = 1 - (4 - L), zB = 1 + (4 - L);
    for(let x = -1; x <= 7; x++){
      for(let z = zA; z <= zB; z++){
        S(x, y, z, L === 4 ? 'roof_slate' : 'roof_terracotta');
      }
    }
  }
  // chimney
  for(let y = 6; y <= 11; y++) S(5, y, 0, 'brick');
  S(5, 12, 0, 'cobble');

  // ---- cozy furniture inside (y = 2, on the plank floor) ----
  const FURN = [
    [1, -1, 'bed_pink'], [2, -1, 'bed_blue'], [3, -1, 'sofa'], [5, -1, 'bookshelf'],
    [5, 0, 'tv'], [2, 1, 'table'], [2, 2, 'chair'], [3, 1, 'carpet'], [4, 1, 'chair'],
    [4, 2, 'desk'], [5, 2, 'sink'], [5, 3, 'bathtub'], [1, 3, 'plant_pot'],
    [0, 5, 'plant_pot'], [6, 5, 'plant_pot']
  ];
  for(const [x, z, name] of FURN) S(x, 2, z, name);

  // ---- trees ----
  const addTree = (cx, logStartY, cz, trunkH) => {
    for(let i = 0; i < trunkH; i++) S(cx, logStartY + i, cz, 'oak_log');
    const ty = logStartY + trunkH - 1;
    for(let dy = -2; dy <= 3; dy++){
      const y = ty + dy;
      for(let dx = -2; dx <= 2; dx++){
        for(let dz = -2; dz <= 2; dz++){
          const adx = Math.abs(dx), adz = Math.abs(dz);
          let inLeaf = false;
          if(dy <= 0) inLeaf = (adx <= 2 && adz <= 2 && !(adx === 2 && adz === 2));
          else if(dy === 1) inLeaf = (adx + adz <= 2);
          else if(dy === 2) inLeaf = (adx <= 1 && adz <= 1 && !(adx === 1 && adz === 1));
          else inLeaf = (dx === 0 && dz === 0);
          if(!inLeaf) continue;
          const X = cx + dx, Y = y, Z = cz + dz;
          if(!inGrid(X, Z)) continue;
          if(getBaseOr(S, X, Y, Z)) continue;
          const alt = hash3(X * 1.7 + 0.1, Y * 2.3 + 0.7, Z * 1.3 + 0.4) < 0.28;
          S(X, Y, Z, alt ? 'leaves2' : 'leaves');
        }
      }
    }
  };
  const getBaseOr = (Sf, x, y, z) => baseWorld.get(K(x, y, z));
  addTree(-8, 3, -8, 4);   // big oak on the hill
  addTree(9, 1, -9, 4);    // back-right oak
  addTree(-10, 1, 2, 3);   // small oak by the stream
  addTree(-11, 1, 10, 3);  // front-left corner oak

  // extra oak groves along the outer edges (kept outside the flat home meadow)
  const GROVES = [
    [-27, -25, 5], [-23, -28, 4], [-29, -18, 4], [-20, -24, 3],
    [-13, -28, 4], [0, -27, 4], [5, -24, 3],
    [10, -28, 5], [16, -23, 4], [24, -26, 5], [29, -20, 4],
    [22, -12, 4], [28, -6, 5], [24, 0, 4], [29, 6, 4],
    [25, 14, 5], [29, 22, 4], [21, 26, 4],
    [16, 28, 5], [10, 24, 4], [4, 28, 4],
    [-2, 26, 4], [-15, 27, 4], [-22, 26, 5], [-28, 20, 4],
    [-29, 2, 4], [-27, -4, 5], [-25, -12, 4], [-21, -3, 4],
    [18, 17, 4], [-18, -17, 4], [19, -18, 4]
  ];
  for(const [gx, gz, gh] of GROVES){
    if(!inGrid(gx, gz)) continue;
    const h = H[hi64(gx, gz)];
    if(h < 0) continue;            // never in water
    addTree(gx, h + 1, gz, gh);
  }

  // ---- bushes ----
  for(const [x, y, z, b] of [
    [-4, 1, 6, 'leaves'], [-3, 1, 6, 'leaves2'], [-4, 1, 7, 'leaves2'], [-3, 1, 7, 'leaves'],
    [-4, 2, 6, 'leaves2'], [-3, 2, 7, 'leaves'],
    [7, 1, -4, 'leaves'], [8, 1, -4, 'leaves2'], [7, 2, -4, 'leaves']
  ]){
    if(!baseWorld.get(K(x, y, z))) S(x, y, z, b);
  }

  // ---- garden fence ----
  for(let x = -2; x <= 8; x++){ if(x !== 3) S(x, 1, 8, 'fence'); }
  for(let z = 5; z <= 7; z++){ S(-2, 1, z, 'fence'); S(8, 1, z, 'fence'); }

  // ---- spare building materials by the east wall ----
  S(7, 1, 0, 'oak_plank'); S(7, 2, 0, 'oak_plank'); S(7, 1, 1, 'roof_terracotta'); S(7, 1, -1, 'brick');
}

/* ============================================================
   Geometry builders
============================================================ */
const DIRS = [
  { n: [1, 0, 0],  v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0],  v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1],  v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }
];
const AO_LEVELS = [0.56, 0.73, 0.87, 1.0];

const mkGeo = () => ({ pos: [], nor: [], uv: [], col: [], idx: [] });

function aoFor(x, y, z, D, corner){
  const bx = x + D.n[0], by = y + D.n[1], bz = z + D.n[2];
  const axes = [0, 1, 2].filter(a => D.n[a] === 0);
  const a1 = axes[0], a2 = axes[1];
  const d1 = corner[a1] === 1 ? 1 : -1;
  const d2 = corner[a2] === 1 ? 1 : -1;
  const s1 = isOpaque(blockAt(bx + (a1 === 0 ? d1 : 0), by + (a1 === 1 ? d1 : 0), bz + (a1 === 2 ? d1 : 0))) ? 1 : 0;
  const s2 = isOpaque(blockAt(bx + (a2 === 0 ? d2 : 0), by + (a2 === 1 ? d2 : 0), bz + (a2 === 2 ? d2 : 0))) ? 1 : 0;
  const c = isOpaque(blockAt(bx + (a1 === 0 ? d1 : 0) + (a2 === 0 ? d2 : 0),
                             by + (a1 === 1 ? d1 : 0) + (a2 === 1 ? d2 : 0),
                             bz + (a1 === 2 ? d1 : 0) + (a2 === 2 ? d2 : 0))) ? 1 : 0;
  if(s1 && s2) return 0;
  return 3 - (s1 + s2 + c);
}

function addFace(g, x, y, z, di, tileName, aoList, hScale){
  const D = DIRS[di];
  const t = tileUV(tileName);
  const base = g.pos.length / 3;
  const uvs = [[t.u0, t.vb], [t.u1, t.vb], [t.u1, t.vt], [t.u0, t.vt]];
  for(let k = 0; k < 4; k++){
    const v = D.v[k];
    g.pos.push(x + v[0], y + (v[1] === 1 ? hScale : v[1]), z + v[2]);
    g.nor.push(D.n[0], D.n[1], D.n[2]);
    g.uv.push(uvs[k][0], uvs[k][1]);
    const b = AO_LEVELS[aoList ? aoList[k] : 3];
    g.col.push(b, b, b);
  }
  if(aoList && aoList[0] + aoList[2] > aoList[1] + aoList[3]){
    g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    g.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
}

function addAtlasBox(g, x0, y0, z0, x1, y1, z1, tileName){
  for(let di = 0; di < 6; di++){
    const D = DIRS[di];
    const t = tileUV(tileName);
    const base = g.pos.length / 3;
    const uvs = [[t.u0, t.vb], [t.u1, t.vb], [t.u1, t.vt], [t.u0, t.vt]];
    for(let k = 0; k < 4; k++){
      const v = D.v[k];
      g.pos.push(v[0] ? x1 : x0, v[1] ? y1 : y0, v[2] ? z1 : z0);
      g.nor.push(D.n[0], D.n[1], D.n[2]);
      g.uv.push(uvs[k][0], uvs[k][1]);
      g.col.push(1, 1, 1);
    }
    g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

const _c = new T.Color();
const _cCache = new Map();
function addColorBox(g, x0, y0, z0, x1, y1, z1, hex){
  let c = _cCache.get(hex);
  if(!c){ _c.set(hex); c = { r: _c.r, g: _c.g, b: _c.b }; _cCache.set(hex, c); }
  for(let di = 0; di < 6; di++){
    const D = DIRS[di];
    const base = g.pos.length / 3;
    for(let k = 0; k < 4; k++){
      const v = D.v[k];
      g.pos.push(v[0] ? x1 : x0, v[1] ? y1 : y0, v[2] ? z1 : z0);
      g.nor.push(D.n[0], D.n[1], D.n[2]);
      g.col.push(c.r, c.g, c.b);
    }
    g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

function emitFence(g, x, y, z){
  const cx = x + 0.5, cz = z + 0.5;
  addAtlasBox(g, cx - 0.10, y, cz - 0.10, cx + 0.10, y + 0.84, cz + 0.10, 'oak_plank');
  addAtlasBox(g, cx - 0.145, y + 0.84, cz - 0.145, cx + 0.145, y + 0.97, cz + 0.145, 'oak_plank');
  const xp = blockAt(x + 1, y, z) === 'fence', xm = blockAt(x - 1, y, z) === 'fence';
  const zp = blockAt(x, y, z + 1) === 'fence', zm = blockAt(x, y, z - 1) === 'fence';
  const any = xp || xm || zp || zm;
  for(const [a, b] of [[0.24, 0.35], [0.56, 0.67]]){
    if(xp || !any) addAtlasBox(g, cx, y + a, cz - 0.04, cx + 1, y + b, cz + 0.04, 'oak_plank');
    if(xm || !any) addAtlasBox(g, cx - 1, y + a, cz - 0.04, cx, y + b, cz + 0.04, 'oak_plank');
    if(zp || !any) addAtlasBox(g, cx - 0.04, y + a, cz, cx + 0.04, y + b, cz + 1, 'oak_plank');
    if(zm || !any) addAtlasBox(g, cx - 0.04, y + a, cz - 1, cx + 0.04, y + b, cz, 'oak_plank');
  }
}

/* ---- 샘플 마을: 경사 지붕 코티지 + 가구 + 놀이터 + 반려동물 + 타원 기차 레일 ---- */
function buildVillageBase(S, R){
  for(let x = GX0; x <= GX1; x++){
    for(let z = GZ0; z <= GZ1; z++){
      S(x, 0, z, 'grass'); S(x, -1, z, 'dirt'); S(x, -2, z, 'dirt'); S(x, -3, z, 'stone'); S(x, -4, z, 'stone');
      if(hash2(x * 2.1 + 0.3, z * 1.7 - 0.9) < 0.55) S(x, -5, z, 'stone');
    }
  }
  const put = (x, y, z, n, r) => { S(x, y, z, n); if(r) R(x, y, z, r); };

  /* ---------- 경사 지붕 코티지 (x -9..-2, z -9..-2, 벽 4층 · 지붕 5~9층) ---------- */
  const WALL_H = 4;                       // walls y = 1..4  (cutaway 기본 4층에서 지붕만 사라짐)
  const ROOF_Y0 = WALL_H + 1;             // roof rows start at y = 5
  const WX0 = -9, WX1 = -2, WZ0 = -9, WZ1 = -2;
  // 벽 패널은 로컬 +Z(장식면)가 집 바깥을 향하도록 회전: 앞 0 · 왼쪽 1 · 뒤 2 · 오른쪽 3
  for(let x = WX0; x <= WX1; x++){
    for(let z = WZ0; z <= WZ1; z++){
      if(!(x === WX0 || x === WX1 || z === WZ0 || z === WZ1)) continue;
      const wrot = (z === WZ1) ? 0 : (z === WZ0) ? 2 : (x === WX0) ? 1 : 3;
      for(let y = 1; y <= WALL_H; y++) put(x, y, z, 'pastel_wall', wrot);
    }
  }
  // front (south, z = WZ1)
  put(-6, 1, WZ1, 'arch_door', 0);
  put(-6, 3, WZ1, 'attic_window', 0);
  put(-8, 2, WZ1, 'arch_window', 0);
  put(-4, 2, WZ1, 'arch_window', 0);
  put(-8, 1, WZ1, 'window_planter', 0);
  put(-4, 1, WZ1, 'window_planter', 0);
  // sides
  put(WX0, 2, -6, 'arch_window', 1);
  put(WX1, 2, -6, 'arch_window', 3);
  put(WX0, 2, -4, 'window_lattice', 1);
  put(WX1, 2, -4, 'sliding_door', 3);
  put(WX0, 3, -4, 'arch_window', 1);
  put(WX1, 3, -4, 'arch_window', 3);
  // back
  put(-6, 2, WZ0, 'attic_window', 2);
  // roof slopes (ridge along x at z=-5 boundary, top y=10)
  for(let i = 0; i < 5; i++){
    const y = ROOF_Y0 + i, zS = -1 - i, zN = -10 + i;
    for(let x = -10; x <= -1; x++){
      put(x, y, zS, 'roof_slope', 0);
      put(x, y, zN, 'roof_slope', 2);
    }
  }
  // rounded eave trim along the front low edge
  for(let x = -10; x <= -1; x++) put(x, ROOF_Y0, 0, 'round_eave', 0);
  // gable ends + attic round windows (좌·우 옆면을 따라 z 방향으로 서고, 지붕 경사면에 맞춰 층마다 폭을 줄이며 박공을 빈틈없이 채운다)
  for(const [gx, grot] of [[WX0, 1], [WX1, 3]]){
    for(let i = 0; i <= 3; i++){
      for(let z = WZ0 + i; z <= WZ1 - i; z++) put(gx, ROOF_Y0 + i, z, 'pastel_wall', grot);
    }
  }
  put(WX0, ROOF_Y0 + 2, -6, 'attic_window', 1);
  put(WX1, ROOF_Y0 + 2, -6, 'attic_window', 3);
  // chimney
  put(-4, ROOF_Y0 + 4, -7, 'brick_chimney', 0);
  put(-4, ROOF_Y0 + 5, -7, 'brick_chimney', 0);

  /* ---------- porch & path ---------- */
  put(-6, 1, -1, 'wood_stairs', 0);
  for(let z = 0; z <= 3; z++) put(-6, 1, z, 'path_cobble', 0);

  /* ---------- 실내 가구 (y = 1) ---------- */
  const IN = [
    [-8,-8,'bunk_bed',0], [-7,-8,'pastel_bookshelf',0], [-6,-8,'piano',0], [-5,-8,'fish_tank',0], [-4,-8,'wardrobe',0], [-3,-8,'cat_tower',0],
    [-8,-7,'cloud_bed',3], [-7,-7,'round_rug',0], [-6,-7,'round_table',0], [-5,-7,'chair',0], [-4,-7,'plant_shelf',0], [-3,-7,'fridge',1],
    [-8,-6,'floor_lamp',0], [-7,-6,'round_sofa',0], [-6,-6,'l_sofa',0], [-5,-6,'beanbag',0], [-4,-6,'tv_stand',0], [-3,-6,'fireplace',1],
    [-8,-5,'plant_pot',0], [-7,-5,'cushion',0], [-6,-5,'round_rug',0], [-5,-5,'desk',0], [-4,-5,'bookshelf',0], [-3,-5,'towel_shelf',1],
    [-5,-4,'oven',0], [-4,-4,'gas_range',0], [-3,-4,'sink',1], [-3,-3,'washer',1]
  ];
  for(const f of IN) put(f[0], 1, f[1], f[2], f[3]);

  /* ---------- 정원 ---------- */
  put(8, 1, -8, 'sakura', 0);
  put(-12, 1, -7, 'pine_tree', 0);
  put(-12, 1, -2, 'flower_bed', 0);
  put(-12, 1, 0, 'flower_bed', 0);
  put(-12, 1, 2, 'flower_fence', 0);
  put(-11, 1, 2, 'flower_fence', 0);
  put(-10, 1, 2, 'flower_fence', 0);
  put(-11, 1, 4, 'bench', 0);
  put(-10, 1, 5, 'pond', 0);
  put(-12, 1, 7, 'lighthouse', 0);
  put(-3, 1, 1, 'lamp_post', 0);
  put(7, 1, 1, 'lamp_post', 0);
  put(0, 1, 1, 'fountain', 0);
  put(4, 1, 1, 'postbox', 0);
  put(2, 1, -1, 'rainbow_arch', 0);
  put(-2, 1, 0, 'dog_fig', 0);
  put(2, 1, 0, 'cat_fig', 2);
  put(4, 1, 3, 'rabbit_fig', 3);
  put(-1, 1, 3, 'bench', 0);

  /* ---------- 놀이터 ---------- */
  put(8, 1, 2, 'slide', 0);
  put(11, 1, 2, 'swing', 0);
  put(9, 1, 5, 'trampoline', 0);
  put(8, 1, 8, 'seesaw', 0);
  put(12, 1, -2, 'pool_ring', 0);
  put(11, 1, -5, 'tent', 0);
  put(12, 1, -7, 'balloons', 0);
  put(12, 1, 5, 'ferris_wheel', 0);
  put(10, 1, 8, 'carousel', 0);
  put(7, 1, -1, 'campfire', 0);
  put(9, 1, -3, 'bicycle', 0);

  /* ---------- 기차역 & 레일 ---------- */
  put(0, 1, 5, 'station', 2);
  put(4, 1, 5, 'signal_post', 0);
  put(-5, 1, 6, 'crossing_sign', 0);
  // oval loop: x -6..5, z 4..9
  for(let x = -5; x <= 4; x++){ put(x, 1, 4, 'rail_straight', 0); put(x, 1, 9, 'rail_straight', 0); }
  for(let z = 5; z <= 8; z++){ put(-6, 1, z, 'rail_straight', 1); put(5, 1, z, 'rail_straight', 1); }
  put(-6, 1, 4, 'rail_curve', 0);
  put(5, 1, 4, 'rail_curve', 1);
  put(5, 1, 9, 'rail_curve', 2);
  put(-6, 1, 9, 'rail_curve', 3);
}

const _mB = { x: 0, y: 0, z: 0 };
function appendMerged(dst, src, ox, oy, oz){
  const base = dst.pos.length / 3;
  const p = src.pos, n = src.nor, c = src.col;
  for(let i = 0, L = p.length; i < L; i += 3){
    dst.pos.push(p[i] + ox, p[i + 1] + oy, p[i + 2] + oz);
    dst.nor.push(n[i], n[i + 1], n[i + 2]);
    dst.col.push(c[i], c[i + 1], c[i + 2]);
  }
  const idx = src.idx;
  for(let i = 0, L = idx.length; i < L; i++) dst.idx.push(idx[i] + base);
}
function rotBox(b, rot){
  if(!rot) return b;
  const x0 = b[0], y0 = b[1], z0 = b[2], x1 = b[3], y1 = b[4], z1 = b[5];
  const cx = (x0 + x1) / 2 - 0.5, cz = (z0 + z1) / 2 - 0.5;
  const hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  let nx, nz, nhx, nhz;
  if(rot === 1){ nx = -cz; nz = cx; nhx = hz; nhz = hx; }
  else if(rot === 2){ nx = -cx; nz = -cz; nhx = hx; nhz = hz; }
  else { nx = cz; nz = -cx; nhx = hz; nhz = hx; }
  return [nx + 0.5 - nhx, y0, nz + 0.5 - nhz, nx + 0.5 + nhx, y1, nz + 0.5 + nhz, b[6]];
}

function emitBlock(G, x, y, z, name, rot, scale){
  const def = BLOCKS[name];
  if(!def) return;
  rot = (rot | 0) & 3;
  scale = scale || 1;
  const kind = def.kind;
  if(kind === 'item'){
    if(!MEGA) return;
    const m = MEGA.get(name, rot, scale);
    if(!m) return;
    if(m.opaque.idx.length) appendMerged(G.color, m.opaque, x + 0.5, y, z + 0.5);
    if(m.glow.idx.length) appendMerged(G.glow, m.glow, x + 0.5, y, z + 0.5);
    if(m.trans.idx.length) appendMerged(G.tglass, m.trans, x + 0.5, y, z + 0.5);
    return;
  }
  if(kind === 'cube' || kind === 'lantern'){
    const target = kind === 'lantern' ? G.lantern : G.solid;
    for(let di = 0; di < 6; di++){
      const D = DIRS[di];
      const nb = blockAt(x + D.n[0], y + D.n[1], z + D.n[2]);
      // 여닫는 문·창문은 따로 그리므로, 그 옆면은 숨기지 않는다 (문틈 안쪽 벽면 보이게)
      if(nb && isOpaque(nb) && !isOpenableName(nb)) continue;
      const ao = D.v.map(c => aoFor(x, y, z, D, c));
      addFace(target, x, y, z, di, faceTile(def, di), ao, 1);
    }
  } else if(kind === 'glass'){
    for(let di = 0; di < 6; di++){
      const D = DIRS[di];
      const nb = blockAt(x + D.n[0], y + D.n[1], z + D.n[2]);
      if(nb && (isOpaque(nb) || nb === 'glass')) continue;
      addFace(G.glass, x, y, z, di, 'glass', null, 1);
    }
  } else if(kind === 'water'){
    const waterBelow = blockAt(x, y - 1, z) === 'water';
    const hs = waterBelow ? 1 : 0.86;
    for(let di = 0; di < 6; di++){
      const D = DIRS[di];
      const nb = blockAt(x + D.n[0], y + D.n[1], z + D.n[2]);
      if(nb && (isOpaque(nb) || nb === 'water')) continue;
      addFace(G.water, x, y, z, di, 'water', null, hs);
    }
  } else if(kind === 'fence'){
    emitFence(G.solid, x, y, z);
  } else if(kind === 'half'){
    addAtlasBox(G.solid, x, y, z, x + 1, y + 0.5, z + 1, def.all);
  } else if(kind === 'slab'){
    addAtlasBox(G.solid, x, y, z, x + 1, y + 0.16, z + 1, 'cobble');
  } else if(kind === 'model'){
    const boxes = MODEL_BOXES[name];
    if(!boxes) return;
    for(const b of boxes){
      const rb = rotBox(b, rot);
      const sb = scaleModelBox(rb, scale);
      addColorBox(G.color, x + sb[0], y + sb[1], z + sb[2], x + sb[3], y + sb[4], z + sb[5], sb[6]);
    }
  }
}

function topSolidAt(x, z){
  for(let y = MAX_EDIT_Y + 2; y >= -6; y--){
    const n = blockAt(x, y, z);
    if(n && BLOCKS[n].kind === 'cube') return { y, name: n };
  }
  return null;
}

function emitDecor(G, def){
  const g = G.color;
  for(let x = def.x0; x <= def.x1; x++){
    for(let z = def.z0; z <= def.z1; z++){
      // lily pads on water
      if(blockAt(x, 0, z) === 'water' && !blockAt(x, 1, z) && !(cutaway && 1 > cutY)){
        if(hash2(x * 2.3 + 7.1, z * 1.9 + 3.3) < 0.30){
          const cx = x + 0.5, cz = z + 0.5;
          addColorBox(g, cx - 0.32, 0.865, cz - 0.32, cx + 0.32, 0.905, cz + 0.32, '#4a9a3d');
          addColorBox(g, cx - 0.10, 0.905, cz - 0.10, cx + 0.10, 0.985, cz + 0.10, '#f792b4');
          addColorBox(g, cx - 0.04, 0.985, cz - 0.04, cx + 0.04, 1.02, cz + 0.04, '#ffe27a');
        }
      }
      const ts = topSolidAt(x, z);
      if(!ts || ts.name !== 'grass') continue;
      const above = ts.y + 1;
      if(blockAt(x, above, z)) continue;
      if(cutaway && above > cutY) continue;
      const h = hash2(x * 3.37 + 11.3, z * 2.71 + 4.9);
      const cx = x + 0.5, cz = z + 0.5, by = above;
      if(h > 0.94){
        const red = hash2(x * 1.9 + 0.7, z * 4.1 + 1.3) < 0.55;
        const head = red ? '#ef5340' : '#ffd23f';
        const center = red ? '#ffd95e' : '#f59f2d';
        addColorBox(g, cx - 0.055, by, cz - 0.055, cx + 0.055, by + 0.30, cz + 0.055, '#3f8f3a');
        addColorBox(g, cx - 0.16, by + 0.10, cz - 0.05, cx - 0.055, by + 0.17, cz + 0.05, '#4aa043');
        addColorBox(g, cx + 0.055, by + 0.16, cz - 0.05, cx + 0.16, by + 0.23, cz + 0.05, '#4aa043');
        addColorBox(g, cx - 0.16, by + 0.30, cz - 0.16, cx + 0.16, by + 0.46, cz + 0.16, head);
        addColorBox(g, cx - 0.09, by + 0.46, cz - 0.09, cx + 0.09, by + 0.50, cz + 0.09, center);
        addColorBox(g, cx - 0.09, by + 0.36, cz - 0.185, cx + 0.09, by + 0.46, cz - 0.16, head);
        addColorBox(g, cx - 0.09, by + 0.36, cz + 0.16, cx + 0.09, by + 0.46, cz + 0.185, head);
        addColorBox(g, cx - 0.185, by + 0.36, cz - 0.09, cx - 0.16, by + 0.46, cz + 0.09, head);
        addColorBox(g, cx + 0.16, by + 0.36, cz - 0.09, cx + 0.185, by + 0.46, cz + 0.09, head);
      } else if(h > 0.90){
        addColorBox(g, cx - 0.12, by, cz - 0.04, cx - 0.05, by + 0.20, cz + 0.03, '#5bb04a');
        addColorBox(g, cx - 0.01, by, cz - 0.01, cx + 0.06, by + 0.28, cz + 0.06, '#69c058');
        addColorBox(g, cx + 0.06, by, cz - 0.06, cx + 0.13, by + 0.17, cz + 0.01, '#4f9f3f');
      }
    }
  }
}

function toBufferGeometry(g, withUV){
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(g.nor, 3));
  if(withUV) geo.setAttribute('uv', new T.Float32BufferAttribute(g.uv, 2));
  if(g.col.length) geo.setAttribute('color', new T.Float32BufferAttribute(g.col, 3));
  geo.setIndex(g.idx);
  geo.computeBoundingSphere();
  return geo;
}

/* ============================================================
   Scene / renderer / materials
============================================================ */
/* WebGL 을 만들지 못하는 기기(예: 일부 Android WebView)에서도 앱 전체가 먹통이 되지 않도록,
   여러 단계의 설정으로 WebGL 생성을 시도하고, 모두 실패하면 화면에 이유를 보여 준 뒤 UI만 살려 둔다. */
const sceneCanvasEl = document.getElementById('scene');
let canvas = sceneCanvasEl;
let renderer = null;
const gfxDiag = { ok: false, tier: -1, context: '', opaque: false, attempts: [] };
window.__VOXEL_DIAG = gfxDiag;

function tryCreateRendererWith(attrs){
  let cv;
  try {
    cv = document.createElement('canvas');
    cv.id = 'scene';
  } catch(err){ return { err: err, name: '', ctx: null }; }
  const names = ['webgl2', 'webgl', 'experimental-webgl'];
  let ctx = null, usedName = '';
  for(let i = 0; i < names.length; i++){
    try { ctx = cv.getContext(names[i], attrs); } catch(err){ ctx = null; }
    if(ctx){ usedName = names[i]; break; }
  }
  if(!ctx){
    let why = '컨텍스트 거부';
    try { if(typeof WebGLRenderingContext === 'undefined') why = 'WebGL 미지원 브라우저'; } catch(err){}
    return { err: why, name: '', ctx: null };
  }
  try {
    const r = new T.WebGLRenderer(Object.assign({ canvas: cv, context: ctx }, attrs));
    return { renderer: r, canvas: cv, ctx: ctx, name: usedName, err: null };
  } catch(err){
    return { err: (err && err.message) ? err.message : String(err), name: usedName, ctx: ctx };
  }
}

function createRendererSafe(){
  const tiers = [
    { antialias: true,  alpha: true,  powerPreference: 'high-performance' },
    { antialias: true,  alpha: true },
    { antialias: false, alpha: true },
    { antialias: false, alpha: true,  depth: true, stencil: true, powerPreference: 'low-power' },
    { antialias: false, alpha: false },
    { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'low-power' }
  ];
  for(let i = 0; i < tiers.length; i++){
    const attrs = tiers[i];
    const res = tryCreateRendererWith(attrs);
    gfxDiag.attempts.push({ tier: i, name: res.name || '', ok: !!res.renderer, err: res.err || '' });
    if(res.renderer){
      gfxDiag.ok = true;
      gfxDiag.tier = i;
      gfxDiag.context = res.name;
      gfxDiag.opaque = attrs.alpha === false;
      try {
        if(sceneCanvasEl && sceneCanvasEl.parentNode) sceneCanvasEl.parentNode.replaceChild(res.canvas, sceneCanvasEl);
        else document.body.appendChild(res.canvas);
      } catch(err){
        try { document.body.appendChild(res.canvas); } catch(err2){}
      }
      canvas = res.canvas;
      return res.renderer;
    }
  }
  return null;
}

renderer = createRendererSafe();
const hasGL = !!renderer;
if(renderer){
  try { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, (gfxDiag.tier >= 2 || gfxDiag.context !== 'webgl2') ? 1.5 : 2)); } catch(err){}
  try { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; } catch(err){}
  try { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; } catch(err){}
  try { renderer.outputColorSpace = T.SRGBColorSpace; } catch(err){}
}

const scene = new T.Scene();

const matSolid = new T.MeshLambertMaterial({ map: atlasTex, vertexColors: true });
const matGlass = new T.MeshLambertMaterial({ map: atlasTex, transparent: true, depthWrite: false });
const matWater = new T.MeshLambertMaterial({ map: atlasTex, transparent: true, depthWrite: false, emissive: 0x0e4a66, emissiveIntensity: 0.42 });
const matLantern = new T.MeshBasicMaterial({ map: atlasTex, toneMapped: false });
const matColor = new T.MeshLambertMaterial({ vertexColors: true });
const matGlowItem = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const matItemGlass = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false });

/* ---- chunks (4×4 grid of 16×16 chunks = 16 chunks covering the 64×64 world) ---- */
const CHUNK_SIZE = 16, CHUNK_N = 4;
const CHUNK_DEFS = [];
for(let cz = 0; cz < CHUNK_N; cz++){
  for(let cx = 0; cx < CHUNK_N; cx++){
    CHUNK_DEFS.push({
      x0: GX0 + cx * CHUNK_SIZE, x1: GX0 + cx * CHUNK_SIZE + CHUNK_SIZE - 1,
      z0: GZ0 + cz * CHUNK_SIZE, z1: GZ0 + cz * CHUNK_SIZE + CHUNK_SIZE - 1
    });
  }
}
const chunks = CHUNK_DEFS.map(def => {
  const mk = (mat, cast, recv, order) => {
    const m = new T.Mesh(new T.BufferGeometry(), mat);
    m.castShadow = cast; m.receiveShadow = recv;
    if(order) m.renderOrder = order;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  return {
    def,
    meshes: {
      solid: mk(matSolid, true, true, 0),
      color: mk(matColor, true, true, 0),
      glow: mk(matGlowItem, false, false, 0),
      tglass: mk(matItemGlass, false, false, 2),
      glass: mk(matGlass, false, false, 2),
      water: mk(matWater, false, false, 1),
      lantern: mk(matLantern, false, false, 0)
    }
  };
});
const chunkIndexAt = (x, z) => {
  const cx = clamp((x - GX0) >> 4, 0, CHUNK_N - 1);
  const cz = clamp((z - GZ0) >> 4, 0, CHUNK_N - 1);
  return cx + cz * CHUNK_N;
};

/* per-chunk cell index: numeric key -> block name (only this chunk's cells, so a tap rebuilds ~1/16 of the world) */
let chunkCells = CHUNK_DEFS.map(() => new Map());
function indexChunks(){
  chunkCells = CHUNK_DEFS.map(() => new Map());
  for(const [key, name] of world){
    const x = ((key >> 11) & 63) + GX0, z = ((key >> 5) & 63) + GZ0;
    chunkCells[chunkIndexAt(x, z)].set(key, name);
  }
}
function setWorldCell(x, y, z, name){
  const key = K(x, y, z);
  const cm = chunkCells[chunkIndexAt(x, z)];
  if(name){ world.set(key, name); cm.set(key, name); }
  else { world.delete(key); cm.delete(key); }
}

let lastRebuildMs = 0;
let lastRebuildChunks = 0;
let lastRebuildAllMs = 0;
function rebuildChunk(ci){
  const t0 = performance.now();
  const { def, meshes } = chunks[ci];
  const G = { solid: mkGeo(), color: mkGeo(), glow: mkGeo(), tglass: mkGeo(), glass: mkGeo(), water: mkGeo(), lantern: mkGeo() };
  for(const [key, name] of chunkCells[ci]){
    const x = ((key >> 11) & 63) + GX0, y = (key & 31) + KY0, z = ((key >> 5) & 63) + GZ0;
    if(cutaway && y > cutY) continue;
    if(isOpenableName(name)) continue;   // 문·창문은 여닫기 레이어(openItems)가 따로 그림
    emitBlock(G, x, y, z, name, getRot(x, y, z), getScale(x, y, z));
  }
  emitDecor(G, def);
  const glCtx = renderer ? renderer.getContext() : null;
  const lost = !glCtx || (glCtx.isContextLost && glCtx.isContextLost());
  for(const k of ['solid', 'color', 'glow', 'tglass', 'glass', 'water', 'lantern']){
    const withUV = (k === 'solid' || k === 'glass' || k === 'water' || k === 'lantern');
    const geo = toBufferGeometry(G[k], withUV);
    if(!lost) meshes[k].geometry.dispose();
    meshes[k].geometry = geo;
    meshes[k].visible = G[k].pos.length > 0;
  }
  return performance.now() - t0;
}
function rebuildAll(){
  lastRebuildChunks = 0;
  let total = 0;
  for(let i = 0; i < chunks.length; i++){ lastRebuildChunks++; total += rebuildChunk(i); }
  lastRebuildMs = total;
  lastRebuildAllMs = total;
}
function chunksAroundList(x, z){
  const cx = clamp((x - GX0) >> 4, 0, CHUNK_N - 1);
  const cz = clamp((z - GZ0) >> 4, 0, CHUNK_N - 1);
  const lx = x - (GX0 + cx * CHUNK_SIZE), lz = z - (GZ0 + cz * CHUNK_SIZE);
  const dxs = [0], dzs = [0];
  if(lx === 0 && cx > 0) dxs.push(-1);
  if(lx === CHUNK_SIZE - 1 && cx < CHUNK_N - 1) dxs.push(1);
  if(lz === 0 && cz > 0) dzs.push(-1);
  if(lz === CHUNK_SIZE - 1 && cz < CHUNK_N - 1) dzs.push(1);
  const out = [];
  for(const dx of dxs) for(const dz of dzs) out.push((cx + dx) + (cz + dz) * CHUNK_N);
  return out;
}
function rebuildChunkList(ciList){
  lastRebuildChunks = 0;
  let total = 0;
  for(const ci of ciList){ lastRebuildChunks++; total += rebuildChunk(ci); }
  lastRebuildMs = total;
}
function rebuildAround(x, z){
  rebuildChunkList(chunksAroundList(x, z));
}

/* ---- lights ---- */
const hemi = new T.HemisphereLight(0xd4ecff, 0xd4bd97, 0.86);
scene.add(hemi);

const sun = new T.DirectionalLight(0xfff1d8, 2.6);
sun.position.set(-9, 46, 19);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
const shadowSize = Math.min(window.innerWidth, window.innerHeight) < 600 ? 1024 : 2048;
sun.shadow.mapSize.set(shadowSize, shadowSize);
sun.shadow.camera.left = -38; sun.shadow.camera.right = 38;
sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 170;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 2.2;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun); scene.add(sun.target);

const fill = new T.DirectionalLight(0xe9eeff, 0.72);
fill.position.set(26, 12, 20);
fill.target.position.set(0, 3, 0);
scene.add(fill); scene.add(fill.target);

const lampPool = [];
for(let i = 0; i < 8; i++){
  const pl = new T.PointLight(0xffb45c, 0, 10, 2);
  pl.position.set(0, -100, 0);
  scene.add(pl);
  lampPool.push(pl);
}

/* ---- sprite textures ---- */
function radialTex(stops, size = 128){
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for(const [p, col] of stops) grd.addColorStop(p, col);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const tx = new T.CanvasTexture(c);
  tx.colorSpace = T.SRGBColorSpace;
  return tx;
}
const glowTex = radialTex([[0, 'rgba(255,235,180,1)'], [0.28, 'rgba(255,200,105,0.62)'], [0.62, 'rgba(255,175,70,0.18)'], [1, 'rgba(255,170,60,0)']]);
const smokeTex = radialTex([[0, 'rgba(255,255,255,0.95)'], [0.5, 'rgba(250,252,255,0.55)'], [1, 'rgba(245,250,255,0)']]);
const hlGlowTex = radialTex([[0, 'rgba(190,236,255,0.85)'], [0.4, 'rgba(120,210,255,0.38)'], [1, 'rgba(90,190,255,0)']]);

/* ---- chimney smoke ---- */
const smokeSpriteMat = new T.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.8, depthWrite: false, color: 0xffffff, toneMapped: false });
const smokeSprites = [];
for(let i = 0; i < 4; i++){
  const sp = new T.Sprite(smokeSpriteMat);
  sp.scale.setScalar(1.5);
  sp.visible = false;
  scene.add(sp);
  smokeSprites.push(sp);
}

/* ---- lantern glows ---- */
const glowSprites = [];
function refreshWorldFx(){
  // lantern cells + glowing items (lamps, fireplace, campfire, lighthouse...) visible right now
  const cells = [];
  for(const [key, name] of world){
    const [x, y, z] = DK(key);
    if(cutaway && y > cutY) continue;
    if(name === 'lantern'){
      cells.push({ x, y, z, gx: x + 0.5, gy: y + 0.5, gz: z + 0.5, scale: 2.7, mul: 1, color: 0xffc46b, warm: false, baseColor: 0xffc46b });
      continue;
    }
    const def = BLOCKS[name];
    if(def && def.light){
      const L = def.light;
      const sc = getScale(x, y, z);   // 불빛 위치·크기도 아이템 크기를 따라간다
      cells.push({ x, y, z, gx: x + 0.5, gy: y + L.y * sc, gz: z + 0.5, scale: L.scale, mul: sc, color: L.color, warm: !!WARM_NIGHT_BUILD[name], baseColor: L.color });
    }
  }
  while(glowSprites.length < cells.length){
    const m = new T.SpriteMaterial({ map: glowTex, color: 0xffc46b, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
    const s = new T.Sprite(m);
    scene.add(s);
    glowSprites.push(s);
  }
  glowSprites.forEach((s, i) => {
    if(i < cells.length){
      const c = cells[i];
      s.position.set(c.gx, c.gy, c.gz);
      s.userData.mul = c.mul || 1;
      s.scale.setScalar(c.scale * (c.mul || 1));
      s.material.color.set(c.color);
      s.userData.warm = !!c.warm;
      s.userData.baseColor = c.baseColor;
      s.userData.on = true;
    } else {
      s.userData.on = false;
      s.visible = false;
    }
  });
  for(let i = 0; i < lampPool.length; i++){
    if(i < cells.length){
      const c = cells[i];
      lampPool[i].position.set(c.gx, c.gy, c.gz);
      lampPool[i].color.set(c.color);
      lampPool[i].userData.on = true;
    } else {
      lampPool[i].userData.on = false;
      lampPool[i].position.set(0, -100, 0);
    }
  }
  const chimneyOn = blockAt(5, 12, 0) === 'cobble';
  for(const sp of smokeSprites) sp.visible = chimneyOn;
  applyTimeFx();
  syncAnimItems();
  syncOpenables();
  syncCity();
  simOnWorldRefreshed();
}

/* ============================================================
   Time-of-day lighting
============================================================ */
const TIME_MODES = {
  day:    { hemi: [0xd4ecff, 0xd4bd97, 0.86], sun: { color: 0xfff1d8, int: 2.6, pos: [-9, 46, 19] },   fill: { color: 0xe9eeff, int: 0.72, pos: [26, 12, 20] }, exposure: 1.12, glow: 0.10, lamp: 0, smoke: 0.85 },
  sunset: { hemi: [0xffc59a, 0x6a4a6e, 0.62], sun: { color: 0xffa060, int: 2.25, pos: [-44, 17, 14] },  fill: { color: 0x9d8cff, int: 0.5,  pos: [26, 10, 20] }, exposure: 1.06, glow: 0.72, lamp: 14, smoke: 0.6 },
  night:  { hemi: [0x5d6fc4, 0x202a4e, 0.82], sun: { color: 0xa9c0ff, int: 1.35, pos: [14, 36, -18] }, fill: { color: 0x3a4f9a, int: 0.45, pos: [26, 10, 20] }, exposure: 1.08, glow: 0.84, lamp: 38, smoke: 0.35 }
};
const TIME_ORDER = ['day', 'sunset', 'night'];
/* alpha:false 폴백(캔버스가 불투명)일 때만 쓰는 하늘 배경색 */
const TIME_BG = { day: 0x9ad3fb, sunset: 0xe6a17f, night: 0x16205a };
let timeMode = 'day';

function applyTimeFx(){
  const M = TIME_MODES[timeMode];
  const gScale = timeMode === 'night' ? 3.15 : timeMode === 'sunset' ? 2.9 : 2.7;
  const nightNow = timeMode === 'night';
  for(const s of glowSprites){
    if(!s.userData.on) continue;
    s.material.opacity = M.glow;
    s.scale.setScalar(gScale * (s.userData.mul || 1));
    /* 밤에는 건물 창문 불빛이 따뜻한 노란빛으로 껌뻑 */
    s.material.color.setHex(nightNow && s.userData.warm ? 0xffd680 : (s.userData.baseColor || 0xffc46b));
    s.visible = M.glow > 0.02;
  }
  for(const pl of lampPool){
    pl.intensity = pl.userData.on ? M.lamp : 0;
  }
  for(const sp of smokeSprites) sp.material.opacity = M.smoke;
}

const bodyEl = document.body;
const btnTime = document.getElementById('btnTime');
const icSun = document.getElementById('icSun');
const icSunset = document.getElementById('icSunset');
const icMoon = document.getElementById('icMoon');

function setTime(mode, silent){
  if(!TIME_MODES[mode]) mode = 'day';
  timeMode = mode;
  bodyEl.dataset.time = mode;
  applyAtmosphere();   /* 시간대 × 날씨(빛·안개·노출)를 한 번에 */
  btnTime.classList.remove('sun', 'sunset', 'night');
  btnTime.classList.add(mode);
  icSun.style.display = mode === 'day' ? '' : 'none';
  icSunset.style.display = mode === 'sunset' ? '' : 'none';
  icMoon.style.display = mode === 'night' ? '' : 'none';
  applyTimeFx();
  if(!silent){ savePrefs(); sfx('ui'); }
}
function cycleTime(){
  const next = TIME_ORDER[(TIME_ORDER.indexOf(timeMode) + 1) % TIME_ORDER.length];
  setTime(next);
  showToast(next === 'day' ? '☀️ 화창한 낮이에요' : next === 'sunset' ? '🌇 노을이 지고 있어요' : '🌙 밤이 됐어요! 랜턴이 반짝반짝');
}

/* ============================================================
   Placement highlight
============================================================ */
const hlGroup = new T.Group();
const hlBoxMat = new T.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false });
{
  const box = new T.Mesh(new T.BoxGeometry(1.0, 1.0, 1.0), hlBoxMat);
  const edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.03, 1.03, 1.03)),
    new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0, toneMapped: false }));
  const edges2 = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.12, 1.12, 1.12)),
    new T.LineBasicMaterial({ color: 0x2aa9ff, transparent: true, opacity: 0.9, toneMapped: false }));
  hlGroup.add(box, edges, edges2);
  hlGroup.renderOrder = 5;
  hlGroup.visible = false;
  scene.add(hlGroup);
  hlGroup.userData.edges2 = edges2;
}
const hlGlowMat = new T.SpriteMaterial({ map: hlGlowTex, color: 0x9fe4ff, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
const hlGlow = new T.Sprite(hlGlowMat);
hlGlow.scale.setScalar(2.6);
hlGlow.visible = false;
scene.add(hlGlow);

const arrowSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const drawArrow = (w, col) => {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(64, 26); g.lineTo(64, 82); g.stroke();
    g.beginPath(); g.moveTo(34, 56); g.lineTo(64, 88); g.lineTo(94, 56); g.stroke();
  };
  drawArrow(26, 'rgba(18,110,190,0.95)');
  drawArrow(14, '#ffffff');
  const tx = new T.CanvasTexture(c);
  tx.colorSpace = T.SRGBColorSpace;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  sp.scale.setScalar(0.95);
  sp.renderOrder = 20;
  sp.visible = false;
  scene.add(sp);
  return sp;
})();

let hlCell = null;
let arrowBaseY = 0;

function setHighlight(cell, valid, mode){
  hlCell = cell;
  if(!cell){
    hlGroup.visible = false; hlGlow.visible = false; arrowSprite.visible = false;
    hideGhost();
    return;
  }
  const cx = cell.x + 0.5, cy = cell.y + 0.5, cz = cell.z + 0.5;
  hlGroup.position.set(cx, cy, cz);
  const isPlace = mode === 'place';
  const isScale = mode === 'scale';
  const ghostOn = isPlace && valid && !paintMode;
  // 놓기 도구에서는 반투명 3D 고스트가 상자를 대신한다 (부수기·크기·불가능 칸은 기존 상자 표시)
  hlGroup.visible = !ghostOn;
  hlBoxMat.color.set(valid ? (isPlace ? 0x7fd8ff : (isScale ? 0x9d8cff : 0xff7a55)) : 0xb8b8b8);
  hlBoxMat.opacity = valid ? 0.34 : 0.14;
  hlGroup.userData.edges2.material.color.set(isPlace ? 0x2aa9ff : (isScale ? 0x7a63ff : 0xff5a3a));
  hlGroup.userData.edges2.material.opacity = valid ? 0.9 : 0.25;
  hlGroup.scale.setScalar(isPlace ? 1 : 1.06);
  hlGlow.position.set(cx, cy, cz + 0.05);
  hlGlow.visible = valid;
  hlGlowMat.color.set(isPlace ? (ghostOn ? 0x8ff5e0 : 0x9fe4ff) : (isScale ? 0xc0b0ff : 0xffa07a));
  arrowSprite.visible = isPlace && valid;
  arrowBaseY = cy + 0.92 + 0.5 * (isPlace ? placeScale : 1);
  arrowSprite.position.set(cx, arrowBaseY, cz);
  if(ghostOn) showGhostAt(cell); else hideGhost();
}

/* ============================================================
   👻 놓기 전 3D 반투명 고스트 미리보기 (Ghost Preview)
   - 건축(place) 도구에서 셀 위에 손가락·마우스가 오면 실제로 놓일 모양 그대로의
     반투명 메시(opacity ~0.48, 밝은 에메랄드 테두리)를 보여 준다
   - 🔄 회전을 누를 때마다 placeRot 에 맞춰 즉시 다시 그려서 경사 지붕·문·의자가
     어느 방향을 향하는지 놓기 전에 눈으로 확인할 수 있다
============================================================ */
const ghostGroup = new T.Group();
ghostGroup.visible = false;
scene.add(ghostGroup);
const GHOST_OPACITY = 0.48;
const ghostMatAtlas = new T.MeshLambertMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: GHOST_OPACITY, depthWrite: false, emissive: 0x1a9c88, emissiveIntensity: 0.48 });
const ghostMatColor = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: GHOST_OPACITY, depthWrite: false, emissive: 0x1a9c88, emissiveIntensity: 0.42 });
const ghostMatGlow = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
const GHOST_EDGE_COLOR = 0x3ff0cf;   // 살짝 밝은 에메랄드 테두리
const ghostEdgeMat = new T.LineBasicMaterial({ color: GHOST_EDGE_COLOR, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false });
const ghostAtlasMesh = new T.Mesh(new T.BufferGeometry(), ghostMatAtlas);
const ghostColorMesh = new T.Mesh(new T.BufferGeometry(), ghostMatColor);
const ghostGlowMesh = new T.Mesh(new T.BufferGeometry(), ghostMatGlow);
const ghostEdgeLines = new T.LineSegments(new T.BufferGeometry(), ghostEdgeMat);
for(const gm of [ghostAtlasMesh, ghostColorMesh, ghostGlowMesh]){ gm.frustumCulled = false; gm.renderOrder = 6; gm.visible = false; ghostGroup.add(gm); }
ghostEdgeLines.frustumCulled = false; ghostEdgeLines.renderOrder = 8; ghostEdgeLines.visible = false;
ghostGroup.add(ghostEdgeLines);
const ghostState = { key: null, rot: -1, scale: 1, visible: false, cell: null, hash: 0, bounds: null };

/* 고스트용 지오메트리: 실제 emitBlock 과 같은 모양이되, 이웃 블록 면 숨김 없이 온전한 모양으로 만든다 */
function emitGhostBlock(G, name, rot, scale){
  const def = BLOCKS[name];
  if(!def) return;
  rot = (rot | 0) & 3;
  scale = scale || 1;
  const kind = def.kind;
  if(kind === 'item'){
    if(!MEGA) return;
    const m = MEGA.get(name, rot, scale);
    if(!m) return;
    if(m.opaque.idx.length) appendMerged(G.color, m.opaque, 0.5, 0, 0.5);
    if(m.trans.idx.length) appendMerged(G.color, m.trans, 0.5, 0, 0.5);
    if(m.glow.idx.length) appendMerged(G.glow, m.glow, 0.5, 0, 0.5);
    return;
  }
  if(kind === 'cube' || kind === 'lantern'){
    for(let di = 0; di < 6; di++) addFace(G.atlas, 0, 0, 0, di, faceTile(def, di), null, 1);
  } else if(kind === 'glass'){
    for(let di = 0; di < 6; di++) addFace(G.atlas, 0, 0, 0, di, 'glass', null, 1);
  } else if(kind === 'water'){
    for(let di = 0; di < 6; di++) addFace(G.atlas, 0, 0, 0, di, 'water', null, 0.86);
  } else if(kind === 'half'){
    addAtlasBox(G.atlas, 0, 0, 0, 1, 0.5, 1, def.all);
  } else if(kind === 'slab'){
    addAtlasBox(G.atlas, 0, 0, 0, 1, 0.16, 1, 'cobble');
  } else if(kind === 'fence'){
    addAtlasBox(G.atlas, 0.40, 0, 0.40, 0.60, 0.84, 0.60, 'oak_plank');
    addAtlasBox(G.atlas, 0.355, 0.84, 0.355, 0.645, 0.97, 0.645, 'oak_plank');
  } else if(kind === 'model'){
    const boxes = MODEL_BOXES[name];
    if(!boxes) return;
    for(const b of boxes){
      const rb = rotBox(b, rot);
      const sb = scaleModelBox(rb, scale);
      addColorBox(G.color, sb[0], sb[1], sb[2], sb[3], sb[4], sb[5], sb[6]);
    }
  }
}
function disposeGhostGeometries(){
  for(const gm of [ghostAtlasMesh, ghostColorMesh, ghostGlowMesh, ghostEdgeLines]){
    if(gm.geometry){ try { gm.geometry.dispose(); } catch(err){} }
    gm.geometry = new T.BufferGeometry();
    gm.visible = false;
  }
}
function buildGhostFor(key, rot, scale){
  disposeGhostGeometries();
  scale = normScale(scale === undefined ? placeScale : scale);
  const G = { atlas: mkGeo(), color: mkGeo(), glow: mkGeo() };
  try { emitGhostBlock(G, key, rot, scale); } catch(err){}
  const aGeo = toBufferGeometry(G.atlas, true);
  const cGeo = toBufferGeometry(G.color, false);
  const gGeo = toBufferGeometry(G.glow, false);
  ghostAtlasMesh.geometry = aGeo; ghostAtlasMesh.visible = G.atlas.pos.length > 0;
  ghostColorMesh.geometry = cGeo; ghostColorMesh.visible = G.color.pos.length > 0;
  ghostGlowMesh.geometry = gGeo; ghostGlowMesh.visible = G.glow.pos.length > 0;
  // 밝은 에메랄드 테두리: 실제 모양이 꺾이는 선을 따라 그린다 (경사 지붕의 방향이 한눈에!)
  const edgeSrc = G.color.pos.length ? cGeo : (G.atlas.pos.length ? aGeo : null);
  if(edgeSrc){
    try {
      ghostEdgeLines.geometry.dispose();
      ghostEdgeLines.geometry = new T.EdgesGeometry(edgeSrc, 32);
      ghostEdgeLines.visible = true;
    } catch(err){ ghostEdgeLines.visible = false; }
  }
  // 테스트·진단용: 회전·크기마다 모양이 바뀌는지 확인할 수 있는 간단한 체크섬 + 바운딩 박스
  let h = 0;
  let bx0 = 1e9, by0 = 1e9, bz0 = 1e9, bx1 = -1e9, by1 = -1e9, bz1 = -1e9;
  const arrs = [G.atlas.pos, G.color.pos, G.glow.pos];
  for(const arr of arrs){
    for(let i = 0; i < arr.length; i += 7) h = (h * 31 + Math.round(arr[i] * 1000)) | 0;
    for(let i = 0; i < arr.length; i += 3){
      const px = arr[i], py = arr[i + 1], pz = arr[i + 2];
      if(px < bx0) bx0 = px; if(px > bx1) bx1 = px;
      if(py < by0) by0 = py; if(py > by1) by1 = py;
      if(pz < bz0) bz0 = pz; if(pz > bz1) bz1 = pz;
    }
  }
  ghostState.key = key; ghostState.rot = rot & 3; ghostState.scale = scale; ghostState.hash = h;
  ghostState.bounds = (bx1 >= bx0) ? { x0: bx0, x1: bx1, y0: by0, y1: by1, z0: bz0, z1: bz1 } : null;
}
function showGhostAt(cell){
  const key = selectedOf();
  if(!BLOCKS[key] || !cell){ hideGhost(); return; }
  const rot = placeRot & 3;
  const scale = normScale(placeScale);
  if(ghostState.key !== key || ghostState.rot !== rot || ghostState.scale !== scale) buildGhostFor(key, rot, scale);
  ghostGroup.position.set(cell.x, cell.y, cell.z);
  ghostGroup.visible = true;
  ghostState.visible = true;
  ghostState.cell = { x: cell.x, y: cell.y, z: cell.z };
}
function hideGhost(){
  ghostGroup.visible = false;
  ghostState.visible = false;
  ghostState.cell = null;
}

/* ============================================================
   Camera & controls
============================================================ */
const camera = new T.PerspectiveCamera(31, 1, 0.5, 620);
const target = new T.Vector3(0, 1.2, 0);
let az = T.MathUtils.degToRad(36);
let el = T.MathUtils.degToRad(34);
let dist = 80;
let fitDist = 80;
let userZoomed = false;
const camPos = new T.Vector3();

const topbarEl = document.getElementById('topbar');
const dockEl = document.getElementById('dock');
const sliceBar = document.getElementById('sliceBar');

/* ---- 상단 HUD 자동 배치: 상단바의 실제 높이를 재서 그 아래로 보조 줄(이사 초대·날씨 위젯)을 내린다
   → 태블릿·폰·주소창·글꼴 크기 어디서도 상단바와 겹치지 않는다 ---- */
function layoutTopHud(){
  const W = window.innerWidth, H = window.innerHeight;
  const tb = topbarEl.getBoundingClientRect();
  const subTop = Math.round(tb.bottom + 8);
  document.documentElement.style.setProperty('--subbar-top', subTop + 'px');
  const sbEl = document.getElementById('subbar');
  const sb = sbEl ? sbEl.getBoundingClientRect() : null;
  const subBottom = sb ? Math.round(sb.bottom) : subTop + 44;
  document.documentElement.style.setProperty('--subbar-bottom', subBottom + 'px');
  const phone = W <= 640 || H <= 520;
  /* 폰 가로처럼 넓은 화면에서는 보조 줄 가운데에 슬라이스 바가 끼어도 겹치지 않는다 */
  let sliceInRow = !phone;
  if(phone){
    const mvEl = document.getElementById('btnMoveIn');
    const swEl = document.getElementById('simWidget');
    if(mvEl && swEl){
      const gap = swEl.getBoundingClientRect().left - mvEl.getBoundingClientRect().right;
      if(gap >= 192) sliceInRow = true;
    }
  }
  if(sliceBar){
    if(phone && !sliceInRow){
      sliceBar.style.left = 'auto';
      sliceBar.style.right = '8px';
      sliceBar.style.transform = 'none';
      sliceBar.style.top = (subBottom + 6) + 'px';
    } else {
      sliceBar.style.right = 'auto';
      sliceBar.style.left = '50%';
      sliceBar.style.transform = 'translateX(-50%)';
      sliceBar.style.top = (phone ? (subTop + 2) : subTop) + 'px';
    }
  }
  /* 토스트 자리: 보조 줄 아래 · 폰에서 슬라이스 바가 아래에 깔리면 그 밑 */
  let toastTop = subBottom + (phone ? 4 : 8);
  if(phone && sliceBar && !sliceBar.hidden && !sliceInRow){
    const sr = sliceBar.getBoundingClientRect();
    if(sr.height > 0) toastTop = Math.round(sr.bottom + 6);
  }
  document.documentElement.style.setProperty('--toast-top', toastTop + 'px');
  positionWxPop();
}
function positionWxPop(){
  const pop = document.getElementById('wxPop');
  if(!pop) return;
  if(pop.hidden){ pop.classList.remove('wxpop-modal'); pop.style.top = ''; pop.style.maxHeight = ''; return; }
  const W = window.innerWidth, H = window.innerHeight;
  const phone = W <= 640 || H <= 520;
  const sbEl = document.getElementById('subbar');
  const sb = sbEl ? sbEl.getBoundingClientRect() : null;
  let topAbs = (sb ? sb.bottom : 0) + 6;
  if(phone && sliceBar && !sliceBar.hidden){
    topAbs = Math.max(topAbs, sliceBar.getBoundingClientRect().bottom + 6);
  }
  const dockTop = visibleDockTop();
  const room = dockTop - topAbs - 8;
  if(room < 120){
    /* 아주 낮은 화면: 위젯 아래 자리가 없어 가운데 대화상자로 띄운다 */
    pop.classList.add('wxpop-modal');
    pop.style.top = '';
    pop.style.maxHeight = '';
    return;
  }
  pop.classList.remove('wxpop-modal');
  pop.style.top = (sb ? Math.round(topAbs - sb.top) : 6) + 'px';
  pop.style.maxHeight = Math.round(Math.min(room, H - topAbs - 8)) + 'px';
}

/* ---- 아이템 도크 접기/펼치기 + 전체화면 ---- */
const DOCK_OPEN_KEY = 'vhm_dock_open_v1';
let dockOpen = true;
try { const dv = localStorage.getItem(DOCK_OPEN_KEY); if(dv === '0') dockOpen = false; } catch(err){}
const dockToggleBtn = document.getElementById('btnDockToggle');
const dockPillEl = document.getElementById('dockPill');
const pillIconEl = document.getElementById('pillIcon');
const pillNameEl = document.getElementById('pillName');
function visibleDockTop(){
  if(dockOpen) return dockEl.getBoundingClientRect().top;
  if(dockPillEl){ const pr = dockPillEl.getBoundingClientRect(); if(pr.height) return pr.top; }
  return window.innerHeight - 58;
}
function visibleDockHeight(){
  if(dockOpen) return dockEl.getBoundingClientRect().height;
  return (dockPillEl && dockPillEl.offsetHeight) || 46;
}
function syncDockMetrics(){
  document.documentElement.style.setProperty('--dockh', (visibleDockHeight() + 16) + 'px');
  updateViewOffset(window.innerWidth, window.innerHeight);
  if(camera) camera.updateProjectionMatrix();
  positionSliceBar();
}
function updateDockPill(){
  if(!pillNameEl) return;
  const def = BLOCKS[selectedOf()];
  pillNameEl.textContent = def ? def.label : '';
  if(def && pillIconEl){
    pillIconEl.width = pillIconEl.height = 72;
    drawBlockIcon(pillIconEl, def);
  }
}
function applyDockState(persist){
  document.body.classList.toggle('dock-closed', !dockOpen);
  if(dockToggleBtn) dockToggleBtn.setAttribute('aria-expanded', dockOpen ? 'true' : 'false');
  if(dockPillEl) dockPillEl.setAttribute('aria-expanded', dockOpen ? 'true' : 'false');
  if(persist){ try { localStorage.setItem(DOCK_OPEN_KEY, dockOpen ? '1' : '0'); } catch(err){} }
  syncDockMetrics();
  clearTimeout(applyDockState._t);
  applyDockState._t = setTimeout(syncDockMetrics, 380);
}
function setDockOpen(v, silent){
  dockOpen = !!v;
  applyDockState(true);
  if(!silent) sfx('ui');
}
if(dockToggleBtn) dockToggleBtn.addEventListener('click', () => setDockOpen(false));
if(dockPillEl) dockPillEl.addEventListener('click', () => setDockOpen(true));

const btnFull = document.getElementById('btnFull');
const icFullOn = document.getElementById('icFullOn');
const icFullOff = document.getElementById('icFullOff');
function fsElement(){ return document.fullscreenElement || document.webkitFullscreenElement || null; }
function syncFullBtn(){
  if(!btnFull) return;
  const on = !!fsElement();
  btnFull.classList.toggle('on', on);
  btnFull.setAttribute('aria-pressed', on ? 'true' : 'false');
  btnFull.setAttribute('aria-label', on ? '전체화면 끝내기' : '전체화면');
  btnFull.title = on ? '전체화면 끝내기' : '전체화면';
  if(icFullOn) icFullOn.style.display = on ? 'none' : '';
  if(icFullOff) icFullOff.style.display = on ? '' : 'none';
}
function toggleFullscreen(){
  try {
    if(fsElement()){
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if(ex){ const p = ex.call(document); if(p && p.catch) p.catch(() => {}); }
      return;
    }
    const root = document.documentElement;
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if(!req){ showToast('이 화면에서는 전체화면을 쓸 수 없어요'); return; }
    const r = req.call(root);
    if(r && r.catch) r.catch(() => showToast('전체화면을 켜지 못했어요'));
  } catch(err){ showToast('전체화면을 켜지 못했어요'); }
}
if(btnFull) btnFull.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullBtn);
document.addEventListener('webkitfullscreenchange', syncFullBtn);

/* fit distance for the current preset: flat opens the wide 64×64 meadow, starter frames the cabin */
function computeFit(aspect, fovDeg){
  const tanV = Math.tan(T.MathUtils.degToRad(fovDeg) / 2);
  const tanH = tanV * aspect;
  if(preset === 'flat'){
    if(aspect < 0.85) return Math.max(20 / tanH, 19 / tanV, 30);
    return Math.max(45 / tanH, 25 / tanV, 30);   // frame the whole 64×64 floating meadow
  }
  if(preset === 'village'){
    if(aspect < 0.85) return Math.max(10.8 / tanH, 14.5 / tanV, 36);
    return Math.max(21.0 / tanH, 17.0 / tanV, 42);
  }
  if(aspect < 0.85) return Math.max(17.6 / tanH, 15.0 / tanV, 30);
  return Math.max(18.5 / tanH, 15.2 / tanV, 30);
}
function updateViewOffset(W, H){
  const topR = topbarEl.getBoundingClientRect();
  const cy = (topR.bottom + visibleDockTop()) / 2;
  camera.setViewOffset(W, H, 0, H / 2 - cy, W, H);
}
function resize(){
  const W = window.innerWidth, H = window.innerHeight;
  if(renderer){ try { renderer.setSize(W, H, false); } catch(err){} }
  const aspect = W / H;
  const portrait = aspect < 0.85;
  camera.fov = portrait ? 46 : 31;
  camera.aspect = aspect;
  updateViewOffset(W, H);
  camera.updateProjectionMatrix();
  fitDist = computeFit(aspect, camera.fov);
  if(!userZoomed) dist = fitDist;
  else dist = clamp(dist, minDist(), maxDist());
  updateCamera();
  positionSliceBar();
  document.documentElement.style.setProperty('--dockh', (visibleDockHeight() + 16) + 'px');
}
/* zoom range: close enough to step inside a room (≈10.5) and far enough to see the whole 64×64 island */
const minDist = () => 10.5;
const maxDist = () => Math.min(280, Math.max(fitDist * 2.4, 150));
function setDist(d){
  dist = clamp(d, minDist(), maxDist());
  userZoomed = true;
}
function updateCamera(){
  const ce = Math.cos(el), se = Math.sin(el);
  camPos.set(
    target.x + Math.sin(az) * ce * dist,
    target.y + se * dist,
    target.z + Math.cos(az) * ce * dist
  );
  camera.position.copy(camPos);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  hlDirty = true;
}
const _panR = new T.Vector3(), _panU = new T.Vector3();
function panBy(dx, dy){
  const h = window.innerHeight;
  const scale = 2 * dist * Math.tan(T.MathUtils.degToRad(camera.fov) / 2) / h;
  _panR.setFromMatrixColumn(camera.matrixWorld, 0);
  _panU.setFromMatrixColumn(camera.matrixWorld, 1);
  target.addScaledVector(_panR, -dx * scale * 0.9).addScaledVector(_panU, dy * scale * 0.9);
  target.x = clamp(target.x, GX0 - 4, GX1 + 4);
  target.z = clamp(target.z, GZ0 - 4, GZ1 + 4);
  target.y = clamp(target.y, -1, MAX_EDIT_Y + 2);
}
function resetCamera(p){
  const W = window.innerWidth, H = window.innerHeight;
  const portrait = (W / H) < 0.85;
  fitDist = computeFit(W / H, camera.fov);
  if(p === 'flat'){
    target.set(0, 1.2, 0);
    az = T.MathUtils.degToRad(36); el = T.MathUtils.degToRad(portrait ? 42 : 34);
  } else if(p === 'village'){
    target.set(0.5, portrait ? 2.6 : 2.4, portrait ? 0.8 : 1.6);
    az = T.MathUtils.degToRad(36); el = T.MathUtils.degToRad(portrait ? 42 : 33);
  } else {
    target.set(1.4, portrait ? 3.8 : 4.0, 1.4);
    az = T.MathUtils.degToRad(36); el = T.MathUtils.degToRad(portrait ? 40 : 27);
  }
  userZoomed = false;
  dist = fitDist;
  updateCamera();
}

/* ---- smooth camera tween ---- */
let camTween = null;
function tweenCam(to, ms){
  camTween = {
    t0: performance.now(), ms: ms || 340,
    from: { az, el, dist, tx: target.x, ty: target.y, tz: target.z },
    to
  };
}

/* ---- voxel DDA raycast ---- */
const _ray = new T.Raycaster();
const _ndc = new T.Vector2();
function raycastVoxel(ro, rd, maxT){
  maxT = maxT || 460;
  let x = Math.floor(ro.x), y = Math.floor(ro.y), z = Math.floor(ro.z);
  const sx = rd.x > 0 ? 1 : -1, sy = rd.y > 0 ? 1 : -1, sz = rd.z > 0 ? 1 : -1;
  const tdx = rd.x !== 0 ? Math.abs(1 / rd.x) : Infinity;
  const tdy = rd.y !== 0 ? Math.abs(1 / rd.y) : Infinity;
  const tdz = rd.z !== 0 ? Math.abs(1 / rd.z) : Infinity;
  let tmx = rd.x !== 0 ? (sx > 0 ? (x + 1 - ro.x) : (ro.x - x)) * tdx : Infinity;
  let tmy = rd.y !== 0 ? (sy > 0 ? (y + 1 - ro.y) : (ro.y - y)) * tdy : Infinity;
  let tmz = rd.z !== 0 ? (sz > 0 ? (z + 1 - ro.z) : (ro.z - z)) * tdz : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  for(let i = 0; i < 600; i++){
    if(t > maxT) break;
    if(inGrid(x, z) && y >= KY0 && y <= KY1){
      const b = blockAt(x, y, z);
      if(b) return { x, y, z, nx, ny, nz, t };
    }
    if(tmx < tmy){
      if(tmx < tmz){ x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
      else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    } else {
      if(tmy < tmz){ y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
  }
  return null;
}
/* ---- 커진 가구(scale > 1)의 실제 바운딩 박스로도 콕 집을 수 있게 보정 ---- */
function scaledBlockAabb(x, y, z, name, def, rot, s){
  if(!def) return null;
  if(def.kind === 'item'){
    if(!MEGA) return null;
    const m = MEGA.get(name, rot, s);
    const b = m && m.bounds;
    if(!b) return null;
    return { x0: x + 0.5 + b.x0, x1: x + 0.5 + b.x1, y0: y + b.y0, y1: y + b.y1, z0: z + 0.5 + b.z0, z1: z + 0.5 + b.z1 };
  }
  if(def.kind === 'model'){
    const boxes = MODEL_BOXES[name];
    if(!boxes) return null;
    const bb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
    for(const bx of boxes){
      const rb = scaleModelBox(rotBox(bx, rot), s);
      if(rb[0] < bb.x0) bb.x0 = rb[0]; if(rb[3] > bb.x1) bb.x1 = rb[3];
      if(rb[1] < bb.y0) bb.y0 = rb[1]; if(rb[4] > bb.y1) bb.y1 = rb[4];
      if(rb[2] < bb.z0) bb.z0 = rb[2]; if(rb[5] > bb.z1) bb.z1 = rb[5];
    }
    return { x0: x + bb.x0, x1: x + bb.x1, y0: y + bb.y0, y1: y + bb.y1, z0: z + bb.z0, z1: z + bb.z1 };
  }
  return null;
}
function rayAabb(ro, rd, x0, x1, y0, y1, z0, z1, maxT){
  let tmin = 0, tmax = maxT, nx = 0, ny = 0, nz = 0;
  // X
  if(Math.abs(rd.x) < 1e-9){ if(ro.x < x0 || ro.x > x1) return null; }
  else { const inv = 1 / rd.x; let t1 = (x0 - ro.x) * inv, t2 = (x1 - ro.x) * inv; let sg = -1;
    if(t1 > t2){ const tt = t1; t1 = t2; t2 = tt; sg = 1; }
    if(t1 > tmin){ tmin = t1; nx = sg; ny = 0; nz = 0; }
    if(t2 < tmax) tmax = t2; if(tmin > tmax) return null; }
  // Y
  if(Math.abs(rd.y) < 1e-9){ if(ro.y < y0 || ro.y > y1) return null; }
  else { const inv = 1 / rd.y; let t1 = (y0 - ro.y) * inv, t2 = (y1 - ro.y) * inv; let sg = -1;
    if(t1 > t2){ const tt = t1; t1 = t2; t2 = tt; sg = 1; }
    if(t1 > tmin){ tmin = t1; nx = 0; ny = sg; nz = 0; }
    if(t2 < tmax) tmax = t2; if(tmin > tmax) return null; }
  // Z
  if(Math.abs(rd.z) < 1e-9){ if(ro.z < z0 || ro.z > z1) return null; }
  else { const inv = 1 / rd.z; let t1 = (z0 - ro.z) * inv, t2 = (z1 - ro.z) * inv; let sg = -1;
    if(t1 > t2){ const tt = t1; t1 = t2; t2 = tt; sg = 1; }
    if(t1 > tmin){ tmin = t1; nx = 0; ny = 0; nz = sg; }
    if(t2 < tmax) tmax = t2; if(tmin > tmax) return null; }
  if(tmin > maxT) return null;
  return { t: tmin, nx, ny, nz };
}
function pickVoxel(cx, cy){
  const rect = canvas.getBoundingClientRect();
  const nx = ((cx - rect.left) / rect.width) * 2 - 1;
  const ny = -((cy - rect.top) / rect.height) * 2 + 1;
  _ndc.set(nx, ny);
  _ray.setFromCamera(_ndc, camera);
  const ro = _ray.ray.origin, rd = _ray.ray.direction;
  const hit = raycastVoxel(ro, rd, 480);
  let best = hit;
  let bestT = hit ? hit.t + 0.02 : 480;
  if(scaleOverrides.size){
    for(const [k, s] of scaleOverrides){
      if(!world.has(k)) continue;
      const [x, y, z] = DK(k);
      if(cutaway && y > cutY) continue;
      const name = world.get(k);
      const def = BLOCKS[name];
      if(!isScalable(def)) continue;
      const bb = scaledBlockAabb(x, y, z, name, def, getRot(x, y, z), s);
      if(!bb) continue;
      const r = rayAabb(ro, rd, bb.x0, bb.x1, bb.y0, bb.y1, bb.z0, bb.z1, 480);
      if(r && r.t < bestT){
        bestT = r.t;
        best = { x, y, z, nx: r.nx, ny: r.ny, nz: r.nz, t: r.t, scaled: true };
      }
    }
  }
  return best;
}

let tool = 'place'; // 'place' | 'break' | 'scale'
let hlDirty = true;
let lastPointer = null;
let groundProtect = true;   // 🛡️ 땅 보호 모드 (기본 ON — 실수로 바닥이 파이지 않게)
const GROUND_TERRAIN = { grass: 1, dirt: 1, stone: 1, water: 1 };
/* 땅 보호 대상: y <= 0 기본 바닥(진디·흙·돌·물) + 시작 마을의 기본 언덕(손대지 않은 기본 지형) */
function isProtectedGround(x, y, z){
  if(y <= 0) return true;
  const k = K(x, y, z);
  const n = world.get(k);
  if(!n) return false;
  return !overrides.has(k) && baseWorld.get(k) === n && !!GROUND_TERRAIN[n];
}

/* ---- 🖌️ 연속 드래그 칠하기/파기 ---- */
let paintMode = false;
let paintStroke = null;
let lastPaintSfx = 0;
let lastGroundToast = 0;
const btnPaint = document.getElementById('btnPaint');
function setPaintMode(v, silent){
  paintMode = !!v;
  if(btnPaint){
    btnPaint.classList.toggle('on', paintMode);
    btnPaint.setAttribute('aria-pressed', paintMode ? 'true' : 'false');
    btnPaint.setAttribute('aria-label', paintMode ? '연속 드래그 켜짐' : '연속 드래그');
    btnPaint.title = paintMode ? '연속 드래그 켜짐 · 한 손가락으로 쭉 칠해요' : '연속 드래그 (칠하기·파기)';
  }
  if(paintStroke) endPaintStroke();
  hlDirty = true;
  if(!silent){
    sfx('ui');
    showToast(paintMode ? '🖌️ 연속 켜짐! 한 손가락으로 쭉 밀면 촥촥 칠해져요' : '🖌️ 연속 꺼짐 · 한 손가락 드래그는 화면 돌리기');
  }
}
if(btnPaint) btnPaint.addEventListener('click', () => setPaintMode(!paintMode));
function paintRay(cx, cy){
  const rect = canvas.getBoundingClientRect();
  _ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  return _ray.ray;
}
function beginPaintStroke(cx, cy, id){
  try {
    if(tool === 'place'){
      const hit = pickVoxel(cx, cy);
      if(!hit || hit.ny !== 1) return null;
      const ty = hit.y + 1;
      if(ty < MIN_EDIT_Y || ty > MAX_EDIT_Y) return null;
      return { id: id, tool: 'place', planeY: ty, cells: new Set() };
    }
    return { id: id, tool: 'break', cells: new Set() };
  } catch(err){ return null; }
}
function paintStrokeApply(st, cx, cy){
  try {
    if(st.tool === 'place'){
      const ray = paintRay(cx, cy);
      if(!ray) return;
      const dy = ray.direction.y;
      if(Math.abs(dy) < 1e-4) return;
      const t = (st.planeY - ray.origin.y) / dy;
      if(t < 0) return;
      const tx = Math.floor(ray.origin.x + ray.direction.x * t);
      const tz = Math.floor(ray.origin.z + ray.direction.z * t);
      const key = tx + ',' + st.planeY + ',' + tz;
      if(st.cells.has(key)) return;
      if(!canPlace(tx, st.planeY, tz)) return;
      st.cells.add(key);
      applyUserSet(tx, st.planeY, tz, BLOCK_ID[selectedOf()]);
    } else {
      const hit = pickVoxel(cx, cy);
      if(!hit) return;
      const key = hit.x + ',' + hit.y + ',' + hit.z;
      if(st.cells.has(key)) return;
      if(hit.y < MIN_EDIT_Y || hit.y > MAX_EDIT_Y) return;
      if(groundProtect && isProtectedGround(hit.x, hit.y, hit.z)){
        // 연속으로 쓸어도 땅은 안 파임 — 방해 안 되게 1.4초 토스트만 한 번
        const nowG = performance.now();
        if(nowG - lastGroundToast > 1400){ lastGroundToast = nowG; showToast("🛡️ 땅 보호 중! 호수 팔 땐 '땅 파기'를 켜세요", 1400); }
        return;
      }
      st.cells.add(key);
      applyUserSet(hit.x, hit.y, hit.z, 0);
    }
    const now = performance.now();
    if(now - lastPaintSfx > 55){ lastPaintSfx = now; sfx(st.tool === 'place' ? 'place' : 'break'); }
    hlDirty = true;
  } catch(err){}
}
function endPaintStroke(){
  const st = paintStroke;
  paintStroke = null;
  if(!st) return;
  let n = 0;
  for(let i = undoStack.length - 1; i >= 0; i--){ if(undoStack[i] && undoStack[i].stroke === st) n++; else break; }
  if(n > 1){
    const items = undoStack.splice(undoStack.length - n, n);
    for(const it of items) delete it.stroke;
    undoStack.push({ group: items });
  } else if(n === 1){
    delete undoStack[undoStack.length - 1].stroke;
  }
  updateUndoBtn();
}


function computeHighlight(){
  let cx, cy;
  if(lastPointer){ cx = lastPointer.x; cy = lastPointer.y; }
  else {
    const rect = canvas.getBoundingClientRect();
    cx = rect.left + rect.width * 0.5;
    cy = rect.top + rect.height * 0.44;
  }
  const hit = pickVoxel(cx, cy);
  if(!hit){ setHighlight(null, false, tool); return; }
  if(tool === 'place'){
    const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
    const valid = inGrid(tx, tz) && ty >= MIN_EDIT_Y && ty <= MAX_EDIT_Y && !getB(tx, ty, tz) && !(cutaway && ty > cutY);
    setHighlight({ x: tx, y: ty, z: tz }, valid, 'place');
  } else if(tool === 'scale'){
    const nm = getB(hit.x, hit.y, hit.z);
    const okay = !!nm && isScalable(BLOCKS[nm]);
    setHighlight({ x: hit.x, y: hit.y, z: hit.z }, okay, 'scale');
  } else {
    const prot = groundProtect && isProtectedGround(hit.x, hit.y, hit.z);
    const valid = hit.y >= MIN_EDIT_Y && hit.y <= MAX_EDIT_Y && !prot;
    setHighlight({ x: hit.x, y: hit.y, z: hit.z }, valid, 'break');
  }
}

/* ---- gesture handling ---- */
const ptrs = new Map();
let dragMoved = false;
let dragMulti = false;
let twoSnap = null;

function snapTwo(){
  const arr = [...ptrs.values()];
  const a = arr[0], b = arr[1];
  return { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  try { canvas.setPointerCapture(e.pointerId); } catch(err){}
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), button: e.button, type: e.pointerType });
  if(ptrs.size === 1){
    dragMoved = false; dragMulti = false;
    // 터치로 누른 순간에도 그 자리의 고스트 미리보기를 띄운다 (손을 떼면 그 자리에 놓임)
    if(!(e.pointerType === 'mouse' && e.button !== 0)){ lastPointer = { x: e.clientX, y: e.clientY }; hlDirty = true; }
  } else {
    dragMoved = true; dragMulti = true;
    twoSnap = snapTwo();
  }
  if(ptrs.size === 1 && paintMode && !(e.pointerType === 'mouse' && e.button !== 0)){
    const st = beginPaintStroke(e.clientX, e.clientY, e.pointerId);
    if(st){ paintStroke = st; paintStrokeApply(st, e.clientX, e.clientY); dragMoved = true; }
  } else if(ptrs.size >= 2 && paintStroke){
    endPaintStroke();
  }
  hideHint();
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if(!p){
    if(e.pointerType === 'mouse'){ lastPointer = { x: e.clientX, y: e.clientY }; hlDirty = true; }
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  const movedTotal = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
  if(movedTotal > 7) dragMoved = true;
  if(ptrs.size === 1){
    if(paintStroke && paintStroke.id === e.pointerId){
      paintStrokeApply(paintStroke, e.clientX, e.clientY);
      lastPointer = { x: e.clientX, y: e.clientY };
      hlDirty = true;
      return;
    }
    if(movedTotal <= 7) return;
    if(p.type === 'mouse' && p.button === 2) panBy(dx, dy);
    else {
      az -= dx * 0.0056;
      el = clamp(el + dy * 0.0046, 0.16, 1.22);
    }
    updateCamera();
  } else if(ptrs.size >= 2){
    const s = snapTwo();
    if(twoSnap){
      const prevD = Math.hypot(twoSnap.a.x - twoSnap.b.x, twoSnap.a.y - twoSnap.b.y);
      const curD = Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y);
      if(prevD > 8 && curD > 8) setDist(dist * (prevD / curD));
      panBy(s.cx - twoSnap.cx, s.cy - twoSnap.cy);
    }
    twoSnap = s;
    updateCamera();
  }
  lastPointer = { x: e.clientX, y: e.clientY };
});
function endPointer(e){
  const p = ptrs.get(e.pointerId);
  if(!p) return;
  ptrs.delete(e.pointerId);
  if(ptrs.size < 2) twoSnap = null;
  if(ptrs.size === 0){
    const dt = performance.now() - p.t;
    const movedTotal = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    const isTap = e.type === 'pointerup' && !dragMulti && !dragMoved && movedTotal <= 7 && dt < 520 && !(p.type === 'mouse' && p.button !== 0);
    const wasPaint = !!(paintStroke && paintStroke.id === e.pointerId);
    if(wasPaint) endPaintStroke();
    lastPointer = { x: e.clientX, y: e.clientY };
    if(isTap && !wasPaint) onTap(e.clientX, e.clientY);
    hlDirty = true;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', e => { if(e.pointerType === 'mouse'){ lastPointer = null; hlDirty = true; } });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  setDist(dist * Math.exp(e.deltaY * 0.0012));
  updateCamera();
}, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

function canPlace(x, y, z){
  return inGrid(x, z) && y >= MIN_EDIT_Y && y <= MAX_EDIT_Y && !getB(x, y, z) && !(cutaway && y > cutY);
}
/* ---- 📏 크기 도구: 이미 놓은 가구·건물·주민을 톡 누를 때마다 0.7× → 1× → 2× → 3× → 4× → 6× 순환 ---- */
function applyScaleToCell(x, y, z, nextScale, silent){
  if(!inGrid(x, z) || y < MIN_EDIT_Y || y > MAX_EDIT_Y) return false;
  const key = K(x, y, z);
  const name = world.get(key);
  const def = name ? BLOCKS[name] : null;
  if(!isScalable(def)) return false;
  const prevScale = getScale(x, y, z);
  const ns = normScale(nextScale);
  if(prevScale === ns) return true;
  setScaleOverride(x, y, z, ns);
  const rot = getRot(x, y, z);
  undoStack.push({ x, y, z, prev: BLOCK_ID[name], next: BLOCK_ID[name], prevRot: rot, nextRot: rot, prevScale, nextScale: ns });
  if(undoStack.length > 2400) undoStack.shift();
  rebuildAround(x, z);
  refreshWorldFx();
  scheduleSave();
  updateUndoBtn();
  hlDirty = true;
  if(!silent) sfx('scale');
  return true;
}
function scaleTap(cx, cy){
  const hit = pickVoxel(cx, cy);
  let hx = hit ? hit.x : 0, hy = hit ? hit.y : 0, hz = hit ? hit.z : 0;
  let name = hit ? getB(hx, hy, hz) : null;
  // 움직이는 미니미·자동차(보행 중이라 칸 중심과 다를 수 있음)는 원래 놓인 칸 기준으로 크기를 바꾼다
  const ag = cityPickAgent(cx, cy);
  if(ag && ag.type !== 'light'){
    const kd = DK(ag.agent.k);
    const nm = getB(kd[0], kd[1], kd[2]);
    if(nm && isScalable(BLOCKS[nm])){ hx = kd[0]; hy = kd[1]; hz = kd[2]; name = nm; }
  }
  if(!name) return;
  const def = BLOCKS[name];
  if(!isScalable(def)){
    sfx('nope'); highlightInvalid();
    showToast('📏 이 블록은 크기를 바꿀 수 없어요');
    return;
  }
  const cur = getScale(hx, hy, hz);
  const next = nextScaleOf(cur);
  applyScaleToCell(hx, hy, hz, next);
  showToast('📏 ' + def.label + ' → ' + fmtScale(next) + ' (' + SCALE_WORDS[next] + ')');
}
function onTap(cx, cy){
  // 📏 크기 도구: 놓인 가구·소품을 톡 누르면 크기가 순환해요
  if(tool === 'scale' && !paintMode){
    scaleTap(cx, cy);
    hlDirty = true;
    return;
  }
  // 움직이는 미니미·자동차를 직접 콕! (놓기: 인사·빵빵 / 부수기: 치우기)
  if(!paintMode){
    const ag = cityPickAgent(cx, cy);
    if(ag){
      if(tool === 'place'){
        if(ag.type === 'light') cityAdvanceLight(ag.agent.x, ag.agent.y, ag.agent.z);
        else if(ag.type === 'mini') cityGreetMiniAgent(ag.agent);
        else cityHonkCarAgent(ag.agent);
      } else {
        const kd = ag.type === 'light' ? [ag.agent.x, ag.agent.y, ag.agent.z] : DK(ag.agent.k);
        if(groundProtect && kd[1] <= 0){
          sfx('nope'); highlightInvalid();
          showToast("🛡️ 땅 보호 중! 호수 팔 땐 '땅 파기'를 켜세요", 1400);
          return;
        }
        if(kd[1] >= MIN_EDIT_Y && kd[1] <= MAX_EDIT_Y){
          applyUserSet(kd[0], kd[1], kd[2], 0);
          sfx('break');
        }
      }
      hlDirty = true;
      return;
    }
  }
  const hit = pickVoxel(cx, cy);
  if(!hit) return;
  if(tool === 'place'){
    // 문·창문은 톡 누르면 새 블록을 쌓지 않고 여닫기! (연속 드래그 ON일 때는 기존 칠하기 우선)
    if(!paintMode){
      const cur = getB(hit.x, hit.y, hit.z);
      if(cur && isOpenableName(cur)){
        toggleOpenable(hit.x, hit.y, hit.z);
        hlDirty = true;
        return;
      }
      // 🏙️ 신호등은 톡 누르면 즉시 다음 불빛으로 · 미니미는 인사 · 자동차는 빵빵!
      if(cur === 'traffic_light'){ cityAdvanceLight(hit.x, hit.y, hit.z); return; }
      if(cur && CITY_MINI_KEYS[cur]){ cityGreetMini(hit.x, hit.y, hit.z); return; }
      if(cur && CITY_CAR_KEYS[cur]){ cityHonkCar(hit.x, hit.y, hit.z); return; }
    }
    const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
    if(!canPlace(tx, ty, tz)){ sfx('nope'); highlightInvalid(); return; }
    const id = BLOCK_ID[selectedOf()];
    applyUserSet(tx, ty, tz, id);
    sfx('place');
  } else {
    if(hit.y < MIN_EDIT_Y || hit.y > MAX_EDIT_Y){ sfx('nope'); highlightInvalid(); return; }
    if(groundProtect && isProtectedGround(hit.x, hit.y, hit.z)){
      sfx('nope'); highlightInvalid();
      showToast("🛡️ 땅 보호 중! 호수 팔 땐 '땅 파기'를 켜세요", 1400);
      return;
    }
    applyUserSet(hit.x, hit.y, hit.z, 0);
    sfx('break');
  }
  hlDirty = true;
}
function highlightInvalid(){
  if(hlCell) setHighlight(hlCell, false, tool);
}

/* ============================================================
   Editing, undo, save
============================================================ */
const undoStack = [];
const btnUndo = document.getElementById('btnUndo');
function updateUndoBtn(){ btnUndo.disabled = undoStack.length === 0; }

function baseIdAt(x, y, z){
  if(x < GX0 || x > GX1 || z < GZ0 || z > GZ1 || y < KY0 || y > KY1) return 0;
  const n = baseWorld.get(K(x, y, z));
  return n ? BLOCK_ID[n] : 0;
}
function applyUserSet(x, y, z, id, rot, strokeTok, skipRebuild, scaleArg){
  if(!inGrid(x, z) || y < MIN_EDIT_Y || y > MAX_EDIT_Y) return;
  const key = K(x, y, z);
  const prevName = world.get(key);
  const prevId = prevName ? BLOCK_ID[prevName] : 0;
  const prevRot = prevId ? getRot(x, y, z) : 0;
  const prevScale = prevId ? getScale(x, y, z) : 1;
  let nextRot = 0, nextScale = 1;
  if(id !== 0){
    const nd = BLOCKS[ID2KEY[id]];
    if(rot === undefined || rot === null) nextRot = (nd && nd.kind === 'item') ? placeRot : 0;
    else nextRot = rot & 3;
    if(nd && isScalable(nd)){
      nextScale = (scaleArg !== undefined && scaleArg !== null) ? normScale(scaleArg) : normScale(placeScale);
    }
  }
  if(prevId === id && prevRot === nextRot && prevScale === nextScale) return;
  const placedName = id === 0 ? null : ID2KEY[id];
  if(prevName !== placedName) openCells.delete(key);   // 문·창문이 바뀌거나 부서지면 열림 상태 초기화
  setWorldCell(x, y, z, placedName);
  if(id === 0){
    rotOverrides.delete(key);
    scaleOverrides.delete(key);
  } else {
    const baseR = baseRots.get(key) || 0;
    if(nextRot === baseR) rotOverrides.delete(key); else rotOverrides.set(key, nextRot);
    if(nextScale === 1) scaleOverrides.delete(key); else scaleOverrides.set(key, nextScale);
  }
  undoStack.push({ x, y, z, prev: prevId, next: id, prevRot, nextRot, prevScale, nextScale, stroke: strokeTok !== undefined ? strokeTok : paintStroke });
  if(undoStack.length > 2400) undoStack.shift();
  const baseId = baseIdAt(x, y, z);
  if(id === baseId) overrides.delete(key); else overrides.set(key, id);
  if(!skipRebuild) rebuildAround(x, z);
  const name = id === 0 ? prevName : ID2KEY[id];
  if(isOpenableName(name) || isOpenableName(prevName)) syncOpenables();
  const ndef = name ? BLOCKS[name] : null;
  if(name === 'lantern' || (ndef && ndef.light) || (x === 5 && z === 0 && y >= 11) || cityIsName(name) || cityIsName(prevName) || (MEGA && MEGA.anim && (MEGA.anim.has(name) || (prevName && MEGA.anim.has(prevName))))) refreshWorldFx();
  if(name === 'rail_straight' || name === 'rail_curve' || (prevName === 'rail_straight' || prevName === 'rail_curve')) rebuildTrainPath(true);
  if(COASTER_RAILS[name] || COASTER_RAILS[prevName]) rebuildCoasterPath(true);
  scheduleSave();
  updateUndoBtn();
}
function undo(){
  const a = undoStack.pop();
  if(!a) return;
  if(a.group){
    const gChunks = new Set();
    for(let i = a.group.length - 1; i >= 0; i--){
      const it = a.group[i];
      const k2 = K(it.x, it.y, it.z);
      const prevPlaced = it.prev === 0 ? null : ID2KEY[it.prev];
      if(world.get(k2) !== prevPlaced) openCells.delete(k2);
      setWorldCell(it.x, it.y, it.z, prevPlaced);
      const b2 = baseIdAt(it.x, it.y, it.z);
      if(it.prev === b2) overrides.delete(k2); else overrides.set(k2, it.prev);
      if(it.prev === 0) rotOverrides.delete(k2);
      else {
        const br = baseRots.get(k2) || 0;
        if((it.prevRot || 0) === br) rotOverrides.delete(k2); else rotOverrides.set(k2, it.prevRot || 0);
      }
      if(it.prev === 0) scaleOverrides.delete(k2);
      else {
        const ps = normScale(it.prevScale || 1);
        if(ps === 1) scaleOverrides.delete(k2); else scaleOverrides.set(k2, ps);
      }
      for(const ci of chunksAroundList(it.x, it.z)) gChunks.add(ci);
    }
    rebuildChunkList(gChunks);
    refreshWorldFx();
    rebuildTrainPath(true);
    rebuildCoasterPath(true);
    scheduleSave();
    updateUndoBtn();
    sfx('undo');
    hlDirty = true;
    return;
  }
  const key = K(a.x, a.y, a.z);
  const prevName = world.get(key);
  const prevPlaced = a.prev === 0 ? null : ID2KEY[a.prev];
  if(prevName !== prevPlaced) openCells.delete(key);
  setWorldCell(a.x, a.y, a.z, prevPlaced);
  const baseId = baseIdAt(a.x, a.y, a.z);
  if(a.prev === baseId) overrides.delete(key); else overrides.set(key, a.prev);
  if(a.prev === 0){
    rotOverrides.delete(key);
    scaleOverrides.delete(key);
  } else {
    const br = baseRots.get(key) || 0;
    if((a.prevRot || 0) === br) rotOverrides.delete(key); else rotOverrides.set(key, a.prevRot || 0);
    const ps = normScale(a.prevScale || 1);
    if(ps === 1) scaleOverrides.delete(key); else scaleOverrides.set(key, ps);
  }
  rebuildAround(a.x, a.z);
  refreshWorldFx();
  rebuildTrainPath(true);
  rebuildCoasterPath(true);
  scheduleSave();
  updateUndoBtn();
  sfx('undo');
  hlDirty = true;
}
function rotateCell(x, y, z){
  if(!inGrid(x, z) || y < MIN_EDIT_Y || y > MAX_EDIT_Y) return;
  const n = getB(x, y, z);
  if(!n) return;
  const def = BLOCKS[n];
  if(!isRotatable(def)){ showToast('↻ 이 블록은 돌려도 모양이 같아요'); return; }
  const key = K(x, y, z);
  const prevRot = getRot(x, y, z);
  const nextRot = (prevRot + 1) & 3;
  const br = baseRots.get(key) || 0;
  if(nextRot === br) rotOverrides.delete(key); else rotOverrides.set(key, nextRot);
  undoStack.push({ x, y, z, prev: BLOCK_ID[n], next: BLOCK_ID[n], prevRot, nextRot, prevScale: getScale(x, y, z), nextScale: getScale(x, y, z) });
  if(undoStack.length > 60) undoStack.shift();
  rebuildAround(x, z);
  if(n === 'lantern' || (def && def.light) || cityIsName(n) || (MEGA && MEGA.anim && MEGA.anim.has(n))) refreshWorldFx();
  if(isOpenableName(n)) syncOpenables();
  if(n === 'rail_straight' || n === 'rail_curve') rebuildTrainPath(true);
  if(COASTER_RAILS[n]) rebuildCoasterPath(true);
  scheduleSave();
  updateUndoBtn();
  sfx('ui');
  hlDirty = true;
  showToast('↻ ' + def.label + ' 회전 ' + (nextRot * 90) + '°');
}

const WORLD_KEY = 'vhb_world_v2';
const LEGACY_WORLD_KEY = 'vhb_world_v1';
const PREFS_KEY = 'vhb_prefs_v1';
/* ---- 3칸 집 슬롯 저장 ----
   vhb_slot_1 / vhb_slot_2 / vhb_slot_3 : 슬롯별 집 저장값 (형식은 기존 vhb_world_v2 와 같고 savedAt·blocks 만 더함)
   vhb_slots_v1  : { v:1, active:1|2|3 } 지금 열려 있는 슬롯
   vhb_world_v2  : 지금 열려 있는 슬롯의 미러 — 첫 방문에는 이 값이 1번 집으로 100% 그대로 승계된다
   vhb_world_backup : 새 땅·기본 집·샘플 마을로 덮어쓰기 직전 자동 백업 1칸 */
const SLOTS_META_KEY = 'vhb_slots_v1';
const BACKUP_KEY = 'vhb_world_backup';
const SLOT_NUMS = [1, 2, 3];
const SLOT_KEY = n => 'vhb_slot_' + n;
let activeSlot = 1;
let worldReady = false;      // boot 에서 저장된 집을 다 읽은 뒤에만 종료 저장을 한다
let saveTimer = null;
function scheduleSave(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 180);
}
function countHouseBlocks(){
  // 지상(y>=1)에 쌓인 블록 수 — 바닥 흙·잔디는 세지 않는다
  let n = 0;
  for(const k of world.keys()){ if(((k & 31) + KY0) >= 1) n++; }
  return n;
}
function buildPayload(){
  const cells = {};
  for(const [k, v] of overrides){ const [x, y, z] = DK(k); cells[keyStr(x, y, z)] = v; }
  const rots = {};
  for(const [k, v] of rotOverrides){
    if(!world.has(k)) continue;
    const br = baseRots.get(k) || 0;
    if(v === br) continue;
    const [x, y, z] = DK(k); rots[keyStr(x, y, z)] = v;
  }
  const open = {};
  for(const k of openCells){
    if(!world.has(k)) continue;
    const [x, y, z] = DK(k); open[keyStr(x, y, z)] = 1;
  }
  const scales = {};
  for(const [k, v] of scaleOverrides){
    if(!world.has(k)) continue;
    const sc = normScale(v);
    if(sc === 1) continue;
    const [x, y, z] = DK(k); scales[keyStr(x, y, z)] = sc;
  }
  const payload = { v: 2, preset, size: 64, cells, rots, savedAt: Date.now(), blocks: countHouseBlocks() };
  if(Object.keys(open).length) payload.open = open;   // 여닫는 문·창문 상태 (기존 구조에 선택 필드만 더함)
  if(Object.keys(scales).length) payload.scales = scales;   // 📏 가구 크기 (기본 1은 저장하지 않음 · 예전 저장에는 이 필드가 없어도 1로 읽음)
  return payload;
}
function saveSlotsMeta(){
  try { localStorage.setItem(SLOTS_META_KEY, JSON.stringify({ v: 1, active: activeSlot })); } catch(err){}
}
function saveNow(){
  clearTimeout(saveTimer); saveTimer = null;
  try {
    const js = JSON.stringify(buildPayload());
    localStorage.setItem(SLOT_KEY(activeSlot), js);
    localStorage.setItem(WORLD_KEY, js);   // 예전 버전 호환 미러
    saveSlotsMeta();
  } catch(err){}
}
function readSlotPayload(n){
  try {
    const raw = localStorage.getItem(SLOT_KEY(n));
    if(!raw) return null;
    const d = JSON.parse(raw);
    return (d && d.v === 2) ? d : null;
  } catch(err){ return null; }
}
function readBackup(){
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    if(!raw) return null;
    const d = JSON.parse(raw);
    return (d && d.v === 2) ? d : null;
  } catch(err){ return null; }
}
function ensureSlotsMeta(){
  let meta = null;
  try { meta = JSON.parse(localStorage.getItem(SLOTS_META_KEY) || 'null'); } catch(err){}
  if(meta && meta.v === 1 && meta.active >= 1 && meta.active <= 3) return meta;
  // 첫 방문(슬롯 정보 없음): 기존 vhb_world_v2 집을 1번 집으로 100% 그대로 승계
  try {
    if(!localStorage.getItem(SLOT_KEY(1))){
      const raw = localStorage.getItem(WORLD_KEY);
      if(raw){
        localStorage.setItem(SLOT_KEY(1), raw);
      } else {
        // old 24×24 save (vhb_world_v1): same block ids and coordinates, so it lands cleanly in the 64×64 world
        const leg = localStorage.getItem(LEGACY_WORLD_KEY);
        if(leg){
          const d = JSON.parse(leg);
          if(d && d.v === 1 && d.cells){
            localStorage.setItem(SLOT_KEY(1), JSON.stringify({ v: 2, preset: d.preset === 'flat' ? 'flat' : 'starter', cells: d.cells, size: 64, migrated: true }));
          }
        }
      }
    }
  } catch(err){}
  meta = { v: 1, active: 1 };
  try { localStorage.setItem(SLOTS_META_KEY, JSON.stringify(meta)); } catch(err){}
  return meta;
}
function applyPayloadToWorld(d){
  preset = d ? (d.preset === 'village' ? 'village' : (d.preset === 'flat' ? 'flat' : 'starter')) : 'flat';
  buildBase(preset);
  world = new Map(baseWorld);
  overrides.clear();
  rotOverrides.clear();
  scaleOverrides.clear();
  openCells.clear();
  indexChunks();
  if(d && d.cells){
    for(const k in d.cells){
      const id = d.cells[k] | 0;
      const a = k.indexOf(','), b = k.indexOf(',', a + 1);
      const x = +k.slice(0, a), y = +k.slice(a + 1, b), z = +k.slice(b + 1);
      if(!inGrid(x, z) || y < KY0 || y > KY1) continue;
      if(id !== 0 && !ID2KEY[id]) continue;
      overrides.set(K(x, y, z), id);
      setWorldCell(x, y, z, id === 0 ? null : ID2KEY[id]);
    }
  }
  if(d && d.rots){
    for(const k in d.rots){
      const rot = d.rots[k] | 0;
      const a = k.indexOf(','), b = k.indexOf(',', a + 1);
      const x = +k.slice(0, a), y = +k.slice(a + 1, b), z = +k.slice(b + 1);
      if(!inGrid(x, z) || y < KY0 || y > KY1) continue;
      const kk = K(x, y, z);
      if(!world.has(kk)) continue;
      const br = baseRots.get(kk) || 0;
      if(rot === br) rotOverrides.delete(kk); else rotOverrides.set(kk, rot & 3);
    }
  }
  if(d && d.scales){
    for(const k in d.scales){
      const sc = +d.scales[k];
      if(!(sc > 0)) continue;
      const a = k.indexOf(','), b = k.indexOf(',', a + 1);
      const x = +k.slice(0, a), y = +k.slice(a + 1, b), z = +k.slice(b + 1);
      if(!inGrid(x, z) || y < KY0 || y > KY1) continue;
      const kk = K(x, y, z);
      if(!world.has(kk)) continue;
      if(!isScalable(BLOCKS[world.get(kk)])) continue;
      const ns = normScale(sc);
      if(ns === 1) scaleOverrides.delete(kk); else scaleOverrides.set(kk, ns);
    }
  }
  if(d && d.open){
    for(const k in d.open){
      if(!d.open[k]) continue;
      const a = k.indexOf(','), b = k.indexOf(',', a + 1);
      const x = +k.slice(0, a), y = +k.slice(a + 1, b), z = +k.slice(b + 1);
      if(!inGrid(x, z) || y < KY0 || y > KY1) continue;
      const kk = K(x, y, z);
      if(world.has(kk) && isOpenableName(world.get(kk))) openCells.add(kk);
    }
  }
  undoStack.length = 0;
  updateUndoBtn();
}
function afterLoadWorld(){
  rebuildAll();
  refreshWorldFx();
  resetCamera(preset);
  trainState.running = prefs.train !== false;
  if(preset === 'village') trainState.running = true;
  ensureTrainObjects();
  rebuildTrainPath(false);
  rebuildCoasterPath(false);
  hlDirty = true;
}
function loadSlotWorld(n){
  const d = readSlotPayload(n);
  applyPayloadToWorld(d);
  afterLoadWorld();
  return d;
}

/* ---- 뒤로가기·홈·탭 닫기·앱 전환 순간 즉시 저장 (180ms 디바운스가 남아 있어도 마지막 블록까지) ---- */
function flushSaveOnExit(){
  if(!worldReady) return;
  try { saveNow(); } catch(err){}
}
window.addEventListener('pagehide', flushSaveOnExit);
window.addEventListener('beforeunload', flushSaveOnExit);
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') flushSaveOnExit(); });
const prefs = {
  time: 'day', sound: true, cutaway: false, cutY: 4,
  category: 'build',
  selected: { build: 'oak_plank', living: 'round_sofa', kitchen: 'round_table', garden: 'sakura', special: 'rail_straight', city: 'road_straight' },
  train: true
};
function loadPrefs(){
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if(!raw) return;
    const d = JSON.parse(raw);
    if(!d) return;
    if(TIME_MODES[d.time]) prefs.time = d.time;
    if(typeof d.sound === 'boolean') prefs.sound = d.sound;
    if(typeof d.cutaway === 'boolean') prefs.cutaway = d.cutaway;
    if(typeof d.cutY === 'number') prefs.cutY = clamp(d.cutY | 0, 1, MAX_EDIT_Y);
    if(typeof d.train === 'boolean') prefs.train = d.train;
    if(d.placeScale !== undefined && d.placeScale !== null) placeScale = normScale(d.placeScale);
    if(CATS.includes(d.category)) prefs.category = d.category;
    else if(d.category === 'furn') prefs.category = 'living';
    else if(d.category === 'garden') prefs.category = 'garden';
    if(d.selected && typeof d.selected === 'object'){
      for(const c in d.selected){
        const key = d.selected[c];
        const def = BLOCKS[key];
        if(def && def.cat !== 'hidden' && CATS.includes(def.cat)) prefs.selected[def.cat] = key;
      }
    }
  } catch(err){}
}
function savePrefs(){
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      time: timeMode, sound: prefs.sound, cutaway, cutY,
      category: category, selected: { ...selected }, placeScale: placeScale,
      train: (typeof trainState !== 'undefined' && trainState) ? trainState.running : prefs.train
    }));
  } catch(err){}
}

/* ============================================================
   Sound (tiny synthesized pops & clacks)
============================================================ */
let actx = null;
function getAudio(){
  if(!prefs.sound) return null;
  if(!actx){
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return null;
    try { actx = new AC(); } catch(err){ return null; }
  }
  if(actx.state === 'suspended'){ try { actx.resume(); } catch(err){} }
  return actx;
}
function tone(f0, f1, dur, type, vol, delay){
  const ctx = getAudio(); if(!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type || 'triangle';
  o.frequency.setValueAtTime(f0, t0);
  if(f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
function noiseBurst(dur, vol, freq, delay){
  const ctx = getAudio(); if(!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for(let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = freq; flt.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt); flt.connect(g); g.connect(ctx.destination);
  src.start(t0);
}
function sfx(kind){
  if(!prefs.sound) return;
  if(kind === 'place'){
    tone(420, 760, 0.085, 'triangle', 0.15);
    noiseBurst(0.028, 0.06, 2400);
  } else if(kind === 'break'){
    tone(210, 90, 0.10, 'square', 0.09);
    noiseBurst(0.075, 0.14, 1100);
  } else if(kind === 'undo'){
    tone(620, 380, 0.10, 'sine', 0.10);
  } else if(kind === 'nope'){
    tone(190, 150, 0.09, 'sine', 0.09);
  } else if(kind === 'doorOpen'){
    // 끼이익… 찰칵!
    tone(300, 520, 0.20, 'sawtooth', 0.045);
    tone(520, 470, 0.14, 'triangle', 0.06, 0.16);
    noiseBurst(0.05, 0.10, 1900, 0.30);
    tone(1400, 900, 0.035, 'square', 0.045, 0.31);
  } else if(kind === 'doorClose'){
    // 쿵… 찰칵
    noiseBurst(0.045, 0.10, 1500);
    tone(260, 130, 0.11, 'triangle', 0.13, 0.02);
    tone(1200, 760, 0.03, 'square', 0.04, 0.06);
  } else if(kind === 'slideOpen'){
    // 스르륵…
    noiseBurst(0.16, 0.07, 900);
    tone(340, 470, 0.13, 'sine', 0.05);
  } else if(kind === 'slideClose'){
    // 쓱… 툭
    noiseBurst(0.12, 0.08, 700);
    tone(300, 180, 0.10, 'sine', 0.09, 0.08);
  } else if(kind === 'windowOpen'){
    // 탁!
    noiseBurst(0.035, 0.12, 2600);
    tone(980, 640, 0.08, 'triangle', 0.13);
    tone(1500, 1100, 0.05, 'sine', 0.05, 0.06);
  } else if(kind === 'windowClose'){
    // 톡!
    noiseBurst(0.03, 0.11, 1700);
    tone(760, 420, 0.08, 'triangle', 0.12);
  } else if(kind === 'magic'){
    // 반짝반짝 지붕 마법
    [660, 880, 1100, 1320].forEach((f, i) => tone(f, f * 1.02, 0.12, 'triangle', 0.09, i * 0.06));
    noiseBurst(0.35, 0.035, 5200, 0.05);
  } else if(kind === 'roofNope'){
    tone(300, 240, 0.12, 'sine', 0.09);
  } else if(kind === 'scale'){
    // 📏 크기 뿅 — 올라가는 두 음
    tone(560, 780, 0.08, 'sine', 0.11);
    tone(780, 1080, 0.09, 'sine', 0.07, 0.065);
  } else if(kind === 'honk'){
    // 🚚 빵빵! (이사 트럭)
    tone(392, 392, 0.15, 'square', 0.07);
    tone(494, 494, 0.15, 'square', 0.04);
    tone(392, 392, 0.2, 'square', 0.07, 0.24);
    tone(494, 494, 0.2, 'square', 0.04, 0.24);
  } else if(kind === 'movein'){
    // 🎉 새 이웃 합류 — 반짝이는 아르페지오
    [660, 880, 1100, 1320].forEach((f, i) => tone(f, f * 1.03, 0.14, 'triangle', 0.09, i * 0.075));
    noiseBurst(0.3, 0.035, 5200, 0.05);
  } else if(kind === 'levelup'){
    // 🎉 마을 레벨업 — 반짝반짝 상승 아르페지오
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.2, 'triangle', 0.08, i * 0.085));
    noiseBurst(0.3, 0.03, 6000, 0.1);
  } else if(kind === 'siren'){
    // 🚒 삐뽀삐뽀 (아주 작게)
    tone(620, 860, 0.24, 'triangle', 0.028); tone(860, 620, 0.24, 'triangle', 0.028, 0.26);
    tone(620, 860, 0.24, 'triangle', 0.028, 0.52); tone(860, 620, 0.24, 'triangle', 0.028, 0.78);
  } else {
    tone(820, 820, 0.045, 'sine', 0.075);
  }
}

/* ============================================================
   UI — icons drawn on 2D canvas
============================================================ */
function drawCubeIcon(cv, def){
  const S = cv.width;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, S, S);
  g.imageSmoothingEnabled = false;
  const topTile = tileCanvases[def.top || def.all];
  const sideTile = tileCanvases[def.side || def.all];
  const isHalf = def.kind === 'half';
  const w = S * 0.40, h = S * 0.20, H = S * (isHalf ? 0.25 : 0.50);
  const cx = S * 0.5, topY = S * (isHalf ? 0.305 : 0.055);
  const Tt = [cx, topY], R = [cx + w, topY + h], B = [cx, topY + 2 * h], L = [cx - w, topY + h];
  const face = (origin, ux, uy, tile, shade) => {
    g.save();
    g.setTransform(ux[0] / TILE, ux[1] / TILE, uy[0] / TILE, uy[1] / TILE, origin[0], origin[1]);
    g.drawImage(tile, 0, 0);
    g.restore();
    g.save();
    g.beginPath();
    g.moveTo(origin[0], origin[1]);
    g.lineTo(origin[0] + ux[0], origin[1] + ux[1]);
    g.lineTo(origin[0] + ux[0] + uy[0], origin[1] + ux[1] + uy[1]);
    g.lineTo(origin[0] + uy[0], origin[1] + uy[1]);
    g.closePath();
    g.fillStyle = shade;
    g.fill();
    g.restore();
  };
  face(L, [w, -h], [w, h], topTile, 'rgba(255,255,255,0.10)');
  face(L, [B[0] - L[0], B[1] - L[1]], [0, H], sideTile, 'rgba(0,0,0,0.26)');
  face(B, [R[0] - B[0], R[1] - B[1]], [0, H], sideTile, 'rgba(0,0,0,0.10)');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.38)';
  g.lineWidth = S * 0.03;
  g.beginPath();
  g.moveTo(Tt[0], Tt[1]); g.lineTo(R[0], R[1]); g.lineTo(R[0], R[1] + H);
  g.lineTo(B[0], B[1] + H); g.lineTo(L[0], L[1] + H); g.lineTo(L[0], L[1]); g.closePath();
  g.stroke();
  g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(B[0], B[1]); g.lineTo(R[0], R[1]); g.stroke();
  g.beginPath(); g.moveTo(B[0], B[1]); g.lineTo(B[0], B[1] + H); g.stroke();
}

function shadeHex(hex, f){
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
function drawIsoBoxes(cv, boxes){
  const S = cv.width;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, S, S);
  const k = S * 0.40;
  const ox = S / 2, oy = S * 0.50;
  const P = (x, y, z) => [ox + (x - z) * 0.866 * k, oy + (x + z) * 0.5 * k - y * k];
  const sorted = boxes.slice().sort((A, Bb) => {
    const ca = (A[0] + A[3]) / 2 + (A[2] + A[5]) / 2;
    const cb = (Bb[0] + Bb[3]) / 2 + (Bb[2] + Bb[5]) / 2;
    if(Math.abs(ca - cb) > 0.001) return ca - cb;
    return (A[1] + A[4]) / 2 - (Bb[1] + Bb[4]) / 2;
  });
  const poly = (pts, fill) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for(let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = fill; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = Math.max(1, S * 0.014); g.lineJoin = 'round'; g.stroke();
  };
  g.lineJoin = 'round';
  for(const b of sorted){
    const [x0, y0, z0, x1, y1, z1, hex] = b;
    poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], shadeHex(hex, 1.0));
    poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], shadeHex(hex, 0.84));
    poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], shadeHex(hex, 0.68));
  }
}

/* ---- WebGL thumbnails for the 85 new round/sloped items ---- */
let iconR = null, iconScene = null, iconCam = null, iconMesh = null, iconMeshG = null, iconTried = false;
function initIconRenderer(){
  if(iconTried) return !!iconR;
  iconTried = true;
  try {
    if(!hasGL || !MEGA) return false;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    iconR = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    iconR.setPixelRatio(1); iconR.setSize(128, 128, false);
    iconR.setClearColor(0x000000, 0);
    iconR.outputColorSpace = T.SRGBColorSpace; iconR.toneMapping = T.NoToneMapping;
    iconScene = new T.Scene();
    iconScene.add(new T.HemisphereLight(0xffffff, 0xcbb9a6, 1.05));
    const d1 = new T.DirectionalLight(0xffffff, 1.5); d1.position.set(-2.2, 4, 3.2); iconScene.add(d1);
    const d2 = new T.DirectionalLight(0xffffff, 0.55); d2.position.set(2.5, 2, -2); iconScene.add(d2);
    iconCam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    iconMesh = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ vertexColors: true }));
    iconMeshG = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    iconScene.add(iconMesh); iconScene.add(iconMeshG);
    return true;
  } catch(err){ iconR = null; return false; }
}
const _iconCache = new Map();
function itemIconBitmap(key){
  if(_iconCache.has(key)) return _iconCache.get(key);
  let bmp = null;
  if(initIconRenderer()){
    try {
      const g = MEGA.geometry(key);
      const m = MEGA.get(key, 0);
      if(g){
        iconMesh.geometry = g;
        if(m && m.glow.idx.length){
          const bg = new T.BufferGeometry();
          bg.setAttribute('position', new T.Float32BufferAttribute(m.glow.pos, 3));
          bg.setAttribute('normal', new T.Float32BufferAttribute(m.glow.nor, 3));
          bg.setAttribute('color', new T.Float32BufferAttribute(m.glow.col, 3));
          bg.setIndex(new T.BufferAttribute(m.glow.idx, 1));
          iconMeshG.geometry.dispose();
          iconMeshG.geometry = bg;
          iconMeshG.visible = true;
        } else iconMeshG.visible = false;
        if(!g.boundingBox) g.computeBoundingBox();
        const bb = g.boundingBox;
        const c = new T.Vector3(); bb.getCenter(c);
        const sz = new T.Vector3(); bb.getSize(sz);
        const rad = Math.max(sz.x, sz.y, sz.z) * 0.62 + 0.05;
        const azI = Math.PI / 4, elI = 0.52;
        const dir = new T.Vector3(Math.sin(azI) * Math.cos(elI), Math.sin(elI), Math.cos(azI) * Math.cos(elI));
        iconCam.left = -rad; iconCam.right = rad; iconCam.top = rad; iconCam.bottom = -rad;
        iconCam.near = 0.1; iconCam.far = rad * 14 + 20;
        iconCam.position.copy(c).addScaledVector(dir, rad * 5 + 8);
        iconCam.lookAt(c); iconCam.updateProjectionMatrix();
        iconR.render(iconScene, iconCam);
        const b2 = document.createElement('canvas'); b2.width = b2.height = 96;
        const g2 = b2.getContext('2d');
        g2.drawImage(iconR.domElement, 0, 0, 96, 96);
        bmp = b2;
      }
    } catch(err){ bmp = null; }
  }
  _iconCache.set(key, bmp);
  return bmp;
}
function drawItemIcon(cv, def){
  const S = cv.width;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, S, S);
  const bmp = itemIconBitmap(def.key);
  if(bmp){ g.drawImage(bmp, 0, 0, S, S); return; }
  g.fillStyle = 'rgba(255,255,255,.28)';
  g.beginPath(); g.arc(S/2, S/2, S*0.34, 0, Math.PI*2); g.fill();
  g.fillStyle = '#fff';
  g.font = '700 ' + Math.round(S*0.34) + 'px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText((def.label || '?').slice(0, 1), S/2, S/2 + 1);
}

function drawBlockIcon(cv, def){
  if(def.kind === 'item'){ drawItemIcon(cv, def); return; }
  if(def.kind === 'model' && MODEL_BOXES[def.key]) drawIsoBoxes(cv, MODEL_BOXES[def.key]);
  else if(def.kind === 'fence') drawIsoBoxes(cv, FENCE_ICON_BOXES);
  else if(def.kind === 'slab') drawIsoBoxes(cv, SLAB_ICON_BOXES);
  else drawCubeIcon(cv, def);
}

/* ---- slots ---- */
const slotsEl = document.getElementById('slots');
const selNameEl = document.getElementById('selName');
const CATS = ['build', 'living', 'kitchen', 'garden', 'special', 'city'];
let category = 'build';
const selected = { build: 'oak_plank', living: 'round_sofa', kitchen: 'round_table', garden: 'sakura', special: 'rail_straight', city: 'road_straight' };
const selectedOf = () => selected[category];

function selNameText(def){
  let t = def ? def.label : '';
  if(def && isScalable(def) && placeScale !== 1) t += ' · ' + fmtScale(placeScale);
  if(placeRot) t += ' · 회전 ' + (placeRot * 90) + '°';
  return t;
}
function updateSelName(){
  const def = BLOCKS[selectedOf()];
  selNameEl.textContent = selNameText(def);
  selNameEl.classList.remove('pop');
  void selNameEl.offsetWidth;
  selNameEl.classList.add('pop');
  updateDockPill();
}
function renderSlots(){
  slotsEl.innerHTML = '';
  for(const def of BLOCKS_UI){
    if(def.cat !== category) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'slot' + (def.key === selected[category] ? ' selected' : '');
    b.dataset.key = def.key;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', def.label);
    b.setAttribute('aria-selected', def.key === selected[category] ? 'true' : 'false');
    b.title = def.label;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    drawBlockIcon(cv, def);
    b.appendChild(cv);
    b.addEventListener('click', () => selectBlock(def.key));
    slotsEl.appendChild(b);
  }
  const sel = slotsEl.querySelector('.slot.selected');
  if(sel && slotsEl.scrollWidth > slotsEl.clientWidth){
    const l = sel.offsetLeft - (slotsEl.clientWidth - sel.offsetWidth) / 2;
    slotsEl.scrollTo({ left: Math.max(0, l), behavior: 'smooth' });
  }
}
function selectBlock(key){
  const def = BLOCKS[key];
  if(!def || def.cat === 'hidden') return;
  selected[def.cat] = key;
  if(def.cat !== category){
    category = def.cat;
    syncTabs();
    renderSlots();
  } else {
    slotsEl.querySelectorAll('.slot').forEach(el => {
      const on = el.dataset.key === key;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  updateSelName();
  sfx('ui');
  savePrefs();
  hlDirty = true;
}
function syncTabs(){
  const tabsEl = document.getElementById('tabs');
  document.querySelectorAll('#tabs .tab').forEach(t => {
    const on = t.dataset.cat === category;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    if(on && tabsEl && tabsEl.clientWidth > 0){
      const l = t.offsetLeft - (tabsEl.clientWidth - t.offsetWidth) / 2;
      if(t.offsetLeft < tabsEl.scrollLeft || t.offsetLeft + t.offsetWidth > tabsEl.scrollLeft + tabsEl.clientWidth - 4){
        try { tabsEl.scrollTo({ left: Math.max(0, l), behavior: 'smooth' }); } catch(err){ tabsEl.scrollLeft = Math.max(0, l); }
      }
    }
  });
}
document.querySelectorAll('#tabs .tab').forEach(t => {
  t.addEventListener('click', () => {
    category = t.dataset.cat;
    syncTabs();
    renderSlots();
    updateSelNameSoft();
    sfx('ui');
    savePrefs();
    hlDirty = true;
  });
});
function updateSelNameSoft(){
  const def = BLOCKS[selected[category]];
  selNameEl.textContent = selNameText(def);
  updateDockPill();
}

/* ---- 📏 크기 버튼(0.7× / 1× / 2× / 3× / 4× / 6×) + 크기 바꾸기 도구 ---- */
const btnScaleTool = document.getElementById('btnScaleTool');
const scaleChipsEl = document.getElementById('scaleChips');
function syncScaleUI(){
  if(scaleChipsEl){
    scaleChipsEl.querySelectorAll('.scale-chip').forEach(b => {
      const on = normScale(+b.dataset.scale) === normScale(placeScale);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if(btnScaleTool){
    const on = tool === 'scale';
    btnScaleTool.classList.toggle('on', on);
    btnScaleTool.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnScaleTool.setAttribute('aria-label', on ? '크기 바꾸기 켜짐 · 놓인 가구를 콕 누르면 크기가 바뀌어요' : '크기 바꾸기');
    btnScaleTool.title = on ? '크기 바꾸기 켜짐 · 놓인 가구·건물·주민을 콕 누르면 0.7× → 1× → 2× → 3× → 4× → 6×' : '크기 바꾸기 (S) · 놓인 가구·건물·주민 크기 바꾸기';
  }
}
function setPlaceScale(s, silent){
  placeScale = normScale(s);
  syncScaleUI();
  updateSelNameSoft();
  hlDirty = true;
  savePrefs();
  if(!silent){
    sfx('ui');
    showToast('📏 다음에 놓는 가구 크기: ' + fmtScale(placeScale) + ' (' + SCALE_WORDS[placeScale] + ')');
  }
}
if(scaleChipsEl){
  scaleChipsEl.querySelectorAll('.scale-chip').forEach(b => {
    b.addEventListener('click', () => setPlaceScale(+b.dataset.scale));
  });
}

/* ---- tool buttons ---- */
const btnBuild = document.getElementById('btnBuild');
const btnBreak = document.getElementById('btnBreak');
const hintEl = document.getElementById('hint');
function setTool(t, silent){
  tool = t === 'break' ? 'break' : (t === 'scale' ? 'scale' : 'place');
  if(tool === 'scale' && paintMode) setPaintMode(false, true);
  btnBuild.classList.toggle('active', tool === 'place');
  btnBuild.classList.toggle('inactive', tool !== 'place');
  btnBreak.classList.toggle('active', tool === 'break');
  btnBreak.classList.toggle('inactive', tool !== 'break');
  btnBuild.setAttribute('aria-pressed', tool === 'place' ? 'true' : 'false');
  btnBreak.setAttribute('aria-pressed', tool === 'break' ? 'true' : 'false');
  hintEl.textContent = tool === 'place'
    ? '👆 한 손가락: 돌리기 · 두 손가락: 확대·이동 · 톡: 놓기! (문·창문 톡 = 열고 닫기)'
    : (tool === 'scale'
      ? '📏 크기를 바꿀 가구·건물·주민을 톡 누르면 0.7× → 1× → 2× → 3× → 4× → 6× 로 커지고 작아져요!'
      : (groundProtect ? '👆 한 손가락: 돌리기 · 두 손가락: 확대·이동 · 톡: 부수기! (🛡️ 땅은 안 파여요)' : '👆 한 손가락: 돌리기 · 두 손가락: 확대·이동 · 톡: 부수기! (🪣 땅도 파여요)'));
  syncScaleUI();
  hlDirty = true;
  if(!silent){
    sfx('ui');
    if(tool === 'scale') showToast('📏 크기 바꾸기! 놓인 가구·건물·주민을 콕 누르면 0.7× → 1× → 2× → 3× → 4× → 6× 로 변해요');
  }
}
btnBuild.addEventListener('click', () => setTool('place'));
btnBreak.addEventListener('click', () => setTool('break'));
if(btnScaleTool) btnScaleTool.addEventListener('click', () => setTool(tool === 'scale' ? 'place' : 'scale'));

/* ---- 🛡️ 땅 보호 ON / 🪣 땅 파기 토글 (기본값 ON) ---- */
const btnGround = document.getElementById('btnGround');
const icShield = document.getElementById('icShield');
const icBucket = document.getElementById('icBucket');
function syncGroundUI(){
  if(!btnGround) return;
  btnGround.classList.toggle('dig', !groundProtect);
  btnGround.setAttribute('aria-pressed', groundProtect ? 'true' : 'false');
  btnGround.setAttribute('aria-label', groundProtect ? '땅 보호 ON' : '땅 파기');
  btnGround.title = groundProtect ? '땅 보호 ON · 실수로 땅이 파이지 않아요' : '땅 파기 · 호수·연못을 팔 수 있어요';
  const lbl = btnGround.querySelector('.lbl');
  if(lbl) lbl.textContent = groundProtect ? '땅 보호 ON' : '땅 파기';
  if(icShield) icShield.style.display = groundProtect ? '' : 'none';
  if(icBucket) icBucket.style.display = groundProtect ? 'none' : '';
}
function setGroundProtect(v, silent){
  groundProtect = !!v;
  syncGroundUI();
  if(tool === 'break') setTool('break', true);
  hlDirty = true;
  if(!silent){
    sfx('ui');
    showToast(groundProtect ? '🛡️ 땅 보호 ON! 땅은 안 파이고 위 블록만 부서져요' : '🪣 땅 파기 ON! 이제 호수·연못을 팔 수 있어요 (땅이 파여요)', 1700);
  }
}
if(btnGround) btnGround.addEventListener('click', () => setGroundProtect(!groundProtect));

/* ---- cutaway ---- */
const btnCut = document.getElementById('btnCut');
const btnCutUp = document.getElementById('btnCutUp');
const btnCutDown = document.getElementById('btnCutDown');
const sliceLabel = document.getElementById('sliceLabel');
function positionSliceBar(){
  layoutTopHud();
}
function syncCutUI(){
  btnCut.classList.toggle('on', cutaway);
  btnCut.setAttribute('aria-pressed', cutaway ? 'true' : 'false');
  btnCut.querySelector('.lbl').textContent = cutaway ? '지붕 보이기' : '지붕 숨기기';
  sliceBar.hidden = !cutaway;
  sliceLabel.textContent = (cutY + 1) + '층 위는 숨김';
  positionSliceBar();
}
let elBeforeCut = null, distBeforeCut = null;
function setCutaway(on, silent){
  cutaway = !!on;
  if(cutaway){
    if(elBeforeCut === null){ elBeforeCut = el; distBeforeCut = dist; }
    const to = {};
    if(el < 0.85) to.el = 0.85;
    const closeDist = preset === 'flat' ? Math.min(fitDist * 0.55, 30) : fitDist * 0.82;
    if(dist > closeDist) to.dist = closeDist;
    if(to.el !== undefined || to.dist !== undefined) tweenCam(to, 430);
  } else if(elBeforeCut !== null){
    tweenCam({ el: elBeforeCut, dist: distBeforeCut }, 400);
    elBeforeCut = null; distBeforeCut = null;
  }
  syncCutUI();
  rebuildAll();
  refreshWorldFx();
  savePrefs();
  hlDirty = true;
  if(!silent) sfx('ui');
  showToast(cutaway ? '🏠 지붕을 숨겼어요! 집 안을 꾸며 보세요' : '🏠 지붕을 다시 덮었어요');
}
function setCutY(v, silent){
  cutY = clamp(v | 0, 1, MAX_EDIT_Y);
  syncCutUI();
  rebuildAll();
  refreshWorldFx();
  savePrefs();
  hlDirty = true;
  if(!silent) sfx('ui');
}
btnCut.addEventListener('click', () => setCutaway(!cutaway));
btnCutUp.addEventListener('click', () => setCutY(cutY + 1));
btnCutDown.addEventListener('click', () => setCutY(cutY - 1));

/* ---- time / undo / sound / menu ---- */
btnTime.addEventListener('click', cycleTime);
btnUndo.addEventListener('click', undo);

const btnSound = document.getElementById('btnSound');
const icSoundOn = document.getElementById('icSoundOn');
const icSoundOff = document.getElementById('icSoundOff');
function syncSoundUI(){
  btnSound.setAttribute('aria-pressed', prefs.sound ? 'true' : 'false');
  btnSound.setAttribute('aria-label', prefs.sound ? '소리 끄기' : '소리 켜기');
  icSoundOn.style.display = prefs.sound ? '' : 'none';
  icSoundOff.style.display = prefs.sound ? 'none' : '';
}
btnSound.addEventListener('click', () => {
  prefs.sound = !prefs.sound;
  syncSoundUI();
  savePrefs();
  if(prefs.sound){ sfx('ui'); bgmKicked = true; bgmStart(); }
  else { bgmStop(); }
  showToast(prefs.sound ? '🔊 소리를 켰어요 (배경음악도 나와요)' : '🔇 소리를 껐어요');
});

/* ---- sheet: 우리 집 보관함 (3칸 집 슬롯 · 새로 짓기 · 안전 확인 배너) ---- */
const sheet = document.getElementById('sheet');
const btnFlat = document.getElementById('btnFlat');
const btnStarter = document.getElementById('btnStarter');
const btnVillage = document.getElementById('btnVillage');
const btnSheetClose = document.getElementById('btnSheetClose');
const sheetBack = document.getElementById('sheetBack');
const slotListEl = document.getElementById('slotList');
const btnRestoreBackup = document.getElementById('btnRestoreBackup');
const restoreSubEl = document.getElementById('restoreSub');
const cfmEl = document.getElementById('cfm');
const cfmBackEl = document.getElementById('cfmBack');
const cfmEmojiEl = document.getElementById('cfmEmoji');
const cfmTitleEl = document.getElementById('cfmTitle');
const cfmMsgEl = document.getElementById('cfmMsg');
const cfmCancelBtn = document.getElementById('cfmCancel');
const cfmNewBtn = document.getElementById('cfmNew');
const cfmNewSubEl = document.getElementById('cfmNewSub');
const cfmOverBtn = document.getElementById('cfmOver');
const cfmOverSubEl = document.getElementById('cfmOverSub');
let pendingPreset = null;

const PRESET_INFO = {
  flat:    { emoji: '🌱', title: '새 땅으로 지을까요?',   toast: '🌱 새 땅으로 새로 시작했어요!' },
  starter: { emoji: '🏡', title: '기본 집으로 되돌릴까요?', toast: '🏡 기본 집으로 돌아갔어요!' },
  village: { emoji: '🚂', title: '샘플 마을로 지을까요?', toast: '🚂 샘플 마을이 준비됐어요!' }
};

function fmtSavedAt(ms){
  if(!ms) return '저장 기록 없음';
  const d = new Date(ms);
  if(isNaN(d.getTime())) return '저장 기록 없음';
  const now = new Date();
  const pad = v => (v < 10 ? '0' : '') + v;
  const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if(d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) return '오늘 ' + hm;
  if(d.getFullYear() === yest.getFullYear() && d.getMonth() === yest.getMonth() && d.getDate() === yest.getDate()) return '어제 ' + hm;
  if(d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
  return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
}
function slotSummary(n){
  const d = readSlotPayload(n);
  if(!d) return { n, empty: true, blocks: 0, savedAt: 0, preset: null };
  let blocks = (typeof d.blocks === 'number') ? d.blocks : null;
  if(blocks === null){
    blocks = 0;
    if(d.cells) for(const k in d.cells){ if((d.cells[k] | 0) !== 0) blocks++; }
  }
  return { n, empty: false, blocks, savedAt: d.savedAt || 0, preset: d.preset || 'flat' };
}
function updateBackupBtn(){
  if(!btnRestoreBackup) return;
  const b = readBackup();
  if(b){
    btnRestoreBackup.hidden = false;
    if(restoreSubEl) restoreSubEl.textContent = (b.from ? b.from + '번 집' : '방금 전 집') + ' · 블록 ' + (typeof b.blocks === 'number' ? b.blocks : 0) + '개';
  } else {
    btnRestoreBackup.hidden = true;
  }
}
function renderSlotCards(){
  if(!slotListEl) return;
  let html = '';
  for(const n of SLOT_NUMS){
    const s = slotSummary(n);
    const cur = n === activeSlot;
    const meta = s.empty
      ? '블록 0개 · 아직 비어 있어요'
      : ('블록 ' + s.blocks + '개 · ' + fmtSavedAt(s.savedAt));
    html += '<button type="button" class="slot-card' + (cur ? ' active' : '') + '" data-slot="' + n + '" aria-pressed="' + (cur ? 'true' : 'false') + '">'
      + '<span class="sc-emoji" aria-hidden="true">🏡</span>'
      + '<span class="sc-main"><span class="sc-name">' + n + '번 집' + (cur ? '<em class="sc-now">지금 여기</em>' : '') + '</span>'
      + '<span class="sc-meta">' + meta + '</span></span>'
      + '<span class="sc-go" aria-hidden="true">›</span></button>';
  }
  slotListEl.innerHTML = html;
  const cards = slotListEl.querySelectorAll('.slot-card');
  for(let i = 0; i < cards.length; i++){
    cards[i].addEventListener('click', () => { switchSlot(cards[i].dataset.slot | 0); });
  }
  updateBackupBtn();
}
function switchSlot(n){
  if(n < 1 || n > 3) return;
  if(n === activeSlot){
    closeSheet();
    showToast('🏡 지금 ' + n + '번 집에 있어요!');
    return;
  }
  saveNow();                        // 지금 집을 즉시 자동 저장한 뒤
  activeSlot = n;                   // 그 슬롯으로 전환
  saveSlotsMeta();
  const d = loadSlotWorld(n);       // 저장된 집이 없으면 빈 잔디밭(flat)으로 시작
  if(!d) saveNow();                 // 빈 슬롯도 바로 저장해 '지금 여기' 슬롯으로 만든다
  closeSheet();
  renderSlotCards();
  sfx('undo');
  const s = slotSummary(n);
  showToast(d ? ('🏡 ' + n + '번 집으로 옮겼어요! 블록 ' + s.blocks + '개')
              : ('🌱 ' + n + '번 집은 빈 땅이에요! 마음껏 지어 보세요'));
}
function emptySlotsOtherThan(cur){
  const out = [];
  for(const n of SLOT_NUMS){ if(n !== cur && !readSlotPayload(n)) out.push(n); }
  return out;
}
function newSlotTarget(cur){
  const empties = emptySlotsOtherThan(cur);
  if(empties.length) return { n: empties[0], empty: true };
  let best = null;
  for(const n of SLOT_NUMS){
    if(n === cur) continue;
    const s = slotSummary(n);
    if(!best || s.savedAt < best.savedAt) best = { n, empty: false, savedAt: s.savedAt };
  }
  return best || { n: cur, empty: false, savedAt: 0 };
}
function openPresetConfirm(p){
  const info = PRESET_INFO[p];
  if(!info) return;
  pendingPreset = p;
  const empties = emptySlotsOtherThan(activeSlot);
  const tgt = newSlotTarget(activeSlot);
  cfmEmojiEl.textContent = info.emoji;
  cfmTitleEl.textContent = info.title;
  cfmMsgEl.textContent = empties.length
    ? ('지금 ' + activeSlot + '번 집을 덮어쓸까요? (' + empties.map(n => n + '번').join('·') + ' 빈 슬롯으로 새로 짓기 추천!)')
    : ('지금 ' + activeSlot + '번 집을 덮어쓸까요? (빈 슬롯이 없어 새 슬롯으로 지으면 ' + tgt.n + '번 집 자리에 지어져요)');
  cfmNewSubEl.textContent = tgt.empty
    ? (tgt.n + '번 집에 새로 지어요 · ' + activeSlot + '번 집은 그대로!')
    : (tgt.n + '번 집을 덮어써요 · ' + activeSlot + '번 집은 그대로!');
  cfmOverSubEl.textContent = activeSlot + '번 집을 덮어써요 · 방금 전 집은 자동 백업';
  cfmNewBtn.dataset.slot = tgt.n;
  cfmEl.hidden = false;
  sheet.classList.add('confirming');
  sfx('ui');
}
function closePresetConfirm(){
  pendingPreset = null;
  if(cfmEl) cfmEl.hidden = true;
  if(sheet) sheet.classList.remove('confirming');
}
function makeNewInSlot(p){
  const info = PRESET_INFO[p];
  if(!info) return;
  saveNow();                         // 지금 집 즉시 저장
  const target = cfmNewBtn.dataset.slot | 0;
  if(target >= 1 && target <= 3 && target !== activeSlot){
    activeSlot = target;
    saveSlotsMeta();
  }
  resetPreset(p);                    // 새 슬롯에 새로 짓기 (resetPreset 이 saveNow 까지 한다)
  closePresetConfirm();
  closeSheet();
  renderSlotCards();
  sfx('undo');
  showToast(activeSlot + '번 집에 ' + info.toast);
}
function overwriteInActiveSlot(p){
  const info = PRESET_INFO[p];
  if(!info) return;
  saveNow();
  let backedUp = false;
  try {
    if(countHouseBlocks() >= 10){          // 기존 집이 10개 이상 블록이면 자동 백업 1칸에 보관
      const b = buildPayload();
      b.from = activeSlot;
      localStorage.setItem(BACKUP_KEY, JSON.stringify(b));
      backedUp = true;
    }
  } catch(err){}
  resetPreset(p);
  closePresetConfirm();
  closeSheet();
  renderSlotCards();
  sfx('undo');
  showToast(info.toast + (backedUp ? ' (↩ 방금 전 집 복구 가능)' : ''));
}
function restoreBackup(){
  const b = readBackup();
  if(!b){ showToast('복구할 집이 없어요'); return; }
  saveNow();                              // 지금 집 저장
  const target = (b.from >= 1 && b.from <= 3) ? b.from : activeSlot;
  if(target !== activeSlot){ activeSlot = target; saveSlotsMeta(); }
  try {
    // 지금 target 슬롯에 있던 집은 백업으로 옮겨 둔다 (복구를 되돌릴 수 있게)
    const curRaw = localStorage.getItem(SLOT_KEY(target));
    if(curRaw) localStorage.setItem(BACKUP_KEY, curRaw);
    else localStorage.removeItem(BACKUP_KEY);
  } catch(err){}
  applyPayloadToWorld(b);
  afterLoadWorld();
  saveNow();                              // 복구한 집을 target 슬롯에 저장
  closePresetConfirm();
  closeSheet();
  renderSlotCards();
  sfx('undo');
  showToast('↩ 방금 전 집을 ' + target + '번 집으로 되돌렸어요!');
}
function openSheet(){
  renderSlotCards();
  closePresetConfirm();
  sheet.hidden = false;
  sfx('ui');
}
function closeSheet(){
  closePresetConfirm();
  sheet.hidden = true;
}
document.getElementById('btnMenu').addEventListener('click', openSheet);
btnSheetClose.addEventListener('click', closeSheet);
sheetBack.addEventListener('click', closeSheet);
btnFlat.addEventListener('click', () => openPresetConfirm('flat'));
btnStarter.addEventListener('click', () => openPresetConfirm('starter'));
if(btnVillage) btnVillage.addEventListener('click', () => openPresetConfirm('village'));
if(btnRestoreBackup) btnRestoreBackup.addEventListener('click', () => { restoreBackup(); });
cfmCancelBtn.addEventListener('click', () => { closePresetConfirm(); sfx('ui'); });
if(cfmBackEl) cfmBackEl.addEventListener('click', () => closePresetConfirm());
cfmNewBtn.addEventListener('click', () => { if(pendingPreset) makeNewInSlot(pendingPreset); });
cfmOverBtn.addEventListener('click', () => { if(pendingPreset) overwriteInActiveSlot(pendingPreset); });

function resetPreset(p){
  preset = p === 'flat' ? 'flat' : (p === 'village' ? 'village' : 'starter');
  buildBase(preset);
  world = new Map(baseWorld);
  overrides.clear();
  rotOverrides.clear();
  scaleOverrides.clear();
  openCells.clear();
  indexChunks();
  undoStack.length = 0;
  updateUndoBtn();
  rebuildAll();
  refreshWorldFx();
  resetCamera(preset);
  if(preset === 'village'){ trainState.running = true; trainState.dir = 1; }
  ensureTrainObjects();
  rebuildTrainPath(false);
  rebuildCoasterPath(false);
  saveNow();
  hlDirty = true;
  sfx('undo');
  showToast(preset === 'flat' ? '🌱 64×64 새 땅이 준비됐어요! 마음껏 지어 보세요'
    : preset === 'village' ? '🚂 샘플 마을! 기차가 레일 위를 달려요'
    : '🏡 아늑한 기본 집으로 돌아왔어요');
}

/* ---- rotate & train action buttons ---- */
const btnRotate = document.getElementById('btnRotate');
const btnTrain = document.getElementById('btnTrain');
function rotateAct(){
  if(tool === 'break' && hlCell && hlCell.y >= MIN_EDIT_Y && hlCell.y <= MAX_EDIT_Y){
    const n = getB(hlCell.x, hlCell.y, hlCell.z);
    if(n && isRotatable(BLOCKS[n])){ rotateCell(hlCell.x, hlCell.y, hlCell.z); return; }
  }
  placeRot = (placeRot + 1) & 3;
  updateSelName();
  sfx('ui');
  showToast(placeRot ? '↻ 다음 아이템을 ' + (placeRot * 90) + '° 돌려서 놓아요' : '↻ 기본 방향으로 놓아요');
  hlDirty = true;
  savePrefs();
}
if(btnRotate) btnRotate.addEventListener('click', rotateAct);

/* ============================================================
   Train — rails graph, moving engine + 2 carriages, smoke puffs
============================================================ */
const trainState = {
  path: null, s: 0, dir: 1, running: true, speed: 2.3,
  ok: false, closed: true, total: 0,
  engine: null, cars: [], smoke: []
};
const DIRX = [1, 0, -1, 0];
const DIRZ = [0, 1, 0, -1];
const OPPD = d => (d + 2) & 3;
const CURVE_LEN = Math.PI * 0.5 / 2; // quarter arc radius 0.5

function collectRails(){
  const rails = new Map();
  for(const [k, name] of world){
    if(name !== 'rail_straight' && name !== 'rail_curve') continue;
    const [x, y, z] = DK(k);
    const rot = getRot(x, y, z) & 3;
    const ports = name === 'rail_straight' ? [rot, (rot + 2) & 3] : [rot, (rot + 1) & 3];
    rails.set(x + ',' + y + ',' + z, { x, y, z, type: name, rot, ports });
  }
  return rails;
}
function buildTrainPath(){
  const rails = collectRails();
  if(!rails.size) return null;
  const keyOf = (x, y, z) => x + ',' + y + ',' + z;
  const connected = (r, p) => {
    const nb = rails.get(keyOf(r.x + DIRX[p], r.y, r.z + DIRZ[p]));
    if(!nb) return null;
    return nb.ports.indexOf(OPPD(p)) >= 0 ? nb : null;
  };
  function walk(start, startPort){
    const segs = [];
    let cur = start, pIn = startPort;
    const seen = new Set();
    for(let i = 0; i < rails.size + 2; i++){
      const pOut = (pIn === cur.ports[0]) ? cur.ports[1] : cur.ports[0];
      const len = cur.type === 'rail_straight' ? 1.0 : CURVE_LEN;
      segs.push({ x: cur.x, y: cur.y, z: cur.z, rot: cur.rot, type: cur.type, pIn: pIn, pOut: pOut, len: len });
      const nb = connected(cur, pOut);
      if(!nb) return { segs: segs, closed: false };
      const npIn = OPPD(pOut);
      if(nb === start && npIn === startPort) return { segs: segs, closed: true };
      const lk = keyOf(nb.x, nb.y, nb.z) + '|' + npIn;
      if(seen.has(lk)) return { segs: segs, closed: false };
      seen.add(lk);
      cur = nb; pIn = npIn;
    }
    return { segs: segs, closed: false };
  }
  const done = new Set();
  const comps = [];
  for(const [k, r] of rails){
    if(done.has(k)) continue;
    for(const p of r.ports){
      if(connected(r, p)) continue;
      const res = walk(r, p);
      res.segs.forEach(sg => done.add(keyOf(sg.x, sg.y, sg.z)));
      if(res.segs.length >= 2) comps.push(res);
    }
  }
  for(const [k, r] of rails){
    if(done.has(k)) continue;
    if(!connected(r, r.ports[0]) || !connected(r, r.ports[1])) continue;
    const res = walk(r, r.ports[0]);
    res.segs.forEach(sg => done.add(keyOf(sg.x, sg.y, sg.z)));
    if(res.segs.length >= 2) comps.push(res);
  }
  if(!comps.length) return null;
  let best = null;
  for(const c of comps){
    let total = 0; for(const sg of c.segs) total += sg.len;
    c.total = total;
    if(!best) best = c;
    else if(c.closed && !best.closed) best = c;
    else if(c.closed === best.closed && c.total > best.total) best = c;
  }
  if(best.total < 1.4) return null;
  let acc = 0;
  for(const sg of best.segs){ sg.c0 = acc; acc += sg.len; sg.c1 = acc; }
  return { segs: best.segs, closed: best.closed, total: acc };
}
function sampleTrainPath(path, dist, out){
  const total = path.total;
  if(path.closed) dist = ((dist % total) + total) % total;
  else dist = clamp(dist, 0, total);
  let lo = 0, hi = path.segs.length - 1;
  while(lo < hi){ const mid = (lo + hi) >> 1; if(dist < path.segs[mid].c1) hi = mid; else lo = mid + 1; }
  const sg = path.segs[lo];
  const t = sg.len > 0 ? clamp((dist - sg.c0) / sg.len, 0, 1) : 0;
  const cx = sg.x + 0.5, cz = sg.z + 0.5;
  if(sg.type === 'rail_straight'){
    const dx = DIRX[sg.pIn], dz = DIRZ[sg.pIn];
    out.x = cx + dx * (0.5 - t);
    out.z = cz + dz * (0.5 - t);
    out.tx = -dx; out.tz = -dz;
  } else {
    const r = sg.rot;
    const cornerX = cx + (DIRX[r] + DIRX[(r + 1) & 3]) * 0.5;
    const cornerZ = cz + (DIRZ[r] + DIRZ[(r + 1) & 3]) * 0.5;
    const phiR = r * Math.PI / 2;
    const phiA = phiR + Math.PI * 1.5;   // port r
    const phiB = phiR + Math.PI;         // port r+1
    let phi, dirSign;
    if(sg.pIn === r){ phi = phiA - t * (Math.PI / 2); dirSign = 1; }
    else { phi = phiB + t * (Math.PI / 2); dirSign = -1; }
    out.x = cornerX + 0.5 * Math.cos(phi);
    out.z = cornerZ + 0.5 * Math.sin(phi);
    out.tx = Math.sin(phi) * dirSign;
    out.tz = -Math.cos(phi) * dirSign;
  }
  out.y = sg.y;
  return out;
}
/* ============================================================
   여닫는 문·창문 (문 door · 아치 현관문 · 미닫이 문 · 아치 창문 · 다락 둥근창 · 창살 격자)
   - 문(door) 큐브 타일은 아틀라스 문짝으로 직접 만들고, 아이템은 MEGA.openable 지오메트리를 사용
   - 청크에는 그리지 않고(rebuildChunk 에서 건너뜀) 이 레이어가 셀마다 고정 프레임 + 움직이는 문짝/창짝을 그림
============================================================ */
const OPEN_ITEM_NAMES = { arch_door: 1, sliding_door: 1, arch_window: 1, attic_window: 1, window_lattice: 1 };
function isOpenableName(name){
  return !!name && (name === 'door' || !!OPEN_ITEM_NAMES[name]);
}
const openCells = new Set();     // 지금 열려 있는 셀의 숫자 키 (K)
const openItems = new Map();     // 셀 키 -> { name, rot, x, y, z, group, leaves, sound, t, target }
const doorKnobMat = new T.MeshLambertMaterial({ color: 0xFFD35C });

function doorFacingRot(x, y, z){
  // 나무 문 큐브가 놓인 벽 방향을 이웃을 보고 고르고, 집 바깥 쪽(더 트인 쪽)으로 열리게 한다
  const wallAt = (xx, zz) => { const n = getB(xx, y, zz); return !!n && (isOpaque(n) || isWallName(n)); };
  const openScore = (dx, dz) => {
    let s = 0;
    for(let i = 1; i <= 8; i++){ if(!wallAt(x + dx * i, z + dz * i)) s++; else break; }
    return s;
  };
  const wallAlongX = wallAt(x - 1, z) || wallAt(x + 1, z);
  const wallAlongZ = wallAt(x, z - 1) || wallAt(x, z + 1);
  if(wallAlongX && !wallAlongZ) return openScore(0, 1) >= openScore(0, -1) ? 0 : 2;   // 앞면 +Z(남) / -Z(북)
  if(wallAlongZ && !wallAlongX) return openScore(1, 0) >= openScore(-1, 0) ? 3 : 1;   // 앞면 +X(동) / -X(서)
  return 0;
}

function buildOpenEntry(w){
  const g = new T.Group();
  g.rotation.y = -w.rot * Math.PI / 2;
  const leaves = [];
  const ownGeos = [];
  if(w.name === 'door'){
    // 아틀라스 문 타일 그대로 나무 문짝 (힌지: 왼쪽 모서리)
    const geo = mkGeo();
    addAtlasBox(geo, 0, 0, -0.08, 0.92, 1.0, 0.08, 'door');
    const bgeo = toBufferGeometry(geo, true);
    ownGeos.push(bgeo);
    const mesh = new T.Mesh(bgeo, matSolid);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const pivot = new T.Group();
    pivot.position.set(-0.46, 0, 0);
    pivot.add(mesh);
    const knob = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), doorKnobMat);
    ownGeos.push(knob.geometry);
    knob.position.set(0.84, 0.48, 0.10);
    pivot.add(knob);
    g.add(pivot);
    leaves.push({ obj: pivot, mode: 'rot', axis: 'y', amount: -1.75, base: 0 });
    return { name: w.name, rot: w.rot, x: w.x, y: w.y, z: w.z, group: g, leaves, sound: 'door', t: 0, target: 0, ownGeos };
  }
  if(!MEGA || !MEGA.openable) return null;
  const data = MEGA.openable.get(w.name);
  if(!data) return null;
  const addPart = (parent, geos) => {
    if(geos.opaque){ const m = new T.Mesh(geos.opaque, matColor); m.castShadow = true; m.receiveShadow = true; parent.add(m); }
    if(geos.glow){ const m = new T.Mesh(geos.glow, matGlowItem); parent.add(m); }
    if(geos.trans){ const m = new T.Mesh(geos.trans, matItemGlass); parent.add(m); }
  };
  addPart(g, data.frame);
  for(const L of data.leaves){
    const pivot = new T.Group();
    pivot.position.set(L.pivot[0], L.pivot[1], L.pivot[2]);
    addPart(pivot, L);
    g.add(pivot);
    const base = L.mode === 'pos' ? L.pivot[L.axis === 'x' ? 0 : L.axis === 'y' ? 1 : 2] : 0;
    leaves.push({ obj: pivot, mode: L.mode, axis: L.axis, amount: L.amount, base });
  }
  return { name: w.name, rot: w.rot, x: w.x, y: w.y, z: w.z, group: g, leaves, sound: data.sound, t: 0, target: 0, ownGeos };
}

function openEase(t){ return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function applyOpenPose(a){
  const e = openEase(clamp(a.t, 0, 1));
  for(const lf of a.leaves){
    if(lf.mode === 'pos') lf.obj.position[lf.axis] = lf.base + lf.amount * e;
    else lf.obj.rotation[lf.axis] = lf.amount * e;
  }
}

function syncOpenables(){
  if(!hasGL) return;
  const wanted = new Map();
  for(const [k, name] of world){
    if(!isOpenableName(name)) continue;
    const d = DK(k);
    const x = d[0], y = d[1], z = d[2];
    wanted.set(k, { x: x, y: y, z: z, name: name, rot: name === 'door' ? doorFacingRot(x, y, z) : getRot(x, y, z) });
  }
  let changed = false;
  for(const [k, a] of openItems){
    const w = wanted.get(k);
    if(!w || w.name !== a.name || w.rot !== a.rot){
      try { scene.remove(a.group); } catch(err){}
      if(a.ownGeos){ for(const gg of a.ownGeos){ try { gg.dispose(); } catch(err){} } }
      openItems.delete(k);
      changed = true;
    }
  }
  for(const [k, w] of wanted){
    if(openItems.has(k)) continue;
    const entry = buildOpenEntry(w);
    if(!entry) continue;
    const isOpen = openCells.has(k);
    entry.t = entry.target = isOpen ? 1 : 0;
    entry.group.position.set(w.x + 0.5, w.y, w.z + 0.5);
    entry.group.visible = !(cutaway && w.y > cutY);
    applyOpenPose(entry);
    scene.add(entry.group);
    openItems.set(k, entry);
  }
  for(const k of Array.from(openCells)){
    if(!wanted.has(k)){ openCells.delete(k); changed = true; }
  }
  if(changed) scheduleSave();
}

function toggleOpenable(x, y, z){
  const name = getB(x, y, z);
  if(!isOpenableName(name)) return false;
  const keys = [];
  if(name === 'door'){
    // 세로로 쌓인 나무 문은 한 짝처럼 함께 열리고 닫힘
    let y0 = y; while(getB(x, y0 - 1, z) === 'door') y0--;
    let y1 = y; while(getB(x, y1 + 1, z) === 'door') y1++;
    for(let yy = y0; yy <= y1; yy++) keys.push(K(x, yy, z));
  } else keys.push(K(x, y, z));
  const opening = !openCells.has(K(x, y, z));
  let sound = 'window';
  for(const k of keys){
    if(opening) openCells.add(k); else openCells.delete(k);
    const a = openItems.get(k);
    if(a){
      a.target = opening ? 1 : 0;
      if(a.sound === 'door') sound = 'door';
      else if(a.sound === 'slidedoor' && sound !== 'door') sound = 'slidedoor';
    }
  }
  if(sound === 'door') sfx(opening ? 'doorOpen' : 'doorClose');
  else if(sound === 'slidedoor') sfx(opening ? 'slideOpen' : 'slideClose');
  else sfx(opening ? 'windowOpen' : 'windowClose');
  scheduleSave();
  return true;
}

const OPEN_ANIM_SPEED = 4.8;
function updateOpenItems(dt){
  if(!openItems.size) return;
  const step = Math.max(0.001, dt) * OPEN_ANIM_SPEED;
  for(const a of openItems.values()){
    const vis = !(cutaway && a.y > cutY);
    if(a.group.visible !== vis) a.group.visible = vis;
    if(a.t === a.target) continue;
    if(a.t < a.target) a.t = Math.min(a.target, a.t + step);
    else a.t = Math.max(a.target, a.t - step);
    applyOpenPose(a);
  }
}

/* ============================================================
   🪄 지붕 씌우기 — 벽으로 둘러싸인 가장 큰 방을 찾아 모양에 딱 맞게 지붕을 한 번에!
   · 직사각형 집  : 기존처럼 깔끔한 파스텔 경사 지붕 (roof_slope + roof_gable + pastel_wall 박공)
   · 자유형 집    : ㄱ·ㄴ·ㄷ·오목한 집도 방의 풋프린트를 구해, 바깥까지의 거리만큼 층층이
                    높아지는 계단식 모임지붕(roof_slope + roof_gable 조합)으로 빈틈없이 덮는다
   · 문·창문 틈  : y=1~3 벽 마스크로 방을 찾고, 틈으로 바깥 공기가 새면 벽을 1~2칸 부풀려
                    입구(1~4칸)를 자동으로 이어 닫아 준다
   · 지붕 색 큐브(테라코타·민트·슬레이트)를 고른 상태면 그 색 계단식 지붕으로 덮는다
============================================================ */
const ROOF_ITEMS = { roof_slope: 1, roof_gable: 1, roof_tile: 1, roof_corner: 1, round_eave: 1, roof_slope_rose: 1, roof_gable_rose: 1 };
const ROOF_COLOR_CUBES = { roof_terracotta: 1, roof_mint: 1, roof_slate: 1 };
const ROOF_STRIP_ITEMS = { roof_slope: 1, roof_gable: 1, roof_tile: 1, roof_corner: 1, round_eave: 1, roof_slope_rose: 1, roof_gable_rose: 1 };
const ROOF_PAL = {
  slope: { slope: 'roof_slope', gable: 'roof_gable' },
  pink:  { slope: 'roof_slope_rose', gable: 'roof_gable_rose' }
};
const WALL_ITEMS = { pastel_wall: 1, arch_window: 1, arch_door: 1, attic_window: 1, window_lattice: 1, sliding_door: 1, window_planter: 1, round_column: 1, wood_stairs: 1, balcony_rail: 1 };
function isWallName(name){
  if(!name) return false;
  if(name === 'grass' || name === 'dirt' || name === 'stone' || name === 'cobble' || name === 'leaves' || name === 'leaves2' || name === 'water' || name === 'lantern') return false;
  const d = BLOCKS[name];
  if(!d) return false;
  if(d.kind === 'cube' || d.kind === 'glass' || d.kind === 'half') return true;
  if(d.kind === 'item') return !!WALL_ITEMS[name];
  return false;
}

/* ---- 64×64 격자 도우미 (벽 마스크 부풀리기 · 깎기) ---- */
const ROOF_GW = GX1 - GX0 + 1, ROOF_GH = GZ1 - GZ0 + 1, ROOF_GN = ROOF_GW * ROOF_GH;
function roofDilate(mask, r){
  if(r <= 0) return mask;
  const out = new Uint8Array(ROOF_GN);
  for(let z = 0; z < ROOF_GH; z++){
    for(let x = 0; x < ROOF_GW; x++){
      if(!mask[x + z * ROOF_GW]) continue;
      const za = Math.max(0, z - r), zb = Math.min(ROOF_GH - 1, z + r);
      const xa = Math.max(0, x - r), xb = Math.min(ROOF_GW - 1, x + r);
      for(let zz = za; zz <= zb; zz++) for(let xx = xa; xx <= xb; xx++) out[xx + zz * ROOF_GW] = 1;
    }
  }
  return out;
}
function roofErode(mask, r){
  if(r <= 0) return mask;
  const out = new Uint8Array(ROOF_GN);
  for(let z = 0; z < ROOF_GH; z++){
    for(let x = 0; x < ROOF_GW; x++){
      if(!mask[x + z * ROOF_GW]) continue;
      let ok = true;
      for(let dz = -r; dz <= r && ok; dz++){
        const zz = z + dz;
        if(zz < 0 || zz >= ROOF_GH){ ok = false; break; }
        for(let dx = -r; dx <= r; dx++){
          const xx = x + dx;
          if(xx < 0 || xx >= ROOF_GW || !mask[xx + zz * ROOF_GW]){ ok = false; break; }
        }
      }
      if(ok) out[x + z * ROOF_GW] = 1;
    }
  }
  return out;
}

/* 벽 마스크 하나로 닫힌 방 찾기: r=0 → r=1 → r=2 순서로 벽을 부풀려 입구를 이어 닫는다 */
function roofDetectRoom(wall){
  const GW = ROOF_GW, GH = ROOF_GH;
  for(const r of [0, 1, 2]){
    const B = roofDilate(wall, r);
    const outside = new Uint8Array(ROOF_GN);
    const q = [];
    const pushOut = (i) => { if(!B[i] && !outside[i]){ outside[i] = 1; q.push(i); } };
    for(let x = 0; x < GW; x++){ pushOut(x); pushOut(x + (GH - 1) * GW); }
    for(let z = 0; z < GH; z++){ pushOut(z * GW); pushOut((GW - 1) + z * GW); }
    for(let p = 0; p < q.length; p++){
      const i = q[p], x = i % GW, z = (i / GW) | 0;
      if(x > 0) pushOut(i - 1);
      if(x < GW - 1) pushOut(i + 1);
      if(z > 0) pushOut(i - GW);
      if(z < GH - 1) pushOut(i + GW);
    }
    const seen = new Uint8Array(ROOF_GN);
    const minCells = r === 0 ? 2 : 2;      // 아주 좁은 방(1칸 폭)도 인식
    let big = null;
    for(let z = 0; z < GH; z++){
      for(let x = 0; x < GW; x++){
        const si = x + z * GW;
        if(B[si] || outside[si] || seen[si]) continue;
        const comp = [si]; seen[si] = 1;
        for(let p = 0; p < comp.length; p++){
          const i = comp[p], cx = i % GW, cz = (i / GW) | 0;
          if(cx > 0){ const ni = i - 1; if(!B[ni] && !outside[ni] && !seen[ni]){ seen[ni] = 1; comp.push(ni); } }
          if(cx < GW - 1){ const ni = i + 1; if(!B[ni] && !outside[ni] && !seen[ni]){ seen[ni] = 1; comp.push(ni); } }
          if(cz > 0){ const ni = i - GW; if(!B[ni] && !outside[ni] && !seen[ni]){ seen[ni] = 1; comp.push(ni); } }
          if(cz < GH - 1){ const ni = i + GW; if(!B[ni] && !outside[ni] && !seen[ni]){ seen[ni] = 1; comp.push(ni); } }
        }
        if(comp.length < minCells) continue;
        if(!big || comp.length > big.cells.length) big = { r: r, cells: comp, outside: outside };
      }
    }
    if(big) return big;                    // 작은 r에서 찾은 방이 가장 정확
  }
  return null;
}

function findRoofPlan(opts){
  opts = opts || {};
  const ignoreRoof = !!opts.ignoreRoof;      // 지붕 걷어내기: 위에 쌓인 지붕 레이어는 벽으로 안 친다
  const allowRoofed = !!opts.allowRoofed;    // 이미 지붕이 있어도 계획을 돌려준다
  const GW = ROOF_GW, GH = ROOF_GH;
  const gidx = (x, z) => (x - GX0) + (z - GZ0) * GW;
  const roofSkip = n => !!(ignoreRoof && n && (ROOF_STRIP_ITEMS[n] || ROOF_COLOR_CUBES[n] || n === 'balcony_rail'));
  /* 1) 벽 마스크 — y = 1~3층을 보고 벽(벽돌·유리·반블록·문·창문 포함) 칸을 표시
        · 바닥만 깔린 칸(y=1 한 층뿐, 위가 뚫림)은 벽이 아니라 방 안으로 본다
        · 그래도 방이 안 잡히면(벽이 1층뿐인 집 등) y=1~3 중 한 층이라도 벽인 칸으로 한 번 더 시도 */
  const wallMain = new Uint8Array(ROOF_GN);
  const wallAny = new Uint8Array(ROOF_GN);
  let anyWall = false;
  for(let x = GX0; x <= GX1; x++){
    for(let z = GZ0; z <= GZ1; z++){
      let cnt = 0, topY = 0;
      for(let y = 1; y <= 3; y++){
        const bn = getB(x, y, z);
        if(!roofSkip(bn) && isWallName(bn)){ cnt++; topY = y; anyWall = true; }
      }
      const gi = gidx(x, z);
      if(cnt > 0) wallAny[gi] = 1;
      if(cnt >= 2 || (cnt === 1 && topY >= 2)) wallMain[gi] = 1;   // 맨 아래 한 층만 있으면 바닥으로 간주
    }
  }
  if(!anyWall) return { plan: null, sawRoom: false };

  /* 2) 바깥 공기 플러드필 → 바깥과 닿지 않는 빈 칸 덩어리 = 닫힌 방(모양은 자유!)
        벽을 r칸 부풀린 장애물로 막고(r=0 → 벽 그대로) 월드 가장자리에서 BFS →
        닿는 빈 칸 = 바깥 공기, 닿지 않는 빈 칸 덩어리 = 방 안쪽
        r=0에서 방이 안 잡히면(= 틈으로 공기가 샘) r=1, r=2로 벽을 부풀려 입구를 이어 닫는다 */
  let worldWall = wallMain;
  let bestRoom = roofDetectRoom(wallMain);
  if(!bestRoom && anyWall){
    worldWall = wallAny;
    bestRoom = roofDetectRoom(wallAny);
  }
  if(!bestRoom) return { plan: null, sawRoom: false };
  const wall = worldWall;
  const r = bestRoom.r, comp = bestRoom.cells;
  const inComp = new Uint8Array(ROOF_GN);
  for(const i of comp) inComp[i] = 1;

  /* 3) 풋프린트: 방에 맞닿은 벽을 r칸 부풀려 방과 합치고 → 1칸 부풀린 뒤 r칸 깎아
        '벽 둘레 + 처마 1칸' 모양으로 만든다 (틈을 이어 닫은 부분도 그대로 포함) */
  const wallNear = new Uint8Array(ROOF_GN);
  const nearR = r + 1;                      // 방이 r칸 줄어든 만큼 벽까지의 거리도 r+1칸까지 본다
  for(const i of comp){
    const cx = i % GW, cz = (i / GW) | 0;
    for(let dz = -nearR; dz <= nearR; dz++) for(let dx = -nearR; dx <= nearR; dx++){
      const xx = cx + dx, zz = cz + dz;
      if(xx < 0 || zz < 0 || xx >= GW || zz >= GH) continue;
      if(wall[xx + zz * GW]) wallNear[xx + zz * GW] = 1;
    }
  }
  const fill = roofDilate(wallNear, r);
  for(let i = 0; i < ROOF_GN; i++) if(inComp[i]) fill[i] = 1;
  const footprint = roofErode(roofDilate(fill, 1), r);

  const cells = [];
  let fx0 = 999, fx1 = -999, fz0 = 999, fz1 = -999;
  for(let i = 0; i < ROOF_GN; i++){
    if(!footprint[i]) continue;
    const x = (i % GW) + GX0, z = ((i / GW) | 0) + GZ0;
    cells.push([x, z]);
    if(x < fx0) fx0 = x; if(x > fx1) fx1 = x;
    if(z < fz0) fz0 = z; if(z > fz1) fz1 = z;
  }
  if(!cells.length) return { plan: null, sawRoom: false };

  /* 4) 벽 꼭대기 높이 — 집 바깥 둘레를 향한 벽들의 가장 흔한 높이 */
  const topOf = (x, z) => { for(let y = MAX_EDIT_Y; y >= 1; y--){ const bn = getB(x, y, z); if(!roofSkip(bn) && isWallName(bn)) return y; } return 0; };
  const tops = new Map();
  for(let i = 0; i < ROOF_GN; i++){
    if(!wall[i]) continue;
    const x = (i % GW) + GX0, z = ((i / GW) | 0) + GZ0;
    let outer = false;
    for(let dz = -1; dz <= 1 && !outer; dz++) for(let dx = -1; dx <= 1; dx++){
      const xx = x + dx, zz = z + dz;
      if(xx < GX0 || zz < GZ0 || xx > GX1 || zz > GZ1) continue;
      const ni = gidx(xx, zz);
      if(!wall[ni] && bestRoom.outside[ni]){ outer = true; break; }
    }
    if(!outer) continue;
    const t = topOf(x, z);
    if(t >= 1) tops.set(t, (tops.get(t) || 0) + 1);
  }
  let wallTop = 0, topCount = -1;
  for(const [t, c] of tops){ if(c > topCount || (c === topCount && t > wallTop)){ wallTop = t; topCount = c; } }
  if(wallTop < 1){
    for(let i = 0; i < ROOF_GN; i++){
      if(!wallNear[i]) continue;
      const t = topOf((i % GW) + GX0, ((i / GW) | 0) + GZ0);
      if(t > wallTop) wallTop = t;
    }
  }
  if(wallTop < 1) return { plan: null, sawRoom: false };

  /* 5) 이미 지붕(또는 2층)이 있는 집은 건너뛴다 — 위쪽 Y..Y+8칸에 지붕/블록이 쌓여 있으면 통과 */
  const area = cells.length;
  const Y = wallTop + 1;
  let roofCount = 0, blockCount = 0;
  const yHi = Math.min(MAX_EDIT_Y, Y + 8);
  for(const c of cells){
    for(let y = Y; y <= yHi; y++){
      const n = getB(c[0], y, c[1]);
      if(!n) continue;
      blockCount++;
      if(ROOF_ITEMS[n]) roofCount++;
    }
  }
  if(!allowRoofed && (roofCount >= Math.max(2, Math.floor(area * 0.08)) || blockCount >= Math.max(8, Math.floor(area * 0.3)))){
    return { plan: null, sawRoom: true };
  }

  const bboxArea = (fx1 - fx0 + 1) * (fz1 - fz0 + 1);
  const rect = area === bboxArea;
  const plan = rect
    ? { rect: true, wallTop: wallTop, area: area, x0: fx0 + 1, x1: fx1 - 1, z0: fz0 + 1, z1: fz1 - 1, fx0: fx0, fx1: fx1, fz0: fz0, fz1: fz1, cells: cells }
    : { rect: false, wallTop: wallTop, area: area, x0: fx0, x1: fx1, z0: fz0, z1: fz1, fx0: fx0, fx1: fx1, fz0: fz0, fz1: fz1, cells: cells };
  return { plan: plan, sawRoom: true };
}

/* ---- 지붕 칸 하나 추가 (이미 블록이 있으면 선택적으로 위로 살짝 올림) ---- */
function roofAddCell(cells, x, y, z, key, rot, bump){
  if(x < GX0 || x > GX1 || z < GZ0 || z > GZ1 || y < MIN_EDIT_Y || y > MAX_EDIT_Y) return false;
  const id = BLOCK_ID[key];
  if(!id) return false;
  if(getB(x, y, z)){
    if(!bump) return false;
    let found = false;
    for(let yy = y + 1; yy <= Math.min(MAX_EDIT_Y, y + 2); yy++){
      if(!getB(x, yy, z)){ y = yy; found = true; break; }
    }
    if(!found) return false;
  }
  cells.push({ x: x, y: y, z: z, id: id, rot: rot | 0 });
  return true;
}

/* ---- 직사각형 집: 기존 방식 그대로 — 경사 지붕(roof_slope) + 꼭대기(roof_gable) + 박공벽(pastel_wall) ---- */
function buildGableRoofCells(plan, Y, cubeKey, cells, pal){
  pal = pal || ROOF_PAL.slope;
  const ridgeAlongX = (plan.x1 - plan.x0) >= (plan.z1 - plan.z0);
  // 능선 방향 좌표: a = 능선을 따라가는 축, b = 지붕 경사를 따라가는 축
  const A0 = (ridgeAlongX ? plan.x0 : plan.z0) - 1;
  const A1 = (ridgeAlongX ? plan.x1 : plan.z1) + 1;
  const B0 = (ridgeAlongX ? plan.z0 : plan.x0) - 1;
  const B1 = (ridgeAlongX ? plan.z1 : plan.x1) + 1;
  const put = (a, b, y, key, rot) => {
    const x = ridgeAlongX ? a : b;
    const z = ridgeAlongX ? b : a;
    roofAddCell(cells, x, y, z, key, rot, false);
  };
  if(cubeKey){
    // 고른 지붕 색 큐브로 계단식 경사 지붕
    for(let i = 0; ; i++){
      const bLo = B0 + i, bHi = B1 - i;
      if(bLo > bHi) break;
      const y = Y + i;
      if(y > MAX_EDIT_Y) break;
      for(let a = A0; a <= A1; a++) for(let b = bLo; b <= bHi; b++) put(a, b, y, cubeKey, 0);
    }
    return;
  }
  // 파스텔 경사 지붕 (roof_slope + 꼭대기 roof_gable) + 박공벽(pastel_wall)
  for(let i = 0; ; i++){
    const bLo = B0 + i, bHi = B1 - i;
    if(bLo > bHi) break;
    const y = Y + i;
    if(y > MAX_EDIT_Y) break;
    if(bLo === bHi){
      for(let a = A0; a <= A1; a++) put(a, bLo, y, pal.gable, ridgeAlongX ? 0 : 1);
    } else {
      const rotLo = ridgeAlongX ? 2 : 1;
      const rotHi = ridgeAlongX ? 0 : 3;
      for(let a = A0; a <= A1; a++){
        put(a, bLo, y, pal.slope, rotLo);
        put(a, bHi, y, pal.slope, rotHi);
      }
      const bF0 = bLo + 1, bF1 = bHi - 1;
      if(bF0 <= bF1){
        if(ridgeAlongX){
          for(let b = bF0; b <= bF1; b++){
            put(plan.x0, b, y, 'pastel_wall', 1);
            put(plan.x1, b, y, 'pastel_wall', 3);
          }
        } else {
          for(let b = bF0; b <= bF1; b++){
            put(plan.z0, b, y, 'pastel_wall', 2);
            put(plan.z1, b, y, 'pastel_wall', 0);
          }
        }
      }
    }
  }
}

/* ---- ㄱ·ㄴ·ㄷ·오목한 자유형 집: 풋프린트 가장자리에서의 거리만큼 층층이 올라가는 모임지붕 ----
   각 칸은 바깥까지의 체비셰프 거리 d 만큼의 높이(y = Y + d - 1)에 딱 한 조각씩 놓는다.
   · 양쪽이 막힌 외줄 능선     → 박공 지붕(roof_gable)
   · 그 밖의 가장자리·모서리   → 그쪽으로 내려가는 경사 지붕(roof_slope)을 방향만 골라서 배치
     (모서리는 위 → 아래 → 왼쪽 → 오른쪽 우선순위로 방향을 정해 이웃 조각과 자연스럽게 이어 준다)
   roof_slope·roof_gable 모두 칸 전체(1×1 밑면)를 채우는 조각이라 위에서 보면 구멍이 없다. */
function buildFreeRoofCells(plan, Y, cubeKey, cells, pal){
  pal = pal || ROOF_PAL.slope;
  const fx0 = plan.fx0, fz0 = plan.fz0;
  const fw = plan.fx1 - fx0 + 1, fh = plan.fz1 - fz0 + 1;
  const mask = new Uint8Array(fw * fh);
  for(const c of plan.cells) mask[(c[0] - fx0) + (c[1] - fz0) * fw] = 1;
  // 바깥(마스크 0)에서 시작하는 8방향 BFS → 바깥까지의 체비셰프 거리
  const PW = fw + 2, PH = fh + 2;
  const dist = new Int16Array(PW * PH).fill(-1);
  const q = [];
  for(let z = 0; z < PH; z++){
    for(let x = 0; x < PW; x++){
      const inside = (x >= 1 && x <= fw && z >= 1 && z <= fh) && mask[(x - 1) + (z - 1) * fw];
      if(!inside){ dist[x + z * PW] = 0; q.push(x + z * PW); }
    }
  }
  for(let p = 0; p < q.length; p++){
    const i = q[p], x = i % PW, z = (i / PW) | 0, d = dist[i];
    for(let dz = -1; dz <= 1; dz++) for(let dx = -1; dx <= 1; dx++){
      if(!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      if(nx < 0 || nz < 0 || nx >= PW || nz >= PH) continue;
      const ni = nx + nz * PW;
      if(dist[ni] !== -1) continue;
      dist[ni] = d + 1; q.push(ni);
    }
  }
  const D = (x, z) => {
    const ix = x - fx0 + 1, iz = z - fz0 + 1;
    if(ix < 0 || iz < 0 || ix >= PW || iz >= PH) return 0;
    return dist[ix + iz * PW];
  };
  for(const c of plan.cells){
    const x = c[0], z = c[1];
    const k = D(x, z);
    if(k < 1) continue;
    let y = Y + k - 1;
    if(y > MAX_EDIT_Y) y = MAX_EDIT_Y;
    if(cubeKey){ roofAddCell(cells, x, y, z, cubeKey, 0, true); continue; }
    const nOut = D(x, z - 1) < k, sOut = D(x, z + 1) < k, wOut = D(x - 1, z) < k, eOut = D(x + 1, z) < k;
    const cnt = (nOut ? 1 : 0) + (sOut ? 1 : 0) + (wOut ? 1 : 0) + (eOut ? 1 : 0);
    if(cnt === 2 && ((nOut && sOut) || (wOut && eOut))){
      roofAddCell(cells, x, y, z, pal.gable, (nOut && sOut) ? 0 : 1, true);
    } else {
      let rot = 0;
      if(nOut) rot = 2; else if(sOut) rot = 0; else if(wOut) rot = 1; else if(eOut) rot = 3;
      else if(D(x - 1, z - 1) < k) rot = 2; else if(D(x + 1, z - 1) < k) rot = 2;
      else if(D(x - 1, z + 1) < k) rot = 0; else if(D(x + 1, z + 1) < k) rot = 0;
      roofAddCell(cells, x, y, z, pal.slope, rot, true);
    }
  }
}

/* ---- 🌿 옥상 평지붕: 평평한 민트 테라스 데크 + 가장자리 얇은 발코니 난간(바깥 방향 자동 회전) ---- */
function buildFlatRoofCells(plan, Y, cubeKey, cells){
  const fp = new Set();
  for(const c of plan.cells) fp.add(c[0] + ',' + c[1]);
  for(const c of plan.cells) roofAddCell(cells, c[0], Y, c[1], 'roof_mint', 0, false);
  const yR = Y + 1;
  if(yR > MAX_EDIT_Y) return;
  for(const c of plan.cells){
    const x = c[0], z = c[1];
    const sOut = !fp.has(x + ',' + (z + 1));   // +Z 남쪽이 바깥 → rot 0
    const nOut = !fp.has(x + ',' + (z - 1));   // -Z 북쪽이 바깥 → rot 2
    const wOut = !fp.has((x - 1) + ',' + z);   // -X 서쪽이 바깥 → rot 1
    const eOut = !fp.has((x + 1) + ',' + z);   // +X 동쪽이 바깥 → rot 3
    if(!(sOut || nOut || wOut || eOut)) continue;   // 안쪽 칸에는 난간 없음
    const rot = sOut ? 0 : (nOut ? 2 : (wOut ? 1 : 3));
    roofAddCell(cells, x, yR, z, 'balcony_rail', rot, false);
  }
}

/* 여러 칸을 한 번에 바꿈 → 되돌리기 1번으로 묶기 */
function groupStrokeUndo(tok){
  let n = 0;
  for(let i = undoStack.length - 1; i >= 0; i--){ if(undoStack[i] && undoStack[i].stroke === tok) n++; else break; }
  if(n > 1){
    const its = undoStack.splice(undoStack.length - n, n);
    for(const it of its) delete it.stroke;
    undoStack.push({ group: its });
  } else if(n === 1){ delete undoStack[undoStack.length - 1].stroke; }
}

/* 🪄 지붕 덮기 — style: 'auto'(기본·기존 호환) | 'slope'(매끈 경사) | 'flat'(옥상 평지붕) | 'pink'(파스텔 핑크) | 'clear'(지붕만 싹 지우기) */
function doMagicRoof(style){
  style = style || 'auto';
  if(style === 'clear') return clearRoofOnly();
  const found = findRoofPlan();
  const plan = found.plan;
  if(!plan){
    sfx('roofNope');
    showToast(found.sawRoom ? '이미 지붕이 있는 집이에요! 🧹 지붕만 싹 지우기로 걷어낸 뒤 다시 덮어 보세요 🏠' : '먼저 집 벽을 4면으로 둘러 세워 주세요! 🏠');
    return false;
  }
  const Y = plan.wallTop + 1;
  if(Y > MAX_EDIT_Y){
    sfx('roofNope');
    showToast('지붕을 올릴 수 있는 높이가 부족해요! 🏠');
    return false;
  }
  const sel = selectedOf();
  const cubeKey = (style === 'auto' && ROOF_COLOR_CUBES[sel]) ? sel : null;
  const pal = ROOF_PAL[style === 'pink' ? 'pink' : 'slope'];
  const cells = [];
  if(style === 'flat') buildFlatRoofCells(plan, Y, cubeKey, cells);
  else if(plan.rect) buildGableRoofCells(plan, Y, cubeKey, cells, pal);
  else buildFreeRoofCells(plan, Y, cubeKey, cells, pal);
  if(!cells.length){
    sfx('roofNope');
    showToast('이미 위에 블록이 가득 있어서 지붕을 덮을 곳이 없어요! 🏠');
    return false;
  }
  const tok = { roof: true };
  const ciSet = new Set();
  for(const c of cells){
    applyUserSet(c.x, c.y, c.z, c.id, c.rot, tok, true);
    for(const ci of chunksAroundList(c.x, c.z)) ciSet.add(ci);
  }
  groupStrokeUndo(tok);
  rebuildChunkList(ciSet);
  refreshWorldFx();
  updateUndoBtn();
  saveNow();
  hlDirty = true;
  // '지붕 보이기'(지붕 숨김 컷어웨이) 상태에서 눌렀다면 자동으로 지붕을 다시 보여 준다
  if(cutaway) setCutaway(false, true);
  sfx('magic');
  const roofWord = cubeKey === 'roof_terracotta' ? '테라코타' : cubeKey === 'roof_mint' ? '민트' : cubeKey === 'roof_slate' ? '슬레이트' : '파스텔';
  if(style === 'flat') showToast('🪄 짜잔! 🌿 옥상 평지붕을 한 번에 덮었어요! ✨');
  else if(style === 'pink') showToast('🪄 짜잔! 🌸 파스텔 핑크 지붕을 한 번에 덮었어요! ✨');
  else if(cubeKey) showToast(plan.rect
    ? '🪄 짜잔! ' + roofWord + ' 지붕을 한 번에 덮었어요! ✨'
    : '🪄 짜잔! 구불구불 집 모양 그대로 ' + roofWord + ' 지붕을 덮었어요! ✨');
  else showToast(plan.rect
    ? '🪄 짜잔! 🏠 매끈 경사 지붕을 한 번에 덮었어요! ✨'
    : '🪄 짜잔! 구불구불 집 모양 그대로 🏠 매끈 경사 지붕을 덮었어요! ✨');
  return true;
}

/* 🧹 지붕만 싹 지우기 — 벽·가구·바닥은 100% 그대로 두고 지붕 블록만 깔끔하게 걷어낸다 (Undo 1번으로 원복) */
function clearRoofOnly(){
  const found = findRoofPlan({ allowRoofed: true, ignoreRoof: true });
  const plan = found.plan;
  const removals = [];
  const seen = new Set();
  const pushRem = (x, y, z) => {
    const kk = K(x, y, z);
    if(seen.has(kk)) return;
    seen.add(kk);
    removals.push({ x: x, y: y, z: z });
  };
  const isRoofPiece = n => !!ROOF_STRIP_ITEMS[n];
  if(plan){
    const Y = plan.wallTop + 1;
    const fp = new Set();
    for(const c of plan.cells) fp.add(c[0] + ',' + c[1]);
    const region = new Set();
    for(const c of plan.cells){
      for(let dz = -2; dz <= 2; dz++) for(let dx = -2; dx <= 2; dx++){
        const xx = c[0] + dx, zz = c[1] + dz;
        if(inGrid(xx, zz)) region.add(xx + ',' + zz);
      }
    }
    const hasRoofNb = (x, y, z) => {
      const NB = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0],
        [1,1,0],[-1,1,0],[0,1,1],[0,1,-1],[1,-1,0],[-1,-1,0],[0,-1,1],[0,-1,-1]];
      for(const d of NB){
        const nn = getB(x + d[0], y + d[1], z + d[2]);
        if(nn && ROOF_STRIP_ITEMS[nn]) return true;
      }
      return false;
    };
    for(const rk of region){
      const ci = rk.indexOf(',');
      const x = +rk.slice(0, ci), z = +rk.slice(ci + 1);
      for(let y = Y; y <= MAX_EDIT_Y; y++){
        const n = getB(x, y, z);
        if(!n) continue;
        if(isRoofPiece(n) || ROOF_COLOR_CUBES[n] || n === 'balcony_rail'){ pushRem(x, y, z); continue; }
        // 경사 지붕의 박공벽(pastel_wall)은 지붕 조각 옆에 붙은 것만 — 벽은 그대로!
        if(n === 'pastel_wall' && fp.has(rk) && hasRoofNb(x, y, z)) pushRem(x, y, z);
      }
    }
  } else {
    // 벽으로 둘러싸인 방이 없어도, 땅 위에 놓인 지붕 조각만 골라서 정리한다 (벽·가구·큐브는 절대 안 건드림)
    for(const [k, n] of world){
      if(!isRoofPiece(n)) continue;
      const d = DK(k);
      if(d[1] >= 1) pushRem(d[0], d[1], d[2]);
    }
  }
  if(!removals.length){
    sfx('roofNope');
    showToast('지울 지붕이 없어요! 🧹');
    return false;
  }
  const tok = { roof: true };
  const ciSet = new Set();
  for(const r of removals){
    applyUserSet(r.x, r.y, r.z, 0, 0, tok, true);
    for(const ci of chunksAroundList(r.x, r.z)) ciSet.add(ci);
  }
  groupStrokeUndo(tok);
  rebuildChunkList(ciSet);
  refreshWorldFx();
  updateUndoBtn();
  saveNow();
  hlDirty = true;
  if(cutaway) setCutaway(false, true);
  sfx('magic');
  showToast('🧹 지붕만 싹 지웠어요! 벽·가구·바닥은 그대로예요 ✨');
  return true;
}

const btnMagicRoof = document.getElementById('btnMagicRoof');
const roofMenuEl = document.getElementById('roofMenu');
const roofBackEl = document.getElementById('roofBack');
function openRoofMenu(){
  if(!roofMenuEl){ doMagicRoof(); return; }
  roofMenuEl.hidden = false;
  sfx('ui');
}
function closeRoofMenu(){
  if(roofMenuEl) roofMenuEl.hidden = true;
}
if(btnMagicRoof) btnMagicRoof.addEventListener('click', openRoofMenu);
if(roofBackEl) roofBackEl.addEventListener('click', closeRoofMenu);
const roofCloseBtn = document.getElementById('roofClose');
if(roofCloseBtn) roofCloseBtn.addEventListener('click', closeRoofMenu);
[['roofSlope', 'slope'], ['roofFlat', 'flat'], ['roofPink', 'pink'], ['roofClear', 'clear']].forEach(pair => {
  const el = document.getElementById(pair[0]);
  if(el) el.addEventListener('click', () => { closeRoofMenu(); doMagicRoof(pair[1]); });
});

/* ============================================================
   움직이는 랜드마크(대관람차 · 롤러코스터 · 오리배) + 조립형 롤러코스터 카트
============================================================ */
const animItems = new Map();
function syncAnimItems(){
  if(!MEGA || !MEGA.anim || !hasGL) return;
  const wanted = new Map();
  for(const [k, name] of world){
    if(!MEGA.anim.has(name)) continue;
    const d = DK(k);
    wanted.set(k, { x: d[0], y: d[1], z: d[2], name: name, rot: getRot(d[0], d[1], d[2]), scale: getScale(d[0], d[1], d[2]) });
  }
  for(const [k, a] of animItems){
    const w = wanted.get(k);
    if(!w || w.name !== a.name || w.rot !== a.rot || w.scale !== a.scale){
      try { scene.remove(a.inst.group); } catch(err){}
      animItems.delete(k);
    }
  }
  for(const [k, w] of wanted){
    if(animItems.has(k)) continue;
    try {
      const inst = MEGA.anim.build(w.name, w.rot);
      if(!inst) continue;
      inst.group.position.set(w.x + 0.5, w.y, w.z + 0.5);
      inst.group.scale.setScalar(w.scale || 1);
      inst.group.visible = !(cutaway && w.y > cutY);
      scene.add(inst.group);
      animItems.set(k, { name: w.name, rot: w.rot, scale: w.scale || 1, x: w.x, y: w.y, z: w.z, inst: inst });
    } catch(err){}
  }
}
function updateAnimItems(t, dt){
  if(!animItems.size) return;
  for(const a of animItems.values()){
    const vis = !(cutaway && a.y > cutY);
    if(a.inst.group.visible !== vis) a.inst.group.visible = vis;
    if(vis && a.inst.update) a.inst.update(t, dt);
  }
}

const COASTER_RAIL_H = 0.78;
const COASTER_RAILS = { coaster_rail_straight: 1, coaster_rail_curve: 1, coaster_rail_slope: 1 };
const COASTER_SPEED = 0.95;
const coasterState = { path: null, s: 0, dir: 1 };
let coasterCarts = null;
function collectCoasterRails(){
  const rails = new Map();
  for(const [k, name] of world){
    if(!COASTER_RAILS[name]) continue;
    const d = DK(k);
    const x = d[0], y = d[1], z = d[2];
    const rot = getRot(x, y, z) & 3;
    let ports;
    if(name === 'coaster_rail_straight') ports = [{ p: rot, off: 0 }, { p: (rot + 2) & 3, off: 0 }];
    else if(name === 'coaster_rail_curve') ports = [{ p: rot, off: 0 }, { p: (rot + 1) & 3, off: 0 }];
    else ports = [{ p: (rot + 2) & 3, off: 0 }, { p: rot, off: 1 }];
    rails.set(x + ',' + y + ',' + z, { x: x, y: y, z: z, type: name, rot: rot, ports: ports });
  }
  return rails;
}
function coasterConnect(rails, r, portIdx){
  const port = r.ports[portIdx];
  const q = OPPD(port.p);
  const nx = r.x + DIRX[port.p], nz = r.z + DIRZ[port.p];
  for(let dy = 0; dy >= -1; dy--){
    const nb = rails.get(nx + ',' + (r.y + port.off + dy) + ',' + nz);
    if(!nb) continue;
    for(let j = 0; j < 2; j++){
      if(nb.ports[j].p === q && nb.y + nb.ports[j].off === r.y + port.off) return { rail: nb, portIdx: j };
    }
  }
  return null;
}
function buildCoasterPath(){
  const rails = collectCoasterRails();
  if(!rails.size) return null;
  const keyOf = (x, y, z) => x + ',' + y + ',' + z;
  const segLen = (r) => r.type === 'coaster_rail_straight' ? 1.0 : (r.type === 'coaster_rail_curve' ? CURVE_LEN : Math.SQRT2);
  function walk(start, startPi){
    const segs = [];
    let cur = start, pi = startPi;
    const seen = new Set();
    for(let i = 0; i < rails.size + 2; i++){
      const pOutIdx = pi === 0 ? 1 : 0;
      const pIn = cur.ports[pi], pOut = cur.ports[pOutIdx];
      segs.push({ x: cur.x, y: cur.y, z: cur.z, rot: cur.rot, type: cur.type, pIn: pIn.p, pOut: pOut.p, oIn: pIn.off, oOut: pOut.off, len: segLen(cur) });
      const nb = coasterConnect(rails, cur, pOutIdx);
      if(!nb) return { segs: segs, closed: false };
      if(nb.rail === start && nb.portIdx === startPi) return { segs: segs, closed: true };
      const lk = keyOf(nb.rail.x, nb.rail.y, nb.rail.z) + '|' + nb.portIdx;
      if(seen.has(lk)) return { segs: segs, closed: false };
      seen.add(lk);
      cur = nb.rail; pi = nb.portIdx;
    }
    return { segs: segs, closed: false };
  }
  const done = new Set();
  const comps = [];
  for(const [k, r] of rails){
    if(done.has(k)) continue;
    for(let pi = 0; pi < 2; pi++){
      if(coasterConnect(rails, r, pi)) continue;
      const res = walk(r, pi);
      res.segs.forEach(sg => done.add(keyOf(sg.x, sg.y, sg.z)));
      if(res.segs.length >= 2) comps.push(res);
      break;
    }
  }
  for(const [k, r] of rails){
    if(done.has(k)) continue;
    if(!coasterConnect(rails, r, 0) || !coasterConnect(rails, r, 1)) continue;
    const res = walk(r, 0);
    res.segs.forEach(sg => done.add(keyOf(sg.x, sg.y, sg.z)));
    if(res.segs.length >= 2) comps.push(res);
  }
  if(!comps.length) return null;
  let best = null;
  for(const c of comps){
    let total = 0; for(const sg of c.segs) total += sg.len;
    c.total = total;
    if(!best) best = c;
    else if(c.closed && !best.closed) best = c;
    else if(c.closed === best.closed && c.total > best.total) best = c;
  }
  let acc = 0;
  for(const sg of best.segs){ sg.c0 = acc; acc += sg.len; sg.c1 = acc; }
  return { segs: best.segs, closed: best.closed, total: acc };
}
function sampleCoasterPath(path, dist, out){
  const total = path.total;
  if(path.closed) dist = ((dist % total) + total) % total;
  else dist = clamp(dist, 0, total);
  let lo = 0, hi = path.segs.length - 1;
  while(lo < hi){ const mid = (lo + hi) >> 1; if(dist < path.segs[mid].c1) hi = mid; else lo = mid + 1; }
  const sg = path.segs[lo];
  const t = sg.len > 0 ? clamp((dist - sg.c0) / sg.len, 0, 1) : 0;
  const cx = sg.x + 0.5, cz = sg.z + 0.5;
  if(sg.type === 'coaster_rail_curve'){
    const r = sg.rot;
    const cornerX = cx + (DIRX[r] + DIRX[(r + 1) & 3]) * 0.5;
    const cornerZ = cz + (DIRZ[r] + DIRZ[(r + 1) & 3]) * 0.5;
    const phiR = r * Math.PI / 2;
    const phiA = phiR + Math.PI * 1.5;
    const phiB = phiR + Math.PI;
    let phi, dirSign;
    if(sg.pIn === r){ phi = phiA - t * (Math.PI / 2); dirSign = 1; }
    else { phi = phiB + t * (Math.PI / 2); dirSign = -1; }
    out.x = cornerX + 0.5 * Math.cos(phi);
    out.z = cornerZ + 0.5 * Math.sin(phi);
    out.y = sg.y + COASTER_RAIL_H;
    out.tx = Math.sin(phi) * dirSign; out.ty = 0; out.tz = -Math.cos(phi) * dirSign;
  } else {
    const dx = DIRX[sg.pIn], dz = DIRZ[sg.pIn];
    out.x = cx + dx * (0.5 - t);
    out.z = cz + dz * (0.5 - t);
    out.y = sg.y + COASTER_RAIL_H + sg.oIn + (sg.oOut - sg.oIn) * t;
    out.tx = -dx; out.tz = -dz;
    out.ty = (sg.type === 'coaster_rail_slope') ? (sg.oOut - sg.oIn) : 0;
  }
  return out;
}
function ensureCoasterCarts(){
  if(coasterCarts || !MEGA || !MEGA.coasterCart || !hasGL) return;
  try {
    coasterCarts = [];
    for(const kind of ['a', 'b']){
      const grp = new T.Group();
      const m = new T.Mesh(MEGA.coasterCart(kind), matColor);
      m.castShadow = true; m.receiveShadow = true;
      grp.add(m); grp.visible = false; grp.up.set(0, 1, 0);
      scene.add(grp); coasterCarts.push(grp);
    }
  } catch(err){ coasterCarts = null; }
}
const _ckV = new T.Vector3();
function updateCoasterCarts(now){
  if(!coasterCarts) return;
  const path = coasterState.path;
  if(!path){ for(const g of coasterCarts) g.visible = false; return; }
  const offs = [0, 0.6];
  const out = {};
  for(let i = 0; i < coasterCarts.length; i++){
    let d = coasterState.s - offs[i] * coasterState.dir;
    if(path.closed) d = ((d % path.total) + path.total) % path.total;
    else d = clamp(d, 0, path.total);
    sampleCoasterPath(path, d, out);
    const g = coasterCarts[i];
    g.position.set(out.x, out.y + 0.06, out.z);
    _ckV.set(out.x + out.tx, out.y + 0.06 + out.ty, out.z + out.tz);
    g.lookAt(_ckV);
    g.visible = true;
  }
}
function rebuildCoasterPath(keepS){
  let path = null;
  try { path = buildCoasterPath(); } catch(err){ path = null; }
  coasterState.path = path;
  if(path){
    if(!keepS) coasterState.s = 0;
    coasterState.s = path.closed ? ((coasterState.s % path.total) + path.total) % path.total : clamp(coasterState.s, 0, path.total);
  } else coasterState.s = 0;
  ensureCoasterCarts();
  updateCoasterCarts(performance.now());
}

function ensureTrainObjects(){
  if(trainState.engine || !MEGA || !hasGL) return;
  try {
    const mat = new T.MeshLambertMaterial({ vertexColors: true });
    const matG = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const mkg = (kind) => {
      const tg = MEGA.trainGeometry(kind);
      const grp = new T.Group();
      const m = new T.Mesh(tg.geo, mat);
      m.castShadow = true; m.receiveShadow = true;
      grp.add(m);
      if(tg.glow){ grp.add(new T.Mesh(tg.glow, matG)); }
      grp.visible = false;
      scene.add(grp);
      return grp;
    };
    trainState.engine = mkg('engine');
    trainState.cars = [mkg('carPink'), mkg('carYellow')];
    for(let i = 0; i < 4; i++){
      const sm = new T.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
      const sp = new T.Sprite(sm);
      sp.scale.setScalar(0.4); sp.visible = false;
      scene.add(sp);
      trainState.smoke.push(sp);
    }
  } catch(err){ trainState.engine = null; }
}
function syncTrainUI(){
  if(!btnTrain) return;
  const ok = !!trainState.path;
  btnTrain.classList.toggle('on', ok && trainState.running);
  btnTrain.classList.toggle('dim', !ok);
  btnTrain.setAttribute('aria-pressed', (ok && trainState.running) ? 'true' : 'false');
}
function rebuildTrainPath(keepS){
  let path = null;
  try { path = buildTrainPath(); } catch(err){ path = null; }
  trainState.path = path;
  trainState.ok = !!path;
  if(path){
    trainState.closed = path.closed;
    trainState.total = path.total;
    if(!keepS){ trainState.s = path.closed ? path.total * 0.30 : 0.15; trainState.dir = 1; }
    trainState.s = path.closed ? ((trainState.s % path.total) + path.total) % path.total : clamp(trainState.s, 0.15, Math.max(0.15, path.total - 0.15));
  } else {
    trainState.s = 0;
  }
  syncTrainUI();
  updateTrainTransform(performance.now());
}
function updateTrainTransform(now){
  const st = trainState;
  if(!st.engine) return;
  const path = st.path;
  if(!path){
    st.engine.visible = false;
    for(const c of st.cars) c.visible = false;
    for(const sp of st.smoke) sp.visible = false;
    return;
  }
  const offs = [0, 0.39, 0.78];
  const groups = [st.engine, st.cars[0], st.cars[1]];
  for(let i = 0; i < groups.length; i++){
    const p = sampleTrainPath(path, st.s - offs[i] * st.dir, {});
    const g = groups[i];
    g.position.set(p.x, p.y + 0.14, p.z);
    g.rotation.y = Math.atan2(-p.tz * st.dir, p.tx * st.dir);
    g.visible = true;
  }
  const ep = groups[0].position, th = groups[0].rotation.y;
  const sc = MEGA.TRAIN_SCALE || 0.58;
  const offX = 0.32 * sc, offY = 0.8 * sc;
  const wx = ep.x + Math.cos(th) * offX;
  const wz = ep.z - Math.sin(th) * offX;
  const wy = ep.y + offY;
  for(let i = 0; i < st.smoke.length; i++){
    const sp = st.smoke[i];
    const ph = (((now * 0.00042) + i / st.smoke.length) % 1);
    sp.visible = st.running;
    sp.position.set(wx + Math.sin(ph * 5.2 + i * 1.9) * 0.12 * ph, wy + ph * 0.5, wz + Math.cos(ph * 4.1 + i * 1.3) * 0.08 * ph);
    sp.scale.setScalar(0.2 + ph * 0.48);
    sp.material.opacity = (1 - ph) * 0.72;
  }
}
function toggleTrain(){
  if(!trainState.path){ showToast('🚂 레일을 먼저 이어서 놓아 주세요!'); sfx('nope'); return; }
  trainState.running = !trainState.running;
  syncTrainUI();
  savePrefs();
  sfx('ui');
  showToast(trainState.running ? '🚂 기차 출발! 칙칙폭폭~' : '⏸ 기차를 멈췄어요');
}
if(btnTrain) btnTrain.addEventListener('click', toggleTrain);

/* ============================================================
   🏙️ 도로·도시 — 자동 주행 자동차 · 3색 신호등 · 육교 산책 미니미
============================================================ */
const CITY_ROADSET = { road_straight: 1, road_corner: 1, road_cross: 1, crosswalk: 1, overpass: 1 };
const CITY_CAR_KEYS = { mini_car_red: 1, mini_car_blue: 1, school_bus: 1, police_car: 1 };
const CITY_MINI_KEYS = { mini_dad: 1, mini_mom: 1, mini_sister: 1, mini_brother: 1, mini_baby: 1,
  police_officer: 1, firefighter: 1, doctor: 1, nurse: 1, barista: 1, teacher: 1, student: 1, courier: 1, walk_dog: 1, neighbor_cat: 1,
  neighbor_momo: 1, neighbor_coco: 1, neighbor_lulu: 1, neighbor_bori: 1, neighbor_minki: 1, neighbor_totto: 1, neighbor_kongi: 1, neighbor_bambi: 1 };
/* 걷는 속도(칸/초) — 가족·직업·반려동물·이웃 모두 활발하게 */
const CITY_MINI_SPEED = { mini_baby: 0.78, mini_sister: 1.06, mini_brother: 1.1, student: 1.14, walk_dog: 1.42, neighbor_cat: 1.3 };
/* 탭으로 콕 집을 때의 몸 중심 높이·반지름 (기본 = 사람 미니미). 크기(scale)를 곱해서 쓴다 */
const CITY_MINI_PICK = { walk_dog: { y: 0.24, r: 0.36 }, neighbor_cat: { y: 0.2, r: 0.3 } };
const CITY_TILE = {   // 얇은 바닥 타일: 높이 · 차도 여부 · 육교 여부
  road_straight: { h: 0.07, drive: 1 },
  road_corner:   { h: 0.07, drive: 1 },
  road_cross:    { h: 0.07, drive: 1 },
  crosswalk:     { h: 0.07, drive: 1 },
  parking_lot:   { h: 0.07, drive: 1 },
  sidewalk:      { h: 0.11, drive: 0 },
  overpass:      { h: 0.07, drive: 1, over: 1 }
};
const OVER_DECK = 1.03, OVER_EDGE = 1.0, OVER_RUN = 0.5;   // 육교 데크 높이 · 계단 시작(칸 중심에서) · 계단 가로 폭
const CITY_STOP_S = 0.32;                      // 정지선 앞에서 멈추는 위치 (칸 중심에서 다음 칸 쪽 거리)
const CITY_ACC = 2.2, CITY_DEC = 2.8;
const CDX = [1, 0, -1, 0], CDZ = [0, 1, 0, -1];   // 0:+X 1:+Z 2:-X 3:-Z
const CITY_CAR_SPEED = { mini_car_red: 1.22, mini_car_blue: 1.16, school_bus: 1.0, police_car: 1.42 };
function cityIsName(n){ return !!(n && (CITY_ROADSET[n] || CITY_CAR_KEYS[n] || CITY_MINI_KEYS[n] || n === 'traffic_light')); }
function citySKey(x, y, z){ return x + ',' + y + ',' + z; }
function cityBridgeAxis(rot){ return (rot & 1) ? 'z' : 'x'; }
function cityRoadDirs(name, rot){
  rot = rot & 3;
  if(name === 'road_straight' || name === 'crosswalk') return (rot & 1) ? [1, 3] : [0, 2];
  if(name === 'road_corner') return [rot, (rot + 3) & 3];
  if(name === 'road_cross') return [0, 1, 2, 3];
  if(name === 'overpass') return (rot & 1) ? [0, 2] : [1, 3];   // 다리는 로컬 X축 → 차는 그 아래(직각)로 통과
  return [];
}
const cityState = {
  roads: new Map(),    // "x,y,z" -> { x, y, z, name, rot, dirs, ctrlK|null }
  roadList: [],
  lights: new Map(),   // K -> { x, y, z, k }
  cars: new Map(),     // K -> agent
  minis: new Map(),    // K -> agent
  sayLog: []           // 최근에 띄운 일상 말풍선 기록(테스트·진단용)
};
function cityRoadNb(cell, d){
  if(!cell || cell.dirs.indexOf(d) < 0) return null;
  const nb = cityState.roads.get(citySKey(cell.x + CDX[d], cell.y, cell.z + CDZ[d]));
  if(!nb || nb.dirs.indexOf((d + 2) & 3) < 0) return null;
  return nb;
}
function cityAngLerp(a, b, k){
  let d = b - a;
  while(d > Math.PI) d -= Math.PI * 2;
  while(d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}

/* ---- 말풍선 ---- */
const talkEl = document.getElementById('talk');
const talkTxtEl = document.getElementById('talkTxt');
let talkUntil = 0, talkAnchor = null, talkAgent = null;
function cityBubble(text, wx, wy, wz, ms, agent){
  if(!talkEl || !talkTxtEl) return;
  talkTxtEl.textContent = text;
  talkEl.hidden = false;
  talkAnchor = { x: wx, y: wy, z: wz };
  talkAgent = agent || null;
  talkUntil = performance.now() + (ms || 1400);
}
const _bubV = new T.Vector3();
function cityUpdateBubble(now){
  if(!talkEl || !talkTxtEl) return;
  if(!talkAnchor || now > talkUntil){
    if(!talkEl.hidden) talkEl.hidden = true;
    talkAnchor = null; talkAgent = null;
    return;
  }
  if(talkAgent){ talkAnchor.x = talkAgent.px; talkAnchor.y = (talkAgent.feetNow !== undefined ? talkAgent.feetNow : talkAgent.feet) + 0.86 * (talkAgent.scale || 1); talkAnchor.z = talkAgent.pz; }
  _bubV.set(talkAnchor.x, talkAnchor.y, talkAnchor.z).project(camera);
  const r = canvas.getBoundingClientRect();
  const sx = r.left + (_bubV.x * 0.5 + 0.5) * r.width;
  const sy = r.top + (-_bubV.y * 0.5 + 0.5) * r.height;
  talkEl.style.left = sx.toFixed(1) + 'px';
  talkEl.style.top = (sy - 8).toFixed(1) + 'px';
}

/* ---- 바닥 타일 높이 & 미니미 설 자리 ---- */
/* 납작한 소품(둥근 러그 등)·카펫 모델은 밟고 걸어 다닐 수 있는 바닥으로 취급 */
const _cityFlatCache = new Map();
function cityFlatItemTop(name, cellY){
  if(!MEGA || !MEGA.getBounds) return null;
  let b = _cityFlatCache.get(name);
  if(b === undefined){ try { b = MEGA.getBounds(name, 0, 1); } catch(e){ b = null; } _cityFlatCache.set(name, b); }
  if(!b || !(b.y1 > 0) || b.y1 > 0.34) return null;
  return cellY + b.y1;
}
const CITY_FLAT_MODELS = { carpet: 0.078 };
const CITY_DOOR_PASS = { door: 1, arch_door: 1, sliding_door: 1 };
function cityAirFree(x, y, z){
  const n = getB(x, y, z);
  if(!n) return true;
  if(CITY_MINI_KEYS[n] || CITY_CAR_KEYS[n]) return true;   // 움직이는 캐릭터가 놓인 칸은 빈 공기로 취급
  if(CITY_DOOR_PASS[n] && openCells.has(K(x, y, z))) return true;   // 열린 문은 통과할 수 있다
  const def = BLOCKS[n];
  if(def && def.kind === 'item' && cityFlatItemTop(n, 0) !== null) return true;   // 러그 같은 납작 소품 위
  if(def && def.kind === 'model' && CITY_FLAT_MODELS[n] !== undefined) return true;   // 카펫
  return false;
}
function citySurfaceTop(name, cellY){
  const t = CITY_TILE[name];
  if(t){ if(t.over) return null; return cellY + t.h; }
  const def = BLOCKS[name];
  if(!def) return null;
  if(def.kind === 'cube') return cellY + 1;
  if(def.kind === 'half') return cellY + 0.5;      // 반블록(0.5칸) 바닥·계단도 설 수 있다
  if(def.kind === 'slab') return cellY + 0.16;
  if(def.kind === 'item'){ const ft = cityFlatItemTop(name, cellY); if(ft !== null) return ft; }
  if(def.kind === 'model' && CITY_FLAT_MODELS[name] !== undefined) return cellY + CITY_FLAT_MODELS[name];
  return null;
}
function cityStandAt(x, z, airY, feetRef){
  let best = null;
  for(let a = airY - 1; a <= airY + 1; a++){
    if(a < KY0 || a > KY1) continue;
    if(!cityAirFree(x, a, z)) continue;
    const below = getB(x, a - 1, z);
    if(!below) continue;
    const top = citySurfaceTop(below, a - 1);
    if(top === null) continue;
    const diff = Math.abs(top - feetRef);
    if(diff > 0.75) continue;
    if(!best || diff < best.diff) best = { airY: a, feet: top, diff: diff };
  }
  return best;
}
function cityStandAtPlacement(x, y, z){
  for(const a of [y, y - 1]){
    if(a < KY0 || a > KY1) continue;
    if(!cityAirFree(x, a, z)) continue;
    const below = getB(x, a - 1, z);
    if(!below) continue;
    if(below === 'overpass') return { airY: a, feet: (a - 1) + 0.07 + OVER_DECK, over: true };
    const t = citySurfaceTop(below, a - 1);
    if(t !== null) return { airY: a, feet: t };
  }
  return null;
}
function cityOverNear(nx, nz, airY, refFeet){
  for(const b of [airY, airY - 1]){
    if(getB(nx, b, nz) !== 'overpass') continue;
    if(!cityAirFree(nx, b + 1, nz)) continue;
    if(Math.abs((b + 0.07) - refFeet) > 0.75) continue;
    return b;
  }
  return null;
}

/* ---- 차량 에이전트 ---- */
function cityChooseDir(cell, comeDir){
  const opts = [];
  for(const d of cell.dirs){
    if(!cityRoadNb(cell, d)) continue;
    if(comeDir >= 0 && d === ((comeDir + 2) & 3)) continue;
    opts.push(d);
  }
  if(!opts.length){
    if(comeDir >= 0 && cityRoadNb(cell, (comeDir + 2) & 3)) return (comeDir + 2) & 3;   // 막다른 길: 유턴
    return -1;
  }
  if(comeDir < 0) return opts[0];
  if(opts.indexOf(comeDir) >= 0) return comeDir;          // 직진 우선
  if(opts.indexOf((comeDir + 1) & 3) >= 0) return (comeDir + 1) & 3;
  if(opts.indexOf((comeDir + 3) & 3) >= 0) return (comeDir + 3) & 3;
  return opts[0];
}
function cityAttachCar(a){
  const kd = DK(a.k);
  const x = kd[0], y = kd[1], z = kd[2];
  a.onRoad = false; a.v = 0; a.s = 0; a.dir = -1; a.prevDir = -1;
  a.cellKey = null; a.nextKey = null;
  a.px = x + 0.5; a.pz = z + 0.5; a.py = y;
  a.heading = -(getRot(x, y, z) & 3) * Math.PI / 2;
  let start = cityState.roads.get(citySKey(x, y - 1, z)) || null;
  if(!start){
    let best = null, bd = 1e9;
    for(const R of cityState.roadList){
      if(Math.abs(R.y - (y - 1)) > 1) continue;
      const d = Math.abs(R.x - x) + Math.abs(R.z - z);
      if(d < bd){ bd = d; best = R; }
    }
    if(best && bd <= 10) start = best;
  }
  if(!start || !start.dirs.some(d => cityRoadNb(start, d))) return;
  a.onRoad = true;
  a.cellKey = citySKey(start.x, start.y, start.z);
  const d0 = cityChooseDir(start, -1);
  if(d0 < 0){ a.onRoad = false; a.cellKey = null; return; }
  a.dir = d0;
  a.heading = Math.atan2(-CDZ[d0], CDX[d0]);
  a.s = 0; a.v = 0;
}
function cityUpdateCars(t, dt){
  const roads = cityState.roads;
  for(const a of cityState.cars.values()){
    const inst = a.inst;
    if(!inst) continue;
    const g = inst.group;
    const kd = DK(a.k);
    if(!a.onRoad || !a.cellKey || !roads.has(a.cellKey)){
      if(cityState.roadList.length && !a.onRoad) cityAttachCar(a);
      if(a.onRoad) continue;
      g.position.set(kd[0] + 0.5, kd[1], kd[2] + 0.5);
      g.rotation.y = -(getRot(kd[0], kd[1], kd[2]) & 3) * Math.PI / 2;
      if(inst.setMoving) inst.setMoving(false);
      continue;
    }
    let cell = roads.get(a.cellKey);
    if(a.dir < 0 || !cityRoadNb(cell, a.dir)){
      const nd = cityChooseDir(cell, -1);
      if(nd < 0){ a.onRoad = false; continue; }
      a.dir = nd; a.prevDir = -1; a.s = 0; a.v = 0;
    }
    const nb = cityRoadNb(cell, a.dir);
    const cruise = a.cruise;
    let targetV = cruise;
    let redStop = false;
    a.waiting = false;
    if(nb && nb.ctrlK !== null && nb.ctrlK !== undefined && a.s <= CITY_STOP_S + 0.002){
      const li = animItems.get(nb.ctrlK);
      const ph = (li && li.inst && li.inst.getPhase) ? li.inst.getPhase() : 'green';
      if(ph !== 'green'){
        redStop = true;
        a.waiting = true;
        const dist = CITY_STOP_S - a.s;
        if(dist > 0.004) targetV = Math.min(targetV, Math.sqrt(Math.max(0, 2 * CITY_DEC * dist)));
        else targetV = 0;
      }
    }
    if(redStop && a.s >= CITY_STOP_S - 0.004 && a.v < 0.06){
      a.v = 0; a.s = CITY_STOP_S;           // 정지선에 딱 멈춤
    } else {
      if(a.v < targetV) a.v = Math.min(targetV, a.v + CITY_ACC * dt);
      else a.v = Math.max(targetV, a.v - CITY_DEC * dt);
      let ns = a.s + a.v * dt;
      if(redStop && a.s < CITY_STOP_S && ns >= CITY_STOP_S){ ns = CITY_STOP_S; a.v = 0; }   // 큰 dt에도 정지선을 넘지 않음
      a.s = ns;
    }
    if(a.s >= 1){
      const arrived = nb;
      if(arrived){
        a.cellKey = citySKey(arrived.x, arrived.y, arrived.z);
        a.prevDir = a.dir;
        a.s = 0;
        const nd = cityChooseDir(arrived, a.dir);
        if(nd >= 0) a.dir = nd;
        else { a.dir = -1; a.v = 0; }
      } else { a.s = 1; a.v = 0; }
      cell = roads.get(a.cellKey) || cell;
    }
    const cur = roads.get(a.cellKey) || cell;
    const d = a.dir;
    let px = cur.x + 0.5, pz = cur.z + 0.5;
    if(d >= 0){ px += CDX[d] * a.s; pz += CDZ[d] * a.s; }
    // 오른쪽 차선 오프셋 (회전할 때는 부드럽게 섞기)
    let ox = 0, oz = 0;
    if(d >= 0){
      const rx = -CDZ[d], rz = CDX[d];
      let px0 = rx, pz0 = rz;
      if(a.prevDir >= 0 && a.prevDir !== d){
        const k = Math.min(1, a.s / 0.45);
        px0 = (-CDZ[a.prevDir]) * (1 - k) + rx * k;
        pz0 = (CDX[a.prevDir]) * (1 - k) + rz * k;
      }
      ox = px0 * 0.17; oz = pz0 * 0.17;
    }
    const gy = cur.y + 0.07;
    g.position.set(px + ox, gy, pz + oz);
    if(d >= 0){
      const want = Math.atan2(-CDZ[d], CDX[d]);
      a.heading = cityAngLerp(a.heading, want, dt * 9);
    }
    g.rotation.y = a.heading;
    a.px = px + ox; a.py = gy; a.pz = pz + oz;
    if(inst.setMoving) inst.setMoving(a.v > 0.04);
  }
}

/* ---- 미니미 에이전트 — 도로 근처는 도로변 산책, 집 안·마당·잔디는 자유 보행(BFS) ---- */
const CITY_ROAM_R = 18;        // 자유 보행 탐색 반경(칸) — 25×20 대저택 마루도 가로지를 만큼 넉넉하게
const CITY_ROAM_MAX = 900;     // 한 번에 살펴보는 최대 칸 수 (성능 상한)
function cityRoadNear(x, y, z){
  // 주변 2칸 안에 도로 타일이 있으면 "도로변 산책 모드" (예전 규칙 그대로)
  for(let dx = -2; dx <= 2; dx++){
    for(let dz = -2; dz <= 2; dz++){
      if(Math.abs(dx) + Math.abs(dz) > 2) continue;
      for(let dy = -2; dy <= 0; dy++){
        const n = getB(x + dx, y + dy, z + dz);
        if(n && CITY_ROADSET[n]) return true;
      }
    }
  }
  return false;
}
function cityRoadDriveBlock(x, y, z){
  const n = getB(x, y, z);
  return n === 'road_straight' || n === 'road_corner' || n === 'road_cross';
}
function cityMiniCreate(k, name, x, y, z){
  const sp = cityStandAtPlacement(x, y, z);
  const feet = sp ? sp.feet : y;
  const a = {
    k, name, inst: null, scale: 1,
    cx: x, cy: sp ? sp.airY : y, cz: z,
    feet: feet, feetNow: feet,
    px: x + 0.5, pz: z + 0.5,
    s: 1, dir: -1, walking: false,
    heading: 0, headingWant: 0,
    idleT: 0.3 + Math.random() * 1.0,
    specT: 3 + Math.random() * 6,
    sayT: 3 + Math.random() * 8,
    baseSpeed: CITY_MINI_SPEED[name] || 0.98,
    fpx: x + 0.5, fpz: z + 0.5, tpx: x + 0.5, tpz: z + 0.5,
    fromBase: 0, toBase: 0, toFeet: 0, toCell: null, toOver: false, overInfo: null,
    mode: 'roam', path: null, pi: 0, tripCount: 0, lastTrip: null, lastSay: ''
  };
  a.fromBase = a.feet; a.toBase = a.feet; a.toFeet = a.feet;
  a.mode = cityRoadNear(x, y, z) ? 'road' : 'roam';
  return a;
}
function cityMiniOptions(a){
  const out = [];
  const onOver = getB(a.cx, a.cy - 1, a.cz) === 'overpass';
  if(onOver){
    const oy = a.cy - 1;
    const axis = cityBridgeAxis(getRot(a.cx, oy, a.cz));
    const dirs = axis === 'x' ? [0, 2] : [1, 3];
    for(const d of dirs){
      const nx = a.cx + CDX[d], nz = a.cz + CDZ[d];
      if(!inGrid(nx, nz)) continue;
      const sp = cityStandAt(nx, nz, a.cy, a.feet - OVER_DECK);
      if(!sp) continue;
      out.push({ d: d, cell: { x: nx, y: sp.airY, z: nz }, feet: sp.feet, over: false });
    }
    return out;
  }
  for(let d = 0; d < 4; d++){
    const nx = a.cx + CDX[d], nz = a.cz + CDZ[d];
    if(!inGrid(nx, nz)) continue;
    const ob = cityOverNear(nx, nz, a.cy, a.feet);
    if(ob !== null){
      const axis = cityBridgeAxis(getRot(nx, ob, nz));
      const alongX = (d === 0 || d === 2);
      if((axis === 'x') === alongX){
        const fx = nx + CDX[d], fz = nz + CDZ[d];
        const far = inGrid(fx, fz) ? cityStandAt(fx, fz, ob + 1, ob + 0.07) : null;
        if(far) out.push({ d: d, cell: { x: nx, y: ob + 1, z: nz }, feet: ob + 0.07, over: true });
      }
      continue;
    }
    const sp = cityStandAt(nx, nz, a.cy, a.feet);
    if(!sp) continue;
    const belowN = getB(nx, sp.airY - 1, nz);
    if(belowN === 'road_straight' || belowN === 'road_corner' || belowN === 'road_cross') continue;
    out.push({ d: d, cell: { x: nx, y: sp.airY, z: nz }, feet: sp.feet, over: false });
  }
  return out;
}
function cityMiniStart(a, opt){
  const fromOver = getB(a.cx, a.cy - 1, a.cz) === 'overpass';
  a.fpx = a.cx + 0.5; a.fpz = a.cz + 0.5;
  a.tpx = opt.cell.x + 0.5; a.tpz = opt.cell.z + 0.5;
  a.fromBase = fromOver ? (a.cy - 1 + 0.07) : a.feet;
  a.toBase = opt.over ? (opt.cell.y - 1 + 0.07) : opt.feet;
  a.toFeet = opt.over ? (opt.cell.y - 1 + 0.07 + OVER_DECK) : opt.feet;
  a.toCell = opt.cell; a.toOver = !!opt.over;
  a.overInfo = null;
  if(opt.over){
    const oy = opt.cell.y - 1;
    a.overInfo = { cx: opt.cell.x, cz: opt.cell.z, axis: cityBridgeAxis(getRot(opt.cell.x, oy, opt.cell.z)) };
  } else if(fromOver){
    a.overInfo = { cx: a.cx, cz: a.cz, axis: cityBridgeAxis(getRot(a.cx, a.cy - 1, a.cz)) };
  }
  a.dir = opt.d;
  a.s = 0;
  a.walking = true;
  a.speed = a.baseSpeed * (a.overInfo ? 0.85 : 1);
  a.headingWant = Math.atan2(CDX[opt.d], CDZ[opt.d]);
}
/* ---- 자유 보행: 이웃 칸에 설 수 있는지 (같은 높이 또는 1칸 단차까지 · 벽·가구·물·울타리·차도·닫힌 문은 막힘 · 열린 문은 통과) ---- */
function cityRoamStep(c, nx, nz){
  if(!inGrid(nx, nz)) return null;
  for(const dy of [0, 1, -1]){
    const ay = c.y + dy;
    if(ay < KY0 || ay > KY1) continue;
    if(!cityAirFree(nx, ay, nz)) continue;
    const below = getB(nx, ay - 1, nz);
    if(!below || below === 'overpass') continue;
    const top = citySurfaceTop(below, ay - 1);
    if(top === null) continue;
    if(Math.abs(top - c.feet) > 1.05) continue;
    if(cityRoadDriveBlock(nx, ay - 1, nz)) continue;
    return { x: nx, y: ay, z: nz, feet: top };
  }
  return null;
}
/* 현재 칸에서 걸어갈 수 있는 칸들을 BFS로 넓게 살펴보고, 먼 쪽 목적지까지의 경로를 돌려준다 */
function cityRoamPlan(a){
  const startK = a.cx + ',' + a.cy + ',' + a.cz;
  const startN = { x: a.cx, y: a.cy, z: a.cz, feet: a.feet, d: 0, p: null, k: startK };
  const nodes = new Map();
  nodes.set(startK, startN);
  const q = [startN];
  let maxD = 0;
  for(let qi = 0; qi < q.length && nodes.size < CITY_ROAM_MAX; qi++){
    const c = q[qi];
    if(c.d >= CITY_ROAM_R) continue;
    for(let d = 0; d < 4; d++){
      const st = cityRoamStep(c, c.x + CDX[d], c.z + CDZ[d]);
      if(!st) continue;
      const kk = st.x + ',' + st.y + ',' + st.z;
      if(nodes.has(kk)) continue;
      const nd = { x: st.x, y: st.y, z: st.z, feet: st.feet, d: c.d + 1, p: c, k: kk };
      nodes.set(kk, nd); q.push(nd);
      if(nd.d > maxD) maxD = nd.d;
    }
  }
  if(maxD < 1) return null;
  const minD = Math.max(2, Math.ceil(maxD * 0.55));
  const pool = [];
  for(const n of nodes.values()) if(n.d >= minD) pool.push(n);
  if(!pool.length) return null;
  const tgt = pool[(Math.random() * pool.length) | 0];
  const path = [];
  for(let n = tgt; n && n !== startN; n = n.p) path.push({ x: n.x, y: n.y, z: n.z, feet: n.feet });
  path.reverse();
  return { path: path, dist: tgt.d, maxD: maxD, explored: nodes.size };
}
function cityMiniArrive(a){
  a.px = a.cx + 0.5; a.pz = a.cz + 0.5;
  a.path = null; a.pi = 0; a.walking = false; a.s = 1; a.stormBoost = false;
  a.idleT = 0.3 + Math.random() * 0.9;
  if(Math.random() < 0.28 && a.inst && a.inst.greet) a.inst.greet(0.9 + Math.random() * 0.5);
}
function cityUpdateRoam(a, dt){
  const wp = a.path[a.pi];
  if(!cityAirFree(wp.x, wp.y, wp.z)){      // 걷는 중에 길이 막혔으면(가구를 새로 놓음) 제자리로
    a.path = null; a.pi = 0; a.walking = false; a.stormBoost = false;
    a.px = a.cx + 0.5; a.pz = a.cz + 0.5; a.feetNow = a.feet; a.idleT = 0.25; a.s = 1;
    return;
  }
  const tx = wp.x + 0.5, tz = wp.z + 0.5;
  const dx = tx - a.px, dz = tz - a.pz;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const step = a.baseSpeed * (a.stormBoost ? 1.9 : 1) * dt;
  if(dist <= step || dist < 1e-4){
    a.px = tx; a.pz = tz;
    a.cx = wp.x; a.cy = wp.y; a.cz = wp.z;
    a.feet = wp.feet; a.feetNow = wp.feet;
    a.pi++;
    if(a.pi >= a.path.length){ a.walking = false; a.s = 1; a.tripCount++; a.stormBoost = false; cityMiniArrive(a); }
  } else {
    a.px += dx / dist * step; a.pz += dz / dist * step;
    a.headingWant = Math.atan2(dx, dz);
    a.feetNow += (wp.feet - a.feetNow) * Math.min(1, dt * 9);
  }
}
function cityMiniIdle(a, dt, t, inst, kd){
  a.feetNow = a.feet;
  // 바닥이 사라졌으면 설 자리를 다시 찾기
  const below = getB(a.cx, a.cy - 1, a.cz);
  if(below !== 'overpass'){
    const t2 = below ? citySurfaceTop(below, a.cy - 1) : null;
    if(t2 === null){
      const sp = cityStandAtPlacement(a.cx, a.cy + 1, a.cz);
      if(sp){ a.cy = sp.airY; a.feet = sp.feet; a.feetNow = sp.feet; }
    } else if(Math.abs(t2 - a.feet) > 0.001){ a.feet = t2; a.feetNow = t2; }
  }
  a.idleT -= dt;
  a.specT -= dt;
  a.sayT -= dt;
  if(a.specT <= 0){
    a.specT = 6 + Math.random() * 8;
    if(inst && inst.greet) inst.greet(0.9 + Math.random() * 0.4);
  }
  if(a.sayT <= 0){
    a.sayT = 8 + Math.random() * 9;
    citySayShow(a, citySayPick(a), 2100);
  }
  const busy = inst && inst.isGreeting && inst.isGreeting();
  if(a.idleT > 0 || busy) return;
  /* 🌀 태풍: 도로변 산책 대신 가까운 집·건물 쪽으로 총알같이 대피 */
  if(sim.weather === 'typhoon'){
    a.mode = 'roam';
    const sp = cityStormPlan(a);
    if(sp && sp.path.length){
      a.path = sp.path; a.pi = 0; a.walking = true; a.stormBoost = true;
      const last = sp.path[sp.path.length - 1];
      a.lastTrip = { from: [a.cx, a.cz], to: [last.x, last.z], dist: sp.dist, storm: true };
      return;
    }
    const pl = cityRoamPlan(a);
    if(pl){ a.path = pl.path; a.pi = 0; a.walking = true; a.stormBoost = true; }
    else a.idleT = 0.5;
    return;
  }
  a.mode = cityRoadNear(a.cx, a.cy, a.cz) ? 'road' : 'roam';
  if(a.mode === 'road'){
    const opts = cityMiniOptions(a);
    if(opts.length){
      const fwd = opts.filter(o => o.d !== ((a.dir + 2) & 3));
      const pool = (fwd.length && Math.random() < 0.82) ? fwd : opts;
      cityMiniStart(a, pool[(Math.random() * pool.length) | 0]);
    } else a.idleT = 1.6;
    return;
  }
  const plan = cityRoamPlan(a);
  if(plan){
    a.path = plan.path; a.pi = 0; a.walking = true;
    const last = plan.path[plan.path.length - 1];
    a.lastTrip = { from: [a.cx, a.cz], to: [last.x, last.z], dist: plan.dist, maxD: plan.maxD, explored: plan.explored };
  } else {
    // 갈 곳이 없으면 잠시 멈춰 두리번거리기
    a.idleT = 1.1 + Math.random() * 0.8;
    a.headingWant = Math.random() * Math.PI * 2;
  }
}
function cityUpdateMinis(t, dt){
  for(const a of cityState.minis.values()){
    const inst = a.inst;
    const kd = DK(a.k);
    if(a.mode === 'roam'){
      if(a.path && a.pi < a.path.length) cityUpdateRoam(a, dt);
      else { a.walking = false; cityMiniIdle(a, dt, t, inst, kd); }
    } else if(a.s < 1){
      // ---- 도로변 산책(기존 규칙): 이웃 칸 중심으로 아장아장 ----
      a.walking = true;
      a.s += dt * a.speed;
      const k = Math.min(1, a.s);
      a.px = a.fpx + (a.tpx - a.fpx) * k;
      a.pz = a.fpz + (a.tpz - a.fpz) * k;
      let feet = a.fromBase + (a.toBase - a.fromBase) * k;
      if(a.overInfo){
        const u = a.overInfo.axis === 'x' ? (a.px - (a.overInfo.cx + 0.5)) : (a.pz - (a.overInfo.cz + 0.5));
        const tt = clamp((OVER_EDGE - Math.abs(u)) / OVER_RUN, 0, 1);
        feet += OVER_DECK * tt;
      }
      a.feetNow = feet;
      if(a.s >= 1){
        a.s = 1; a.walking = false;
        a.px = a.tpx; a.pz = a.tpz;
        if(a.toCell){ a.cx = a.toCell.x; a.cy = a.toCell.y; a.cz = a.toCell.z; }
        a.feet = a.toFeet; a.feetNow = a.toFeet;
        a.idleT = 0.25 + Math.random() * 1.05;
        a.overInfo = null;
        a.tripCount++;
      }
    } else {
      a.walking = false;
      cityMiniIdle(a, dt, t, inst, kd);
    }
    if(inst){
      const g = inst.group;
      g.position.set(a.px, a.feetNow, a.pz);
      a.heading = cityAngLerp(a.heading, a.headingWant, dt * 10);
      g.rotation.y = a.heading;
      if(inst.setMoving) inst.setMoving(!!a.walking);
      if(a._umb && a._umb.visible){
        /* 🌂 우산 살랑살랑 (태풍엔 더 크게 휘청) */
        const sw = sim.weather === 'typhoon' ? 0.3 : 0.075;
        const ph = (a.k % 13) * 0.37;
        a._umb.rotation.z = Math.sin(t * (sim.weather === 'typhoon' ? 5.2 : 2.6) + ph) * sw;
        a._umb.rotation.x = Math.cos(t * 2.1 + ph) * sw * 0.6;
        a._umb.position.y = (a._umb.userData.baseY || 0.95) + Math.abs(Math.sin(t * 2.4 + ph)) * 0.012;
      }
    }
  }
}

/* ---- 💬 주민 일상 말풍선 (최대 6개 DOM 라벨이 머리 위를 따라다니다 잠깐씩 사라짐) ---- */
const sayLayerEl = document.getElementById('sayLayer');
const sayBubbles = [];
for(let i = 0; i < 6; i++){
  const el = document.createElement('div');
  el.className = 'say';
  if(sayLayerEl) sayLayerEl.appendChild(el);
  sayBubbles.push({ el: el, agent: null, until: 0 });
}
const CITY_SAY = {
  mini_dad: ['🏢 출근해요!', '🏠 퇴근!', '🛒 장보기!', '☕ 커피 한잔~'],
  mini_mom: ['🛒 장보기!', '☕ 커피 한잔~', '🏠 퇴근!', '🧹 청소 중~'],
  mini_sister: ['🏫 등교!', '🏫 하원!', '🎒 숙제!', '🍦 아이스크림!'],
  mini_brother: ['🏫 등교!', '⚽ 축구!', '🎒 숙제!', '🍦 아이스크림!'],
  mini_baby: ['🍼 우유!', '😆 까르르!', '🧸 놀자!'],
  police_officer: ['🚓 순찰 중!', '👮 안녕하세요!', '🚦 신호 지켜요!'],
  firefighter: ['🚒 출동!', '🧯 불 끄기!', '🚨 사이렌!'],
  doctor: ['🩺 진료 중!', '💊 감기 조심!', '🏥 병원!'],
  nurse: ['🩺 진료 중!', '💉 주사 놀이!', '😷 건강해요!'],
  barista: ['☕ 커피 한잔~', '🥐 빵 나왔어요!', '😋 맛있게 드세요!'],
  teacher: ['📚 수업 시작!', '✏️ 숙제 확인!', '🏫 학교 가자!'],
  student: ['🏫 등교!', '🎒 숙제!', '📖 공부 중!'],
  courier: ['📦 택배요!', '🛵 배달 중!', '🚚 문 앞에요!'],
  walk_dog: ['🐶 멍멍!', '🦴 산책 좋아~', '🐾 와르르!'],
  neighbor_cat: ['🐱 냐옹!', '🐾 어디 가~', '🐟 생선 냄새~'],
  neighbor: ['🎉 이사 왔어요!', '😊 안녕하세요!', '🏫 등교!', '🛒 장보기!']
};
function citySayPick(a){
  const list = CITY_SAY[a.name] || (a.name.indexOf('neighbor_') === 0 ? CITY_SAY.neighbor : ['👋 안녕!', '😊 반가워요!']);
  let t = list[(Math.random() * list.length) | 0];
  if(list.length > 1 && t === a.lastSay) t = list[(list.indexOf(t) + 1) % list.length];
  a.lastSay = t;
  return t;
}
function citySayShow(a, text, ms){
  if(!sayLayerEl || !a) return false;
  let slot = null;
  for(const s of sayBubbles){ if(!s.agent){ slot = s; break; } }
  if(!slot) for(const s of sayBubbles){ if(s.agent === a){ slot = s; break; } }
  if(!slot) return false;
  slot.agent = a; slot.until = performance.now() + (ms || 2300);
  slot.el.textContent = text;
  slot.el.classList.add('on');
  try { cityState.sayLog.push({ name: a.name, text: text }); if(cityState.sayLog.length > 30) cityState.sayLog.shift(); } catch(err){}
  return true;
}
const _sayV = new T.Vector3();
function cityUpdateSays(now){
  if(!sayBubbles.length) return;
  const r = canvas.getBoundingClientRect();
  for(const s of sayBubbles){
    if(!s.agent) continue;
    const a = s.agent;
    if(now > s.until || !a.inst || !a.inst.group.visible){ s.agent = null; s.el.classList.remove('on'); continue; }
    const sc = a.scale || 1;
    _sayV.set(a.px, (a.feetNow !== undefined ? a.feetNow : a.feet) + 0.9 * sc + 0.14, a.pz).project(camera);
    if(_sayV.z > 1){ s.el.classList.remove('on'); continue; }
    const sx = r.left + (_sayV.x * 0.5 + 0.5) * r.width;
    const sy = r.top + (-_sayV.y * 0.5 + 0.5) * r.height;
    s.el.style.left = sx.toFixed(1) + 'px';
    s.el.style.top = sy.toFixed(1) + 'px';
    if(sx < 8 || sx > r.width - 8) s.el.classList.remove('on');   /* 화면 밖 주민 말풍선은 잠시 숨김 */
  }
}

/* ============================================================
   🚚 이웃 이사 오기 — 초대 팝업 → 이사 트럭 빵빵 달려옴 → 새 주민 합류 + 하트 파티클
============================================================ */
const NEIGHBOR_KEYS = ['neighbor_momo', 'neighbor_coco', 'neighbor_lulu', 'neighbor_bori', 'neighbor_minki', 'neighbor_totto', 'neighbor_kongi', 'neighbor_bambi'];
const moveInEl = document.getElementById('moveIn');
const miTitleEl = document.getElementById('miTitle');
const btnMoveIn = document.getElementById('btnMoveIn');
const MI_ARRIVE_MS = 900;
const moveIn = {
  offerOpen: false, phase: 'idle',        // idle | in | arrive | out
  name: '', label: '', key: '',
  t0: 0, dur: 0, distOut: 0, from: null, to: null, drop: null, dirFx: 1, dirFz: 0,
  inst: null, residentK: 0, parts: [], autoT: 110 + Math.random() * 60, visits: 0, lastNow: 0
};
/* "○○가 / ○○이" — 이름 끝 글자 받침에 맞춰 주격 조사 */
function moveInParticle(name){
  if(!name) return '가';
  const code = name.charCodeAt(name.length - 1);
  if(code < 0xAC00 || code > 0xD7A3) return '가';
  return ((code - 0xAC00) % 28) === 0 ? '가' : '이';
}
function moveInLabel(key){
  const d = BLOCKS[key];
  return d ? d.label : '친구';
}
function cityFindStand(x, z, yMax, yMin){
  const hi = yMax === undefined ? 12 : yMax, lo = yMin === undefined ? 1 : yMin;
  for(let ay = hi; ay >= lo; ay--){
    if(!cityAirFree(x, ay, z)) continue;
    const below = getB(x, ay - 1, z);
    if(!below || below === 'overpass') continue;
    const top = citySurfaceTop(below, ay - 1);
    if(top === null) continue;
    if(top < ay - 1.01 || top > ay + 0.01) continue;
    if(cityRoadDriveBlock(x, ay - 1, z)) continue;
    return { x: x, y: ay, z: z, feet: top, below: below };
  }
  return null;
}
/* 새 주민이 내릴 "마당" 칸: 기존 미니미가 있는 쪽에서 가장 가까운 가장자리 방향으로 나가며
   건물 벽을 지난 뒤 처음 만나는 잔디(마당) 칸. 트럭은 그 옆 칸까지 가장자리에서 곧장 달려온다. */
function cityMoveInDrop(){
  const ms = Array.from(cityState.minis.values());
  let rx, rz;
  if(ms.length){ rx = ms[0].cx; rz = ms[0].cz; }
  else { rx = clamp(Math.round(target.x), GX0 + 4, GX1 - 4); rz = clamp(Math.round(target.z), GZ0 + 4, GZ1 - 4); }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => ({
    fx: d[0], fz: d[1],
    edge: d[0] === 1 ? GX1 - rx : d[0] === -1 ? rx - GX0 : d[1] === 1 ? GZ1 - rz : rz - GZ0
  }));
  dirs.sort((p, q) => p.edge - q.edge);
  for(const d of dirs){
    for(let i = 1; i <= 34; i++){
      const x = rx + d.fx * i, z = rz + d.fz * i;
      if(!inGrid(x, z)) break;
      const st = cityFindStand(x, z, 12, 1);
      if(st && (st.below === 'grass' || st.below === 'dirt')){
        return { x: st.x, y: st.y, z: st.z, feet: st.feet, fx: d.fx, fz: d.fz };
      }
    }
  }
  for(const d of dirs){
    for(let i = 1; i <= 16; i++){
      const x = rx + d.fx * i, z = rz + d.fz * i;
      if(!inGrid(x, z)) break;
      const st = cityFindStand(x, z, 12, 1);
      if(st) return { x: st.x, y: st.y, z: st.z, feet: st.feet, fx: d.fx, fz: d.fz };
    }
  }
  return null;
}
function openMoveInOffer(){
  if(moveIn.offerOpen || moveIn.phase !== 'idle') return false;
  const have = new Set();
  for(const [k, n] of world) if(CITY_MINI_KEYS[n] && n.indexOf('neighbor_') === 0) have.add(n);
  let pool = NEIGHBOR_KEYS.filter(k => !have.has(k));
  if(!pool.length) pool = NEIGHBOR_KEYS.slice();
  const key = pool[(Math.random() * pool.length) | 0];
  const label = moveInLabel(key);
  moveIn.key = key; moveIn.label = label; moveIn.name = label;
  if(miTitleEl) miTitleEl.innerHTML = '옆동네 ' + label + moveInParticle(label) + ' 우리 마을로 <br>이사 오고 싶어 해요! ♡';
  if(moveInEl) moveInEl.hidden = false;
  moveIn.offerOpen = true;
  if(btnMoveIn) btnMoveIn.classList.remove('pulse');
  sfx('ui');
  hlDirty = true;
  return true;
}
function closeMoveInOffer(){
  if(moveInEl) moveInEl.hidden = true;
  moveIn.offerOpen = false;
  moveIn.autoT = 110 + Math.random() * 70;
}
const _heartTex = (function(){
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = '#FF6F9C'; g.strokeStyle = '#FFF4F8'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(32, 54);
  g.bezierCurveTo(6, 36, 8, 14, 22, 14);
  g.bezierCurveTo(28, 14, 32, 20, 32, 24);
  g.bezierCurveTo(32, 20, 36, 14, 42, 14);
  g.bezierCurveTo(56, 14, 58, 36, 32, 54);
  g.closePath(); g.fill(); g.stroke();
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; return tx;
})();
function moveInBurst(x, y, z, n){
  if(!hasGL) return;
  for(let i = 0; i < (n || 14); i++){
    const heart = i % 3 !== 0;
    let sp = null;
    try {
      const mat = heart
        ? new T.SpriteMaterial({ map: _heartTex, transparent: true, depthWrite: false, opacity: 1 })
        : new T.SpriteMaterial({ map: glowTex, color: 0xFFF3C4, transparent: true, depthWrite: false, opacity: 0.95, blending: T.AdditiveBlending });
      sp = new T.Sprite(mat);
      const ang = Math.random() * Math.PI * 2, rad = 0.15 + Math.random() * 0.45;
      sp.position.set(x + Math.cos(ang) * rad * 0.6, y + 0.2 + Math.random() * 0.35, z + Math.sin(ang) * rad * 0.6);
      const s0 = heart ? 0.26 + Math.random() * 0.14 : 0.3 + Math.random() * 0.2;
      sp.scale.setScalar(s0);
      scene.add(sp);
      moveIn.parts.push({ sp: sp, vx: Math.cos(ang) * (0.25 + Math.random() * 0.5), vy: 0.75 + Math.random() * 0.8, vz: Math.sin(ang) * (0.25 + Math.random() * 0.5), t: 0, life: 1.25 + Math.random() * 0.55, s0: s0 });
    } catch(err){}
  }
}
function startMoveIn(){
  if(moveIn.phase !== 'idle') return false;
  const key = moveIn.key, label = moveIn.label;
  moveIn.offerOpen = false;
  if(moveInEl) moveInEl.hidden = true;
  const drop = hasGL ? cityMoveInDrop() : null;
  if(!drop){
    const dx = clamp(Math.round(target.x), GX0 + 3, GX1 - 3), dz = clamp(Math.round(target.z), GZ0 + 3, GZ1 - 3);
    applyUserSet(dx, 2, dz, BLOCK_ID[key], 0, undefined, false, 1);
    showToast('🎉 옆동네 ' + label + '가 우리 마을에 이사 왔어요!', 2400);
    return true;
  }
  const fx = drop.fx, fz = drop.fz;
  const kEdge = fx === 1 ? (GX1 - drop.x) : fx === -1 ? (drop.x - GX0) : fz === 1 ? (GZ1 - drop.z) : (drop.z - GZ0);
  const back = Math.max(2, Math.min(34, kEdge));
  const fromX = drop.x + fx * back, fromZ = drop.z + fz * back;
  const toX = drop.x + fx * 1, toZ = drop.z + fz * 1;
  const stTo = cityFindStand(toX, toZ, 12, 1);
  const truckY = (stTo && Math.abs(stTo.feet - drop.feet) <= 1.05) ? stTo.feet : drop.feet;
  moveIn.drop = drop; moveIn.dirFx = fx; moveIn.dirFz = fz;
  moveIn.from = { x: fromX + 0.5, z: fromZ + 0.5 };
  moveIn.to = { x: toX + 0.5, z: toZ + 0.5, y: truckY };
  const dist = Math.abs(fromX - toX) + Math.abs(fromZ - toZ);
  moveIn.distOut = dist;
  moveIn.dur = clamp(dist / 3.6, 1.4, 4.4) * 1000;
  moveIn.t0 = performance.now();
  moveIn.phase = 'in';
  moveIn.residentK = 0;
  moveIn.visits++;
  try {
    const inst = MEGA.truck ? MEGA.truck() : null;
    if(inst){
      moveIn.inst = inst;
      inst.group.position.set(moveIn.from.x, truckY, moveIn.from.z);
      inst.group.rotation.y = Math.atan2(toX - fromX, toZ - fromZ);
      inst.setMoving(true);
      scene.add(inst.group);
    }
  } catch(err){ moveIn.inst = null; }
  sfx('honk');
  cityBubble('빵빵! 🚚', moveIn.from.x, truckY + 1.05, moveIn.from.z, 1300, null);
  if(btnMoveIn) btnMoveIn.classList.remove('pulse');
  return true;
}
function updateMoveIn(dt, now){
  if(moveIn.parts.length){
    for(let i = moveIn.parts.length - 1; i >= 0; i--){
      const p = moveIn.parts[i];
      p.t += dt;
      const k = p.t / p.life;
      p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
      p.vy -= 0.55 * dt;
      p.sp.material.opacity = Math.max(0, 1 - k);
      p.sp.scale.setScalar(p.s0 * (1 + 0.35 * k));
      if(k >= 1){ try { scene.remove(p.sp); p.sp.material.dispose(); } catch(err){} moveIn.parts.splice(i, 1); }
    }
  }
  if(moveIn.phase === 'idle' || !moveIn.inst){
    if(moveIn.phase === 'idle'){
      // 실제 시간 기준으로 2~3분마다 한 번씩 "이사 올래요?" (저프레임에서도 시간이 정확하게)
      const rdt = moveIn.lastNow ? Math.min(0.5, Math.max(0, (now - moveIn.lastNow) / 1000)) : dt;
      moveIn.autoT -= rdt;
      if(moveIn.autoT <= 0){
        moveIn.autoT = 120 + Math.random() * 60;
        if(!moveIn.offerOpen && worldReady) openMoveInOffer();
      }
    }
    moveIn.lastNow = now;
    return;
  }
  moveIn.lastNow = now;
  const el = now - moveIn.t0;
  const g = moveIn.inst.group;
  if(moveIn.phase === 'in'){
    const k = Math.min(1, el / moveIn.dur);
    const e = 1 - Math.pow(1 - k, 2.2);       // 부드럽게 감속하며 도착
    g.position.x = moveIn.from.x + (moveIn.to.x - moveIn.from.x) * e;
    g.position.z = moveIn.from.z + (moveIn.to.z - moveIn.from.z) * e;
    g.position.y = moveIn.to.y;
    if(k >= 1){
      moveIn.phase = 'arrive'; moveIn.t0 = now;
      moveIn.inst.setMoving(false);
      sfx('honk');
      cityBubble('도착! 🚚', moveIn.to.x, moveIn.to.y + 1.1, moveIn.to.z, 1100, null);
    }
  } else if(moveIn.phase === 'arrive'){
    moveIn.inst.setMoving(false);
    if(el >= MI_ARRIVE_MS){
      const d = moveIn.drop;
      applyUserSet(d.x, d.y, d.z, BLOCK_ID[moveIn.key], 0, undefined, false, 1);
      moveIn.residentK = K(d.x, d.y, d.z);
      const a = cityState.minis.get(moveIn.residentK);
      if(a){ a.heading = a.headingWant = Math.atan2(-moveIn.dirFx, -moveIn.dirFz); a.idleT = 1.5; a.mode = 'roam'; a.sayT = 9; }
      moveInBurst(d.x + 0.5, d.feet + 0.3, d.z + 0.5, 16);
      if(a) citySayShow(a, '🎉 이사 왔어요!', 3200);
      sfx('movein');
      showToast('🎉 옆동네 ' + moveIn.label + '가 우리 마을에 이사 왔어요!', 2400);
      moveIn.phase = 'out'; moveIn.t0 = now;
      moveIn.dur = clamp(moveIn.distOut / 4.2, 1.1, 3.6) * 1000;
      moveIn.inst.setMoving(true);
    }
  } else if(moveIn.phase === 'out'){
    const k = Math.min(1, el / moveIn.dur);
    const e = k * k * (3 - 2 * k);
    g.position.x = moveIn.to.x + (moveIn.from.x - moveIn.to.x) * e;
    g.position.z = moveIn.to.z + (moveIn.from.z - moveIn.to.z) * e;
    g.position.y = moveIn.to.y;
    if(k >= 1){
      try { scene.remove(g); } catch(err){}
      moveIn.inst = null; moveIn.phase = 'idle';
      moveIn.autoT = 120 + Math.random() * 60;
    }
  }
  if(moveIn.inst && moveIn.inst.update) moveIn.inst.update(now * 0.001, dt);
}
if(btnMoveIn) btnMoveIn.addEventListener('click', () => {
  if(moveIn.phase !== 'idle'){ showToast('🚚 이사 오는 중이에요! 잠깐만 기다려 주세요'); return; }
  if(moveIn.offerOpen) return;
  openMoveInOffer();
});
(function(){
  const no = document.getElementById('miNo'), yes = document.getElementById('miYes'), back = document.getElementById('miBack');
  if(no) no.addEventListener('click', () => { closeMoveInOffer(); showToast('알겠어요! 다음에 또 물어볼게요 🚚'); });
  if(back) back.addEventListener('click', () => closeMoveInOffer());
  if(yes) yes.addEventListener('click', () => { closeMoveInOffer(); moveIn.offerOpen = false; startMoveIn(); });
})();

/* ---- 동기화 (도로망 · 신호등 · 차·미니미 등록) ---- */
function syncCity(){
  if(!hasGL) return;
  const roads = new Map();
  const lights = new Map();
  for(const [k, name] of world){
    if(CITY_ROADSET[name]){
      const d = DK(k);
      const x = d[0], y = d[1], z = d[2];
      const rot = getRot(x, y, z) & 3;
      roads.set(citySKey(x, y, z), { x: x, y: y, z: z, name: name, rot: rot, dirs: cityRoadDirs(name, rot), ctrlK: null });
    } else if(name === 'traffic_light'){
      const d = DK(k);
      lights.set(k, { x: d[0], y: d[1], z: d[2], k: k });
    }
  }
  // 신호등이 가장 가까운(체비쇼프 2칸 이내) 횡단보도·교차로를 제어
  if(lights.size){
    const cd = new Map();
    for(const R of roads.values()){
      if(R.name !== 'crosswalk' && R.name !== 'road_cross') continue;
      for(const L of lights.values()){
        if(R.y !== L.y) continue;
        const dx = Math.abs(R.x - L.x), dz = Math.abs(R.z - L.z);
        if(dx > 2 || dz > 2) continue;
        const score = Math.max(dx, dz) * 10 + dx + dz;
        const prev = cd.get(citySKey(R.x, R.y, R.z));
        if(!prev || score < prev.score){ R.ctrlK = L.k; cd.set(citySKey(R.x, R.y, R.z), { score: score }); }
      }
    }
  }
  cityState.roads = roads;
  cityState.roadList = Array.from(roads.values());
  cityState.lights = lights;

  // 자동차
  const seenCars = new Set();
  for(const [k, name] of world){
    if(!CITY_CAR_KEYS[name]) continue;
    seenCars.add(k);
    let a = cityState.cars.get(k);
    if(!a){
      const d = DK(k);
      a = { k: k, name: name, inst: null, onRoad: false, cellKey: null, dir: -1, prevDir: -1, s: 0, v: 0,
            heading: 0, px: d[0] + 0.5, py: d[1], pz: d[2] + 0.5, waiting: false,
            cruise: (CITY_CAR_SPEED[name] || 1.2) + (Math.random() * 0.1 - 0.05) };
      cityState.cars.set(k, a);
    }
    const ai = animItems.get(k);
    a.inst = ai ? ai.inst : null;
    const kd = DK(k);
    let ok = false;
    if(a.onRoad && a.cellKey){
      const cur = roads.get(a.cellKey);
      if(cur && Math.abs(cur.y - (kd[1] - 1)) <= 1 && cur.dirs.some(d => cityRoadNb(cur, d))) ok = true;
    }
    if(!ok) cityAttachCar(a);
  }
  for(const k of Array.from(cityState.cars.keys())){ if(!seenCars.has(k)) cityState.cars.delete(k); }

  // 미니미
  const seenMinis = new Set();
  for(const [k, name] of world){
    if(!CITY_MINI_KEYS[name]) continue;
    seenMinis.add(k);
    let a = cityState.minis.get(k);
    if(!a){
      const d = DK(k);
      a = cityMiniCreate(k, name, d[0], d[1], d[2]);
      cityState.minis.set(k, a);
    }
    const ai = animItems.get(k);
    a.inst = ai ? ai.inst : null;
    a.scale = ai ? (ai.scale || 1) : 1;
  }
  for(const k of Array.from(cityState.minis.keys())){ if(!seenMinis.has(k)) cityState.minis.delete(k); }

  // 상점·건물(매출·날씨 특수·소방차 목표) + 대피할 집/건물 목록
  const shops = [], shelters = [];
  for(const [k, name] of world){
    const d = DK(k);
    if(SHOP_INFO[name]){
      const sc = getScale(d[0], d[1], d[2]);
      let topY = d[1] + 1.6 * sc;
      try { const bd = MEGA && MEGA.getBounds ? MEGA.getBounds(name, getRot(d[0], d[1], d[2]), sc) : null; if(bd && bd.y1 > 0) topY = d[1] + bd.y1; } catch(err){}
      shops.push({ k: k, key: name, x: d[0], y: d[1], z: d[2], scale: sc, topY: topY });
    }
    if(SHOP_INFO[name] || name === 'door' || name === 'arch_door' || name === 'sliding_door') shelters.push({ x: d[0] + 0.5, z: d[2] + 0.5, key: name });
  }
  cityState.shops = shops;
  cityState.shelters = shelters;
}

/* ---- 탭으로 콕: 신호등 수동 전환 · 미니미 인사 · 자동차 빵빵 ---- */
function cityAdvanceLight(x, y, z){
  const ai = animItems.get(K(x, y, z));
  const inst = ai && ai.inst;
  if(!inst || !inst.advance) return null;
  const ph = inst.advance();
  const label = ph === 'green' ? '🟢 초록불!' : ph === 'yellow' ? '🟡 노란불!' : '🔴 빨간불!';
  sfx('ui');
  showToast('🚦 ' + label);
  cityBubble(label, x + 0.5, y + 1.95, z + 0.5, 1200, null);
  hlDirty = true;
  return ph;
}
function cityGreetMiniAgent(a){
  if(!a) return;
  const inst = a.inst;
  if(inst && inst.greet) inst.greet(1.6);
  const sc = a.scale || 1;
  cityBubble('안녕! 👋', a.px, (a.feetNow !== undefined ? a.feetNow : a.feet) + 0.9 * sc, a.pz, 1500, a);
  tone(720, 980, 0.11, 'triangle', 0.11);
  tone(980, 1240, 0.12, 'triangle', 0.09, 0.1);
  hlDirty = true;
}
function cityGreetMini(x, y, z){
  const key = K(x, y, z);
  const a = cityState.minis.get(key);
  if(a){
    cityGreetMiniAgent(a);
    return;
  }
  const ai = animItems.get(key);
  const inst = ai && ai.inst;
  if(inst && inst.greet) inst.greet(1.6);
  cityBubble('안녕! 👋', x + 0.5, y + 0.9, z + 0.5, 1500, null);
  hlDirty = true;
}
function cityHonkCarAgent(a){
  if(!a) return;
  cityBubble('빵빵! 🚗', a.px, (a.py || 0) + 0.95, a.pz, 1100, null);
  tone(520, 520, 0.12, 'square', 0.07);
  tone(620, 620, 0.14, 'square', 0.07, 0.16);
  hlDirty = true;
}
function cityHonkCar(x, y, z){
  const key = K(x, y, z);
  const a = cityState.cars.get(key);
  if(a){ cityHonkCarAgent(a); return; }
  cityBubble('빵빵! 🚗', x + 0.5, y + 0.95, z + 0.5, 1100, null);
  hlDirty = true;
}
/* 화면에서 움직이는 미니미·자동차를 직접 콕 눌렀는지 (광선-구 거리) */
function cityPickAgent(cx, cy){
  const r = canvas.getBoundingClientRect();
  _ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  const ro = _ray.ray.origin, rd = _ray.ray.direction;
  let best = null, bestT = 1e9;
  const test = (type, a, ox, oy, oz, rad) => {
    const vx = ox - ro.x, vy = oy - ro.y, vz = oz - ro.z;
    const tp = vx * rd.x + vy * rd.y + vz * rd.z;
    if(tp < 0) return;
    const dx = vx - rd.x * tp, dy = vy - rd.y * tp, dz = vz - rd.z * tp;
    if(dx * dx + dy * dy + dz * dz <= rad * rad && tp < bestT){ bestT = tp; best = { type: type, agent: a }; }
  };
  for(const a of cityState.minis.values()){
    if(!a.inst || !a.inst.group.visible) continue;
    const sc = a.scale || 1;
    const pk = CITY_MINI_PICK[a.name] || { y: 0.3, r: 0.42 };
    test('mini', a, a.px, (a.feetNow !== undefined ? a.feetNow : a.feet) + pk.y * sc, a.pz, pk.r * sc);
  }
  for(const a of cityState.cars.values()){
    if(!a.inst || !a.inst.group.visible) continue;
    test('car', a, a.px, (a.py || 0) + 0.28, a.pz, 0.5);
  }
  for(const L of cityState.lights.values()){
    const li = animItems.get(L.k);
    if(!li || !li.inst || !li.inst.group.visible) continue;
    test('light', L, L.x + 0.5, L.y + 1.22, L.z + 0.5, 0.42);
    test('light', L, L.x + 0.5, L.y + 0.55, L.z + 0.5, 0.24);
  }
  return best;
}
function cityUpdate(dt, t, now){
  if(hasGL){
    cityUpdateCars(t, dt);
    cityUpdateMinis(t, dt);
  }
  cityUpdateBubble(now);
  cityUpdateSays(now);
  updateMoveIn(dt, now);
}

/* ============================================================
   🌦️ 심시티 라이브 — 날씨 6종 · 날짜/계절/기온 · 마을 코인·레벨 · 상점 반응 · 버스/소방차 · 힐링 BGM
   (기존 저장 vhb_slot_1~3 · vhb_world_v2 · vhb_prefs_v1 는 그대로 두고 새 키 vhb_sim_v1 만 따로 저장)
============================================================ */
const SIM_KEY = 'vhb_sim_v1';
const SIM_DAY_SEC = 75;          // 하루 = 75초 (계절 5일씩)
const SIM_AUTO_WX_SEC = 26;      // 자동 순환: 날씨가 바뀌는 간격
const SIM_PAY_SEC = 3.2;         // 상점 매출 적립 간격
const SIM_DAYS_PER_SEASON = 5;
const SEASONS = [
  { key:'spring', name:'봄', icon:'🌸', base:22, wx:['sunny','sunny','rain'] },
  { key:'summer', name:'여름', icon:'🌻', base:28, wx:['sunny','hot','rain','typhoon'] },
  { key:'autumn', name:'가을', icon:'🍁', base:17, wx:['sunny','rain','sunny'] },
  { key:'winter', name:'겨울', icon:'⛄', base:2,  wx:['snow','cold','sunny'] }
];
const WEATHER_ORDER = ['auto','sunny','rain','snow','typhoon','hot','cold'];
const WEATHER_INFO = {
  sunny:   { icon:'☀️', label:'맑음' },
  rain:    { icon:'🌧️', label:'비' },
  snow:    { icon:'❄️', label:'눈' },
  typhoon: { icon:'🌀', label:'태풍' },
  hot:     { icon:'🔥', label:'더움' },
  cold:    { icon:'🥶', label:'추움' }
};
/* 상점·건물 정보 — 이름 · 아이콘 · (버스 정류장은 매출 없음) */
const SHOP_INFO = {
  shop:        { label:'편의점', icon:'🏪' },
  cafe:        { label:'카페', icon:'☕' },
  hospital:    { label:'병원', icon:'🏥' },
  school:      { label:'학교', icon:'🏫' },
  fire_station:{ label:'소방서', icon:'🚒' },
  police_station:{ label:'경찰서', icon:'🚓' },
  bakery:      { label:'빵집', icon:'🥐' },
  flower_shop: { label:'꽃집', icon:'💐' },
  library:     { label:'도서관', icon:'📚' },
  stationery:  { label:'문구점', icon:'✏️' },
  pizza_shop:  { label:'피자집', icon:'🍕' },
  ice_cream_shop:{ label:'아이스크림 가게', icon:'🍦' },
  clothes_shop:{ label:'옷 가게', icon:'👕' },
  post_office: { label:'우체국', icon:'📮' },
  cinema:      { label:'영화관', icon:'🎬' },
  bungeoppang_shop:{ label:'붕어빵 가게', icon:'🐟' },
  bus_shelter: { label:'시내버스 정류장', icon:'🚌', noIncome:true }
};
/* 밤이 되면 창문 불빛이 따뜻한 노란빛으로 켜지는 건물들 */
const WARM_NIGHT_BUILD = {};
Object.keys(SHOP_INFO).forEach(k => { if(k !== 'bus_shelter') WARM_NIGHT_BUILD[k] = 1; });
const BUS_STOP_KEYS = { bus_stop: 1, bus_shelter: 1 };
/* 날씨별 특수(×2) — 롤러코스터 타이쿤식 상점 반응 */
const WX_BONUS = {
  sunny:   { keys:[], icon:'☀️', tag:'☀️ 한가로운 마을 · 모든 상점 💰+5' },
  rain:    { keys:['shop','stationery','post_office'], icon:'☔', tag:'☔ 우산 매출 ×2 · 편의점 · 문구점 · 우체국' },
  snow:    { keys:['cafe','clothes_shop','bungeoppang_shop'], icon:'🧣', tag:'🧣 털모자·핫초코 ×2 · 카페 · 옷 가게 · 붕어빵' },
  typhoon: { keys:[], icon:'🌀', tag:'🌀 태풍! 주민들이 집으로 대피해요' },
  hot:     { keys:['ice_cream_shop','cafe'], icon:'🍦', tag:'🍦 대박 ×2 · 아이스크림 가게 · 카페' },
  cold:    { keys:['bungeoppang_shop','clothes_shop','cafe'], icon:'🐟', tag:'🐟 붕어빵 최고 ×2 · 붕어빵 · 옷 가게 · 카페' }
};
/* 날씨별 대기(빛) 보정 — 낮/노을/밤 위에 곱해진다 */
const WX_ATMOS = {
  sunny:   { he:1.0,  su:1.0,  ex:1.0,  fill:1.0,  tint:null,     k:0 },
  rain:    { he:0.6,  su:0.32, ex:0.92, fill:0.66, tint:0xb7c6d8, k:0.58 },
  snow:    { he:1.02, su:0.88, ex:1.05, fill:0.98, tint:0xd8e8ff, k:0.3 },
  typhoon: { he:0.5,  su:0.24, ex:0.86, fill:0.55, tint:0x9db2d0, k:0.64 },
  hot:     { he:1.06, su:1.2,  ex:1.17, fill:1.08, tint:0xffe9a8, k:0.4 },
  cold:    { he:0.88, su:0.74, ex:1.0,  fill:0.85, tint:0xbcd8ff, k:0.55 }
};
const SIM_LV_AT = [0, 120, 260, 460, 720, 1040, 1420, 1860, 2360, 2920];
const sim = {
  day: 1, coins: 0, earned: 0, level: 1,
  weatherMode: 'auto', weather: 'sunny', temp: 22,
  dayT: 0, autoT: 0, wxIdx: 0, payT: 0, payIdx: 0, sayT: 1.6, saveT: 0
};
function simSeason(day){
  const i = Math.floor(((day - 1) % (SIM_DAYS_PER_SEASON * SEASONS.length)) / SIM_DAYS_PER_SEASON);
  return SEASONS[i % SEASONS.length];
}
function simDayInSeason(day){ return ((day - 1) % SIM_DAYS_PER_SEASON) + 1; }
function simTempFor(weather, season){
  if(weather === 'hot') return 33;
  if(weather === 'cold') return -5;
  if(weather === 'snow') return season.key === 'winter' ? -2 : -1;
  if(weather === 'rain') return season.base - 3;
  if(weather === 'typhoon') return season.base - 1;
  return season.base;
}
function simLevelFor(earned){
  let lv = 1;
  while(lv < SIM_LV_AT.length && earned >= SIM_LV_AT[lv]) lv++;
  while(lv >= SIM_LV_AT.length && earned >= SIM_LV_AT[SIM_LV_AT.length - 1] + 600 * (lv - SIM_LV_AT.length + 1)) lv++;
  return lv;
}
function simLoad(){
  try {
    const raw = localStorage.getItem(SIM_KEY); if(!raw) return;
    const d = JSON.parse(raw); if(!d) return;
    if(d.day >= 1) sim.day = Math.min(9999, d.day | 0);
    if(d.coins >= 0) sim.coins = Math.max(0, d.coins | 0);
    if(d.earned >= 0) sim.earned = Math.max(0, d.earned | 0);
    if(WEATHER_ORDER.indexOf(d.weatherMode) >= 0) sim.weatherMode = d.weatherMode;
    if(WEATHER_INFO[d.weather]) sim.weather = d.weather;
    sim.level = simLevelFor(sim.earned);
  } catch(err){}
}
function saveSim(){
  try { localStorage.setItem(SIM_KEY, JSON.stringify({ v:1, day: sim.day, coins: sim.coins, earned: sim.earned, weatherMode: sim.weatherMode, weather: sim.weather, ts: Date.now() })); } catch(err){}
}
function simAutoList(day){ return simSeason(day).wx; }
function simAutoWeather(day, idx){ const list = simAutoList(day); return list[((idx % list.length) + list.length) % list.length]; }

/* ---- DOM refs ---- */
const simWidgetEl = document.getElementById('simWidget');
const simTextEl = document.getElementById('simText');
const wxPopEl = document.getElementById('wxPop');
const wxGridEl = document.getElementById('wxGrid');
const wxBonusEl = document.getElementById('wxBonus');
const shopFxEl = document.getElementById('shopFx');
const wxFlashEl = document.getElementById('wxFlash');

function simWidgetText(){
  const se = simSeason(sim.day), w = WEATHER_INFO[sim.weather] || WEATHER_INFO.sunny;
  return se.icon + ' ' + se.name + ' ' + simDayInSeason(sim.day) + '일차 · ' + w.icon + ' ' + sim.temp + '°C · 💰 ' + sim.coins + ' · Lv.' + sim.level;
}
function syncWxUI(){
  if(simTextEl){ const t = simWidgetText(); if(simTextEl.textContent !== t) simTextEl.textContent = t; }
  if(wxGridEl) wxGridEl.querySelectorAll('.wx-opt').forEach(b => { b.setAttribute('aria-pressed', b.dataset.wx === sim.weatherMode ? 'true' : 'false'); });
  if(wxBonusEl){ const b = WX_BONUS[sim.weather] || WX_BONUS.sunny; if(wxBonusEl.textContent !== b.tag) wxBonusEl.textContent = b.tag; }
}
function wxToastMsg(){
  return {
    sunny:'☀️ 맑은 날이에요! 마을이 반짝반짝',
    rain:'🌧️ 비가 내려요! ☔ 우산 매출 ×2',
    snow:'❄️ 눈이 와요! 🧣 털모자·핫초코 ×2',
    typhoon:'🌀 태풍이에요! 주민들이 집으로 대피해요',
    hot:'🔥 무더워요! 🍦 아이스크림 대박 ×2',
    cold:'🥶 추워요! 🐟 붕어빵 최고 ×2'
  }[sim.weather] || '🌤️ 날씨가 바뀌었어요';
}
function openWxPop(){
  if(!wxPopEl) return;
  hideHint();
  dismissToast();
  wxPopEl.hidden = false;
  if(simWidgetEl){ simWidgetEl.setAttribute('aria-expanded', 'true'); }
  syncWxUI();
  layoutTopHud();
}
function closeWxPop(){
  if(!wxPopEl || wxPopEl.hidden) return;
  wxPopEl.hidden = true;
  wxPopEl.classList.remove('wxpop-modal');
  wxPopEl.style.top = '';
  wxPopEl.style.maxHeight = '';
  if(simWidgetEl) simWidgetEl.setAttribute('aria-expanded', 'false');
}
if(simWidgetEl) simWidgetEl.addEventListener('click', (e) => {
  e.stopPropagation();
  if(wxPopEl && wxPopEl.hidden) openWxPop(); else closeWxPop();
});
if(wxGridEl) wxGridEl.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('.wx-opt') : null;
  if(!b) return;
  e.stopPropagation();
  setWeather(b.dataset.wx);
});
document.addEventListener('pointerdown', (e) => {
  if(!wxPopEl || wxPopEl.hidden) return;
  if(wxPopEl.contains(e.target) || (simWidgetEl && simWidgetEl.contains(e.target))) return;
  closeWxPop();
}, true);

/* ---- 날씨 바꾸기 ---- */
function setWeather(key, opts){
  opts = opts || {};
  if(key !== 'auto' && !WEATHER_INFO[key]) return false;
  if(key === 'auto'){
    sim.weatherMode = 'auto'; sim.autoT = 0;
    sim.wxIdx = (sim.day - 1) % simAutoList(sim.day).length;
    sim.weather = simAutoWeather(sim.day, sim.wxIdx);
  } else {
    sim.weatherMode = key; sim.weather = key; sim.autoT = 0;
  }
  sim.temp = simTempFor(sim.weather, simSeason(sim.day));
  bodyEl.dataset.weather = sim.weather;
  applyAtmosphere(); applyTimeFx();
  wxOnWeatherChange(true);
  syncWxUI(); saveSim();
  if(!opts.silent){ showToast(wxToastMsg(), 2200); sfx('ui'); }
  return true;
}
function wxOnWeatherChange(spawnSay){
  /* 날씨가 바뀌면 지난 날씨 말풍선은 깔끔히 치운다 */
  try { for(const sb of sayBubbles){ sb.agent = null; sb.until = 0; sb.el.classList.remove('on'); } } catch(err){}
  wxApplyAccessories();
  wxSetParticles(sim.weather);
  wxRefreshBadges();
  bgmUpdateWeather();
  if(spawnSay && sim.weather !== 'sunny') sim.sayT = 0.7;
  if(sim.weather !== 'typhoon' && wxFx.flashOn) wxFx.flashOn = 0;
}

/* ---- 대기(빛) — 시간대 × 날씨 ---- */
const _atmC = new T.Color();
function applyAtmosphere(){
  const M = TIME_MODES[timeMode] || TIME_MODES.day;
  const W = WX_ATMOS[sim.weather] || WX_ATMOS.sunny;
  hemi.color.set(M.hemi[0]); hemi.groundColor.set(M.hemi[1]); hemi.intensity = M.hemi[2] * W.he;
  sun.color.set(M.sun.color); sun.intensity = M.sun.int * W.su;
  if(W.tint){ _atmC.set(W.tint); sun.color.lerp(_atmC, W.k); }
  sun.position.set(M.sun.pos[0], M.sun.pos[1], M.sun.pos[2]);
  fill.color.set(M.fill.color); fill.intensity = M.fill.int * W.fill;
  fill.position.set(M.fill.pos[0], M.fill.pos[1], M.fill.pos[2]);
  if(renderer){ try { renderer.toneMappingExposure = M.exposure * W.ex; } catch(err){} }
  if(hasGL && gfxDiag.opaque){
    try {
      const base = new T.Color(TIME_BG[timeMode] || TIME_BG.day);
      if(W.tint){ _atmC.set(W.tint); base.lerp(_atmC, Math.min(0.72, W.k)); }
      scene.background = base;
    } catch(err){}
  }
  /* 밤에는 glowing 창문(emissive)이 한결 환하게 */
  try {
    if(timeMode === 'night') matGlowItem.color.setRGB(1.28, 1.1, 0.84);
    else matGlowItem.color.setRGB(1, 1, 1);
  } catch(err){}
}

/* ---- 🌧️❄️🌀 가벼운 파티클 (빗줄기 LineSegments · 눈 Points) ---- */
const wxGroup = new T.Group();
try { scene.add(wxGroup); } catch(err){}
const WX_RAIN_MAX = 400, WX_SNOW_MAX = 260;
const wxFx = { built:false, rainCount:0, snowCount:0, wind:-1.5, dropSpMul:1, nextFlash:3, flashOn:0 };
function wxRoundTex(){
  if(wxRoundTex._t) return wxRoundTex._t;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(16, 16, 16, 0, Math.PI * 2); g.fill();
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; wxRoundTex._t = tx; return tx;
}
function wxBuildParticles(){
  if(wxFx.built) return;
  wxFx.built = true;
  try {
    const rg = new T.BufferGeometry();
    wxFx.rainPos = new Float32Array(WX_RAIN_MAX * 6);
    rg.setAttribute('position', new T.BufferAttribute(wxFx.rainPos, 3));
    wxFx.rainMat = new T.LineBasicMaterial({ color:0xdff1ff, transparent:true, opacity:0.62, depthWrite:false, toneMapped:false });
    const rl = new T.LineSegments(rg, wxFx.rainMat); rl.frustumCulled = false; rl.visible = false; rl.renderOrder = 4;
    wxGroup.add(rl);
    wxFx.rainGeo = rg; wxFx.rainLine = rl;
    for(let i = 0; i < WX_RAIN_MAX; i++) wxFx.drops.push({ x:0, y:-999, z:0, len:0.6, sp:16, live:false });

    const sg = new T.BufferGeometry();
    wxFx.snowPos = new Float32Array(WX_SNOW_MAX * 3);
    sg.setAttribute('position', new T.BufferAttribute(wxFx.snowPos, 3));
    wxFx.snowMat = new T.PointsMaterial({ map: wxRoundTex(), color:0xffffff, size:0.25, transparent:true, opacity:0.95, depthWrite:false, sizeAttenuation:true, toneMapped:false });
    const sp = new T.Points(sg, wxFx.snowMat); sp.frustumCulled = false; sp.visible = false; sp.renderOrder = 4;
    wxGroup.add(sp);
    wxFx.snowGeo = sg; wxFx.snowPts = sp;
    for(let i = 0; i < WX_SNOW_MAX; i++) wxFx.flakes.push({ x:0, y:-999, z:0, sp:1, ph:0, amp:0.4, live:false });
  } catch(err){}
}
wxFx.drops = []; wxFx.flakes = [];
function wxSpawnDrop(d, first){
  d.x = target.x + (Math.random() * 2 - 1) * 22;
  d.z = target.z + (Math.random() * 2 - 1) * 20;
  d.y = target.y + (first ? Math.random() * 16 - 1.5 : 13.5 + Math.random() * 3);
  d.len = 0.5 + Math.random() * 0.45;
  d.sp = 15 + Math.random() * 7;
  d.live = true;
}
function wxSpawnFlake(f, first){
  f.x = target.x + (Math.random() * 2 - 1) * 22;
  f.z = target.z + (Math.random() * 2 - 1) * 20;
  f.y = target.y + (first ? Math.random() * 14 - 1 : 13 + Math.random() * 2);
  f.sp = 1.05 + Math.random() * 1.15; f.ph = Math.random() * 6.28; f.amp = 0.35 + Math.random() * 0.6; f.live = true;
}
function wxSetParticles(w){
  wxBuildParticles();
  if(!wxFx.built) return;
  const nRain = w === 'typhoon' ? 390 : (w === 'rain' ? 300 : 0);
  const nSnow = w === 'snow' ? 240 : (w === 'cold' ? 80 : 0);
  wxFx.rainCount = nRain; wxFx.snowCount = nSnow;
  if(wxFx.rainLine) wxFx.rainLine.visible = nRain > 0;
  if(wxFx.snowPts) wxFx.snowPts.visible = nSnow > 0;
  if(wxFx.rainGeo) wxFx.rainGeo.setDrawRange(0, nRain * 2);
  if(wxFx.snowGeo) wxFx.snowGeo.setDrawRange(0, nSnow);
  if(wxFx.rainMat) wxFx.rainMat.opacity = w === 'typhoon' ? 0.52 : 0.62;
  if(wxFx.snowMat) wxFx.snowMat.size = w === 'cold' ? 0.2 : 0.32;
  wxFx.wind = w === 'typhoon' ? -8.5 : (w === 'rain' ? -1.7 : 0);
  wxFx.dropSpMul = w === 'typhoon' ? 1.35 : 1;
  for(let i = 0; i < nRain; i++){ if(!wxFx.drops[i].live) wxSpawnDrop(wxFx.drops[i], true); }
  for(let i = 0; i < nSnow; i++){ if(!wxFx.flakes[i].live) wxSpawnFlake(wxFx.flakes[i], true); }
  wxFx.nextFlash = 2.0 + Math.random() * 2.6;
}
function wxFlashNow(){
  if(!wxFlashEl) return;
  wxFlashEl.classList.remove('go'); void wxFlashEl.offsetWidth; wxFlashEl.classList.add('go');
  if(prefs.sound){ try { noiseBurst(0.5, 0.045, 170); tone(72, 44, 0.75, 'sine', 0.05); } catch(err){} }
}
function wxUpdateParticles(dt, t){
  if(!wxFx.built) return;
  try {
    if(wxFx.rainCount > 0 && wxFx.rainPos){
      const pos = wxFx.rainPos, drops = wxFx.drops, wind = wxFx.wind, mul = wxFx.dropSpMul;
      for(let i = 0; i < wxFx.rainCount; i++){
        const d = drops[i];
        d.y -= d.sp * mul * dt; d.x += wind * dt;
        if(d.y < target.y - 1.5 || Math.abs(d.x - target.x) > 26 || Math.abs(d.z - target.z) > 24) wxSpawnDrop(d, false);
        const k = i * 6;
        pos[k] = d.x; pos[k + 1] = d.y; pos[k + 2] = d.z;
        pos[k + 3] = d.x - wind * 0.085 * d.len; pos[k + 4] = d.y + d.len; pos[k + 5] = d.z;
      }
      wxFx.rainGeo.attributes.position.needsUpdate = true;
    }
    if(wxFx.snowCount > 0 && wxFx.snowPos){
      const pos = wxFx.snowPos, fl = wxFx.flakes;
      for(let i = 0; i < wxFx.snowCount; i++){
        const f = fl[i];
        f.y -= f.sp * dt;
        f.x += Math.sin(t * 1.3 + f.ph) * f.amp * dt + (wxFx.wind ? wxFx.wind * 0.22 * dt : 0);
        if(f.y < target.y - 1.0 || Math.abs(f.x - target.x) > 26 || Math.abs(f.z - target.z) > 24) wxSpawnFlake(f, false);
        pos[i * 3] = f.x; pos[i * 3 + 1] = f.y; pos[i * 3 + 2] = f.z;
      }
      wxFx.snowGeo.attributes.position.needsUpdate = true;
    }
    if(sim.weather === 'typhoon'){
      wxFx.nextFlash -= dt;
      if(wxFx.nextFlash <= 0){ wxFlashNow(); wxFx.nextFlash = 3.4 + Math.random() * 4.4; }
    }
  } catch(err){}
}

/* ---- 🌂 3D 우산 · 🧣 털모자 (주민 머리에 쏙) ---- */
const WX_ACCESS = { rain:{ umb:1 }, typhoon:{ umb:1 }, snow:{ hat:1 }, cold:{ hat:1 }, hot:{}, sunny:{} };
const WX_COLORS = ['#FF8FAB','#FFD35C','#7FC8F8','#8FE3C0','#C3A6FF','#FF9E6E'];
const _wxMat = new Map();
function wxMat(color){ let m = _wxMat.get(color); if(!m){ const c0 = new T.Color(color); m = new T.MeshLambertMaterial({ color: c0, emissive: c0, emissiveIntensity: 0.22 }); _wxMat.set(color, m); } return m; }
const _umbGeo = {}, _hatGeo = {};
function wxUmbrellaGroup(ci){
  if(!_umbGeo.canopy){
    _umbGeo.canopy = new T.ConeGeometry(0.36, 0.17, 10, 1);
    _umbGeo.rim = new T.TorusGeometry(0.335, 0.022, 6, 16);
    _umbGeo.tip = new T.SphereGeometry(0.04, 8, 6);
    _umbGeo.stem = new T.CylinderGeometry(0.015, 0.015, 0.34, 6);
    _umbGeo.handle = new T.TorusGeometry(0.045, 0.015, 6, 10, Math.PI);
    _umbGeo.white = new T.MeshLambertMaterial({ color: 0xfffdf8 });
    _umbGeo.dark = new T.MeshLambertMaterial({ color: 0x6b5b6e });
  }
  const col = WX_COLORS[ci % WX_COLORS.length];
  const g = new T.Group();
  const can = new T.Mesh(_umbGeo.canopy, wxMat(col)); can.position.y = 0.1; can.castShadow = true; g.add(can);
  const rim = new T.Mesh(_umbGeo.rim, _umbGeo.white); rim.rotation.x = Math.PI / 2; rim.position.y = 0.015; g.add(rim);
  const tip = new T.Mesh(_umbGeo.tip, _umbGeo.white); tip.position.y = 0.2; g.add(tip);
  const stem = new T.Mesh(_umbGeo.stem, _umbGeo.dark); stem.position.y = -0.07; g.add(stem);
  const hd = new T.Mesh(_umbGeo.handle, _umbGeo.dark); hd.position.set(0.045, -0.24, 0); hd.rotation.z = Math.PI; g.add(hd);
  return g;
}
function wxHatGroup(ci){
  if(!_hatGeo.dome){
    _hatGeo.dome = new T.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    _hatGeo.brim = new T.TorusGeometry(0.15, 0.048, 8, 18);
    _hatGeo.pom = new T.SphereGeometry(0.056, 10, 8);
  }
  const col = WX_COLORS[ci % WX_COLORS.length];
  const g = new T.Group();
  const dome = new T.Mesh(_hatGeo.dome, wxMat(col)); dome.position.y = -0.02; dome.castShadow = true; g.add(dome);
  const brim = new T.Mesh(_hatGeo.brim, _umbGeo.white || wxMat('#FFFDF8')); brim.rotation.x = Math.PI / 2; brim.position.y = -0.035; g.add(brim);
  const pom = new T.Mesh(_hatGeo.pom, wxMat('#FFFDF8')); pom.position.y = 0.145; g.add(pom);
  return g;
}
function wxApplyAccessories(){
  const want = WX_ACCESS[sim.weather] || {};
  let idx = 0;
  for(const a of cityState.minis.values()){
    const inst = a.inst;
    if(!inst || !inst.group || CITY_MINI_PICK[a.name]) continue;   // 반려동물은 제외
    if(!inst.headTop) continue;                                    // 날씨 소품을 얹을 수 있는 주민 캐릭터만
    if(want.umb && !a._umb){
      a._umb = wxUmbrellaGroup((a.k % 7) + idx++);
      const ht = inst.headTop;
      a._umb.userData.baseY = ht + 0.105;
      a._umb.position.set(0.075, a._umb.userData.baseY, 0.02);
      a._umb.scale.setScalar(clamp((inst.rigScale || 1) * 0.95, 0.82, 1.1));
      inst.group.add(a._umb);
    }
    if(want.hat && !a._hat){
      a._hat = wxHatGroup((a.k % 7) + idx++);
      a._hat.userData.baseY = (inst.headTop || 0.78) - 0.075;
      a._hat.position.set(0, a._hat.userData.baseY, 0);
      a._hat.scale.setScalar(clamp((inst.rigScale || 1) * 1.08, 0.82, 1.14));
      inst.group.add(a._hat);
    }
    if(a._umb) a._umb.visible = !!want.umb;
    if(a._hat) a._hat.visible = !!want.hat;
  }
}

/* ---- 📣 날씨 말풍선 (주민 반응) ---- */
const WX_SAY_LIST = {
  rain:    ['우산 하나요!', '☔ 우산 하나요!', '우산 챙겼어요!', '비 와요~'],
  snow:    ['따뜻해~', '🧣 따뜻해~', '❄️ 눈 온다!', '핫초코 한잔~'],
  hot:     ['시원해!', '🍦 시원해!', '🔥 더워요~ 아이스크림!'],
  cold:    ['붕어빵 최고!', '🐟 붕어빵 최고!', '🥶 따뜻하게 입자~'],
  typhoon: ['바람 세다! 집으로!', '🌀 바람 세다! 집으로!', '🌀 빨리 집으로!']
};
let wxLastSay = '';
function wxSayPick(list){
  let t = (Math.random() < 0.46) ? list[0] : list[(Math.random() * list.length) | 0];
  if(t === wxLastSay && list.length > 1) t = list[(list.indexOf(t) + 1) % list.length];
  wxLastSay = t;
  return t;
}
const _wxSayV = new T.Vector3();
function wxOnScreen(a){
  try {
    _wxSayV.set(a.px, (a.feetNow !== undefined ? a.feetNow : a.feet) + 0.6, a.pz).project(camera);
    return _wxSayV.z < 1 && _wxSayV.x > -0.86 && _wxSayV.x < 0.86 && _wxSayV.y > -0.72 && _wxSayV.y < 0.9;
  } catch(err){ return true; }
}
function wxSpawnSay(preferBonus){
  const list = WX_SAY_LIST[sim.weather]; if(!list) return false;
  const cands = [];
  for(const a of cityState.minis.values()){ if(a.inst && a.inst.group && a.inst.group.visible && a.inst.headTop && !CITY_MINI_PICK[a.name] && wxOnScreen(a)) cands.push(a); }
  if(!cands.length) return false;
  let who = null;
  const bonus = WX_BONUS[sim.weather] || { keys: [] };
  const bshops = (cityState.shops || []).filter(s => bonus.keys.indexOf(s.key) >= 0);
  if(preferBonus && bshops.length){
    let bd = 1e9;
    for(const c of cands){ for(const s of bshops){ const d = Math.hypot(c.px - (s.x + 0.5), c.pz - (s.z + 0.5)); if(d < bd && d < 12){ bd = d; who = c; } } }
  }
  if(!who) who = cands[(Math.random() * cands.length) | 0];
  return citySayShow(who, wxSayPick(list), 2400);
}

/* ---- 🏷️ 특수 상점 배지(×2) + 💰 코인 팝 + 🎉 레벨업 파티클 ---- */
const wxBadges = [];
function wxRefreshBadges(){
  if(!shopFxEl) return;
  const bonus = WX_BONUS[sim.weather] || { keys: [] };
  const list = (cityState.shops || []).filter(s => bonus.keys.indexOf(s.key) >= 0).slice(0, 10);
  while(wxBadges.length < list.length){
    const el = document.createElement('div'); el.className = 'shopBadge warm';
    shopFxEl.appendChild(el);
    wxBadges.push({ el: el, x:0, y:0, z:0, on:false });
  }
  wxBadges.forEach((b, i) => {
    if(i < list.length){
      const s = list[i];
      b.x = s.x + 0.5; b.y = s.topY + 0.22; b.z = s.z + 0.5;
      b.el.textContent = bonus.icon + ' ×2';
      b.on = true;
    } else { b.el.classList.remove('on'); b.on = false; }
  });
}
const _badgeV = new T.Vector3();
function wxUpdateBadges(){
  if(!wxBadges.length) return;
  const r = canvas.getBoundingClientRect();
  for(const b of wxBadges){
    if(!b.on) continue;
    _badgeV.set(b.x, b.y, b.z).project(camera);
    if(!(_badgeV.z < 1) || _badgeV.x < -1.05 || _badgeV.x > 1.05 || _badgeV.y < -1.05 || _badgeV.y > 1.05){ b.el.classList.remove('on'); continue; }
    b.el.classList.add('on');
    b.el.style.left = (r.left + (_badgeV.x * 0.5 + 0.5) * r.width).toFixed(1) + 'px';
    b.el.style.top = (r.top + (-_badgeV.y * 0.5 + 0.5) * r.height - 4).toFixed(1) + 'px';
  }
}
const _popV = new T.Vector3();
function spawnCoinPop(wx2, wy, wz, text){
  if(!shopFxEl) return;
  _popV.set(wx2, wy + 0.35, wz).project(camera);
  if(!(_popV.z < 1)) return;
  const r = canvas.getBoundingClientRect();
  const el = document.createElement('div'); el.className = 'coinPop';
  el.textContent = text;
  el.style.left = (r.left + (_popV.x * 0.5 + 0.5) * r.width).toFixed(1) + 'px';
  el.style.top = (r.top + (-_popV.y * 0.5 + 0.5) * r.height).toFixed(1) + 'px';
  shopFxEl.appendChild(el);
  setTimeout(() => { try { el.remove(); } catch(err){} }, 1500);
}
function simOnLevelUp(lv){
  showToast('🎉 마을 레벨 Lv.' + lv + ' 달성! 축하해요!', 2600);
  sfx('levelup');
  if(!shopFxEl) return;
  let cx = window.innerWidth / 2, cy = 120;
  if(simWidgetEl){ const r0 = simWidgetEl.getBoundingClientRect(); cx = r0.left + r0.width / 2; cy = r0.top + r0.height / 2; }
  const cols = ['#FF8FAB','#FFD35C','#7FC8F8','#8FE3C0','#C3A6FF','#FF9E6E','#FFF1B0'];
  for(let i = 0; i < 16; i++){
    const d = document.createElement('div'); d.className = 'confetti';
    d.style.left = cx.toFixed(0) + 'px'; d.style.top = cy.toFixed(0) + 'px';
    d.style.background = cols[i % cols.length];
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4, dd = 60 + Math.random() * 95;
    d.style.setProperty('--dx', (Math.cos(a) * dd).toFixed(0) + 'px');
    d.style.setProperty('--dy', (Math.sin(a) * dd * 0.8 + 46).toFixed(0) + 'px');
    d.style.setProperty('--rot', ((Math.random() * 2 - 1) * 360).toFixed(0) + 'deg');
    shopFxEl.appendChild(d);
    setTimeout(() => { try { d.remove(); } catch(err){} }, 1100);
  }
}
function simPayTick(){
  const shops = (cityState.shops || []).filter(s => SHOP_INFO[s.key] && !SHOP_INFO[s.key].noIncome);
  if(!shops.length) return;
  const sh = shops[sim.payIdx % shops.length]; sim.payIdx++;
  const bonus = (WX_BONUS[sim.weather] || { keys: [] }).keys.indexOf(sh.key) >= 0;
  const amt = bonus ? 10 : 5;
  sim.coins += amt; sim.earned += amt;
  spawnCoinPop(sh.x + 0.5, sh.topY, sh.z + 0.5, bonus ? ('💰 +' + amt + ' ×2') : ('💰 +' + amt));
  if(prefs.sound && (sim.payIdx % 2 === 1)){ tone(1180, 1560, 0.07, 'sine', 0.04); }
  const nl = simLevelFor(sim.earned);
  if(nl > sim.level){ sim.level = nl; simOnLevelUp(nl); }
  syncWxUI();
}

/* ---- 📅 하루가 지나면 (계절·날씨·기온) ---- */
function simNewDay(){
  sim.day++;
  if(sim.weatherMode === 'auto'){
    sim.wxIdx = (sim.day - 1) % simAutoList(sim.day).length;
    sim.weather = simAutoWeather(sim.day, sim.wxIdx);
    sim.autoT = 0;
    bodyEl.dataset.weather = sim.weather;
    applyAtmosphere(); applyTimeFx();
    wxOnWeatherChange(false);
  }
  sim.temp = simTempFor(sim.weather, simSeason(sim.day));
  syncWxUI(); saveSim();
  const se = simSeason(sim.day);
  showToast(se.icon + ' ' + se.name + ' ' + simDayInSeason(sim.day) + '일차 아침이에요!', 2200);
  if(prefs.sound){ [660, 880, 990].forEach((f, i) => tone(f, f, 0.18, 'sine', 0.05, i * 0.12)); }
}

/* ---- 🌀 태풍: 가까운 집·건물로 빨리 대피 ---- */
function cityNearestShelter(px, pz){
  const list = cityState.shelters || []; if(!list.length) return null;
  let best = null, bd = 1e9;
  for(const s of list){ const d = Math.abs(s.x - px) + Math.abs(s.z - pz); if(d < bd){ bd = d; best = s; } }
  return best;
}
function cityStormPlan(a){
  const sh = cityNearestShelter(a.px, a.pz); if(!sh) return null;
  const startK = a.cx + ',' + a.cy + ',' + a.cz;
  const startN = { x: a.cx, y: a.cy, z: a.cz, feet: a.feet, d: 0, p: null, k: startK };
  const nodes = new Map(); nodes.set(startK, startN);
  const q = [startN];
  let best = null, bs = 1e9;
  for(let qi = 0; qi < q.length && nodes.size < 420; qi++){
    const c = q[qi];
    if(c.d >= 1){ const sc = Math.abs(c.x + 0.5 - sh.x) + Math.abs(c.z + 0.5 - sh.z); if(sc < bs){ bs = sc; best = c; } }
    if(c.d >= 14) continue;
    for(let d = 0; d < 4; d++){
      const st = cityRoamStep(c, c.x + CDX[d], c.z + CDZ[d]); if(!st) continue;
      const kk = st.x + ',' + st.y + ',' + st.z; if(nodes.has(kk)) continue;
      const nd = { x: st.x, y: st.y, z: st.z, feet: st.feet, d: c.d + 1, p: c, k: kk };
      nodes.set(kk, nd); q.push(nd);
    }
  }
  if(!best) return null;
  const path = [];
  for(let n = best; n && n !== startN; n = n.p) path.push({ x: n.x, y: n.y, z: n.z, feet: n.feet });
  path.reverse();
  return { path: path, dist: best.d, target: sh };
}

/* ---- 🚌 파란 시내버스 · 🚒 소방차 이벤트 ---- */
const evBus = { inst:null, ag:null, on:false, nextT: 9, lifeT: 0, stopT: 0, stopKey: null };
const evFire = { inst:null, ag:null, phase:'idle', nextT: 46, t: 0, target: null, smoke: null, smokeBase: null, sirenT: 0 };
function evRoadCells(){
  return (cityState.roadList || []).filter(R => R.dirs.some(d => cityRoadNb(R, d)));
}
function evAttach(a, cell, dir){
  a.cellKey = citySKey(cell.x, cell.y, cell.z);
  a.dir = dir; a.prevDir = -1; a.s = 0; a.v = 0; a.holdT = 0;
  a.px = cell.x + 0.5; a.pz = cell.z + 0.5; a.py = cell.y + 0.07;
  a.heading = Math.atan2(-CDZ[dir], CDX[dir]);
}
function cityChooseDirTo(cell, comeDir, tx, tz){
  let best = -1, bs = 1e9;
  for(const d of cell.dirs){
    const nb = cityRoadNb(cell, d); if(!nb) continue;
    if(comeDir >= 0 && d === ((comeDir + 2) & 3)) continue;
    const sc = Math.abs(nb.x - tx) + Math.abs(nb.z - tz);
    if(sc < bs){ bs = sc; best = d; }
  }
  if(best < 0 && comeDir >= 0 && cityRoadNb(cell, (comeDir + 2) & 3)) best = (comeDir + 2) & 3;
  if(best < 0) best = cityChooseDir(cell, comeDir);
  return best;
}
/* 차량 공통 주행 (자동차와 같은 도로·차선 규칙, 신호등은 무시하고 부드럽게 달린다) */
function evMove(a, dt, cruise, opts){
  opts = opts || {};
  const roads = cityState.roads;
  const cell = roads.get(a.cellKey);
  if(!cell){ a.v = 0; return false; }
  if(a.dir < 0 || !cityRoadNb(cell, a.dir)){
    const nd = opts.aim ? cityChooseDirTo(cell, -1, opts.aim.x, opts.aim.z) : cityChooseDir(cell, -1);
    if(nd < 0){ a.v = 0; return false; }
    a.dir = nd; a.prevDir = -1; a.s = 0; a.v = 0;
  }
  const nb = cityRoadNb(cell, a.dir);
  let targetV = cruise;
  if(a.holdT > 0){ a.holdT -= dt; targetV = 0; }
  if(a.v < targetV) a.v = Math.min(targetV, a.v + CITY_ACC * 1.5 * dt);
  else a.v = Math.max(targetV, a.v - CITY_DEC * 1.7 * dt);
  a.s += a.v * dt;
  let arrivedCell = null;
  if(a.s >= 1){
    if(nb){
      a.cellKey = citySKey(nb.x, nb.y, nb.z); a.prevDir = a.dir; a.s = 0; arrivedCell = nb;
      const nd = opts.aim ? cityChooseDirTo(nb, a.prevDir, opts.aim.x, opts.aim.z) : cityChooseDir(nb, a.prevDir);
      a.dir = nd;
    } else { a.s = 1; a.v = 0; }
  }
  const cur = roads.get(a.cellKey) || cell;
  const d = a.dir >= 0 ? a.dir : 0;
  let px = cur.x + 0.5 + CDX[d] * Math.min(a.s, 1), pz = cur.z + 0.5 + CDZ[d] * Math.min(a.s, 1);
  const rx = -CDZ[d], rz = CDX[d];
  let px0 = rx, pz0 = rz;
  if(a.prevDir >= 0 && a.prevDir !== d){ const k = Math.min(1, a.s / 0.4); px0 = (-CDZ[a.prevDir]) * (1 - k) + rx * k; pz0 = (CDX[a.prevDir]) * (1 - k) + rz * k; }
  px += px0 * 0.17; pz += pz0 * 0.17;
  const gy = cur.y + 0.07;
  if(a.dir >= 0){ const want = Math.atan2(-CDZ[d], CDX[d]); a.heading = cityAngLerp(a.heading, want, dt * 7); }
  a.px = px; a.py = gy; a.pz = pz;
  if(a.inst){ a.inst.group.position.set(px, gy, pz); a.inst.group.rotation.y = a.heading; if(a.inst.setMoving) a.inst.setMoving(a.v > 0.04); }
  if(arrivedCell && opts.onCell) opts.onCell(a, arrivedCell);
  return true;
}
function evBusStopNear(cell){
  /* 도로 바로 옆(왕복 두 줄 도로너머 포함)에 버스 정류장이 있으면 정차 */
  for(let dx = -1; dx <= 1; dx++) for(let dz = -2; dz <= 2; dz++) for(let dy = 0; dy <= 1; dy++){
    const n = getB(cell.x + dx, cell.y + dy, cell.z + dz);
    if(n && BUS_STOP_KEYS[n]) return true;
  }
  return false;
}
function busSpawn(){
  if(evBus.on) return false;
  if(!MEGA || !MEGA.eventVehicles || !hasGL) return false;
  const cells = evRoadCells(); if(!cells.length) return false;
  const R = cells[(Math.random() * cells.length) | 0];
  const dirs = R.dirs.filter(d => cityRoadNb(R, d));
  const inst = MEGA.eventVehicles.bus();
  const a = { inst: inst, cellKey: null, dir: -1, prevDir: -1, s: 0, v: 0, px: 0, pz: 0, py: 0, heading: 0, holdT: 0 };
  evAttach(a, R, dirs[(Math.random() * dirs.length) | 0]);
  inst.group.position.set(a.px, a.py, a.pz); inst.group.rotation.y = a.heading;
  scene.add(inst.group);
  evBus.inst = inst; evBus.ag = a; evBus.on = true; evBus.lifeT = 30; evBus.stopT = 0; evBus.stopKey = null;
  evBus.nextT = 34 + Math.random() * 26;
  return true;
}
function evBusUpdate(dt, t){
  if(!evBus.on) return;
  const a = evBus.ag, inst = evBus.inst;
  if(!inst || !a){ evBus.on = false; return; }
  evBus.lifeT -= dt;
  if(evBus.stopT > 0){
    evBus.stopT -= dt; a.v = 0; a.holdT = 0;
    if(inst.setMoving) inst.setMoving(false);
    if(evBus.stopT <= 0) evBus.stopT = 0;
  } else {
    evMove(a, dt, 1.45, { onCell: (aa, cell) => {
      const ck = citySKey(cell.x, cell.y, cell.z);
      if(evBusStopNear(cell)){
        if(evBus.stopKey !== ck){
          evBus.stopKey = ck; evBus.stopT = 2.6; aa.holdT = 2.6; aa.v = 0;
          cityBubble('🚌 버스 도착!', aa.px, aa.py + 0.95, aa.pz, 2100, null);
          if(prefs.sound){ tone(520, 660, 0.13, 'sine', 0.05); }
        }
      } else evBus.stopKey = null;
    } });
  }
  if(inst.update) inst.update(t, dt);
  if(evBus.lifeT <= 0){
    try { scene.remove(inst.group); } catch(err){}
    evBus.on = false; evBus.inst = null; evBus.ag = null;
  }
}
function evEnsureSmoke(){
  if(evFire.smoke) return;
  try {
    const m = new T.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.72, depthWrite: false, color: 0xdadbe6, toneMapped: false });
    evFire.smoke = new T.Sprite(m); evFire.smoke.visible = false; scene.add(evFire.smoke);
  } catch(err){}
}
function evNearestRoad(x, z, maxD){
  let best = null, bd = 1e9;
  for(const R of evRoadCells()){ const d = Math.abs(R.x - x) + Math.abs(R.z - z); if(d < bd){ bd = d; best = R; } }
  if(!best || bd > (maxD || 9)) return null;
  return best;
}
function firePickTarget(){
  const shops = (cityState.shops || []).filter(s => SHOP_INFO[s.key] && !SHOP_INFO[s.key].noIncome);
  if(!shops.length || !evRoadCells().length) return null;
  const ok = [];
  for(const s of shops){ const r = evNearestRoad(s.x, s.z, 9); if(r) ok.push({ shop: s, road: r }); }
  if(!ok.length) return null;
  return ok[(Math.random() * ok.length) | 0];
}
function fireSpawn(){
  if(evFire.phase !== 'idle') return false;
  if(!MEGA || !MEGA.eventVehicles || !hasGL) return false;
  const tg = firePickTarget(); if(!tg) return false;
  const cells = evRoadCells().filter(R => !(R.x === tg.road.x && R.z === tg.road.z));
  if(!cells.length) return false;
  const near = cells.filter(R => { const d = Math.abs(R.x - tg.road.x) + Math.abs(R.z - tg.road.z); return d >= 2 && d <= 13; });
  const pool = near.length ? near : cells;
  const R = pool[(Math.random() * pool.length) | 0];
  const inst = MEGA.eventVehicles.fire();
  const a = { inst: inst, cellKey: null, dir: -1, prevDir: -1, s: 0, v: 0, px: 0, pz: 0, py: 0, heading: 0, holdT: 0 };
  evAttach(a, R, cityChooseDirTo(R, -1, tg.road.x, tg.road.z));
  inst.group.position.set(a.px, a.py, a.pz); inst.group.rotation.y = a.heading;
  if(inst.setMoving) inst.setMoving(true);
  scene.add(inst.group);
  evEnsureSmoke();
  evFire.smokeBase = { x: tg.shop.x + 0.5, y: tg.shop.topY + 0.05, z: tg.shop.z + 0.5 };
  if(evFire.smoke) evFire.smoke.visible = true;
  evFire.inst = inst; evFire.ag = a; evFire.phase = 'drive'; evFire.t = 0; evFire.target = tg; evFire.sirenT = 0.12;
  return true;
}
function evFireEnd(){
  if(evFire.inst){ try { scene.remove(evFire.inst.group); } catch(err){} }
  if(evFire.smoke) evFire.smoke.visible = false;
  evFire.inst = null; evFire.ag = null; evFire.phase = 'idle'; evFire.target = null;
  evFire.nextT = 72 + Math.random() * 55;
}
function evFireUpdate(dt, t){
  if(evFire.phase === 'idle'){
    evFire.nextT -= dt;
    if(evFire.nextT <= 0){ if(!fireSpawn()) evFire.nextT = 14; }
    return;
  }
  evFire.t += dt;
  const a = evFire.ag, inst = evFire.inst;
  if(!inst || !a){ evFire.phase = 'idle'; return; }
  if(evFire.smoke && evFire.smokeBase){
    const ph = (evFire.t * 0.5) % 1;
    evFire.smoke.position.set(evFire.smokeBase.x + Math.sin(ph * 6.2) * 0.13 * (0.4 + ph), evFire.smokeBase.y + ph * 1.5, evFire.smokeBase.z + Math.cos(ph * 5) * 0.1 * ph);
    evFire.smoke.scale.setScalar(0.4 + ph * 0.9);
    evFire.smoke.material.opacity = 0.72 * (1 - ph * 0.78);
  }
  if(evFire.phase === 'drive'){
    evFire.sirenT -= dt;
    if(evFire.sirenT <= 0){ evFire.sirenT = 0.98; sfx('siren'); }
    evMove(a, dt, 1.75, { aim: evFire.target.road });
    if(inst.update) inst.update(t, dt);
    const rc = cityState.roads.get(a.cellKey);
    const dd = rc ? (Math.abs(rc.x - evFire.target.road.x) + Math.abs(rc.z - evFire.target.road.z)) : 99;
    if(dd <= 1 && a.s >= 0.45){
      evFire.phase = 'spray'; evFire.t = 0; a.v = 0;
      if(inst.setMoving) inst.setMoving(false);
      cityBubble('🚒 삐뽀삐뽀! 불을 껐어요!', evFire.smokeBase.x, evFire.smokeBase.y + 0.4, evFire.smokeBase.z, 2600, null);
      showToast('🚒 소방차가 출동했어요! 안전하게 불을 껐어요', 2400);
    } else if(evFire.t > 18){ evFireEnd(); }
  } else if(evFire.phase === 'spray'){
    a.v = 0;
    if(inst.setMoving) inst.setMoving(false);
    if(inst.update) inst.update(t, dt);
    if(evFire.t > 2.8){ evFire.phase = 'out'; evFire.t = 0; }
  } else if(evFire.phase === 'out'){
    if(inst.update) inst.update(t, dt);
    if(evFire.t > 1.1){ evFireEnd(); }
  }
}
function evUpdate(dt, t){
  if(!hasGL) return;
  evBus.nextT -= dt;
  if(!evBus.on && evBus.nextT <= 0){ if(!busSpawn()) evBus.nextT = 9; }
  evBusUpdate(dt, t);
  evFireUpdate(dt, t);
}

/* ---- 🎵 힐링 배경음 (Web Audio 루프 BGM) ---- */
const BGM_NOTE = { C3:130.81, D3:146.83, E3:164.81, F3:174.61, G3:196.0, A3:220.0, B3:246.94, C4:261.63, D4:293.66, E4:329.63, F4:349.23, G4:392.0, A4:440.0, B4:493.88, C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99, A5:880.0, B5:987.77, C6:1046.5, D6:1174.66, E6:1318.51, F6:1396.91, G6:1567.98 };
const BGM_DAY = { wave:'triangle', step:0.255, vol:0.05, decay:0.36, notes: [
  'C5','E5','G5','E5', 'A5','G5','E5','D5', 'C5','D5','E5','G5', 'A5',null,'G5',null,
  'E5','G5','A5','G5', 'E5','D5','C5','D5', 'E5','D5','C5','D5', 'E5',null,'C5',null,
  'G5','A5','C6','A5', 'G5','E5','D5','E5', 'C5','D5','E5','G5', 'A5',null,'G5',null,
  'E5','G5','E5','D5', 'C5','D5','E5','C5', 'D5','E5','G5','A5', 'G5',null,'E5',null
]};
const BGM_NIGHT = { wave:'sine', step:0.62, vol:0.042, decay:1.05, notes: [
  'F5','A5','C6','A5', 'G5','F5','D5',null, 'E5','F5','A5','G5', 'F5',null,null,null,
  'C5','F5','A5','G5', 'F5','E5','D5',null, 'G5','A5','C6','A5', 'F5',null,null,null
]};
const bgm = { ctx:null, master:null, timer:null, step:0, nextT:0, started:false, noiseGain:null, noiseFlt:null };
function bgmEnsureNodes(){
  if(bgm.ctx || !actx) return;
  try {
    const ctx = actx;
    bgm.ctx = ctx;
    const master = ctx.createGain(); master.gain.value = 0.0001; master.connect(ctx.destination);
    bgm.master = master;
    /* 비·바람 소리 레이어: 아주 부드러운 노이즈 (평소에는 gain 0) */
    const len = Math.floor(ctx.sampleRate * 2.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    let last = 0;
    for(let i = 0; i < len; i++){ const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3 + w * 0.22; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1600; flt.Q.value = 0.4;
    const ng = ctx.createGain(); ng.gain.value = 0.0001;
    src.connect(flt); flt.connect(ng); ng.connect(master); src.start();
    bgm.noiseSrc = src; bgm.noiseGain = ng; bgm.noiseFlt = flt;
  } catch(err){ bgm.ctx = null; bgm.master = null; }
}
function bgmNote(freq, t0, dur, wave, vol, decay){
  const ctx = bgm.ctx; if(!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.018);
  g.gain.exponentialRampToValueAtTime(vol * 0.42, t0 + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
  o.connect(g); g.connect(bgm.master);
  o.start(t0); o.stop(t0 + decay + 0.05);
}
function bgmModeNow(){ return timeMode === 'night' ? 'night' : 'day'; }
function bgmSchedule(){
  const ctx = bgm.ctx; if(!ctx || !bgm.started) return;
  try {
    const night = bgmModeNow() === 'night';
    const set = night ? BGM_NIGHT : BGM_DAY;
    if(bgm.nextT < ctx.currentTime - 0.3) bgm.nextT = ctx.currentTime + 0.05;
    let guard = 0;
    while(bgm.nextT < ctx.currentTime + 0.4 && guard++ < 12){
      const name = set.notes[bgm.step % set.notes.length];
      if(name){
        const f = BGM_NOTE[name];
        if(f) bgmNote(f, bgm.nextT, set.step, set.wave, set.vol, set.decay);
        if(night && bgm.step % 8 === 0 && BGM_NOTE['F3']) bgmNote(BGM_NOTE['F3'], bgm.nextT, set.step, 'sine', set.vol * 0.6, set.decay * 1.6);
      }
      bgm.step++; bgm.nextT += set.step;
    }
  } catch(err){}
}
function bgmUpdateWeather(){
  if(!bgm.ctx || !bgm.noiseGain) return;
  try {
    const c = bgm.ctx; const w = sim.weather;
    let target = 0.0001, freq = 1500, q = 0.4, type = 'lowpass';
    if(w === 'rain'){ target = 0.055; freq = 1900; type = 'lowpass'; }
    else if(w === 'typhoon'){ target = 0.085; freq = 520; q = 0.7; type = 'bandpass'; }
    else if(w === 'cold' || w === 'snow'){ target = 0.02; freq = 900; type = 'lowpass'; }
    bgm.noiseGain.gain.setTargetAtTime(target, c.currentTime, 0.5);
    bgm.noiseFlt.type = type; bgm.noiseFlt.frequency.setTargetAtTime(freq, c.currentTime, 0.5); bgm.noiseFlt.Q.setTargetAtTime(q, c.currentTime, 0.5);
  } catch(err){}
}
function bgmStart(){
  if(!prefs.sound) return false;
  const ctx = getAudio(); if(!ctx) return false;
  bgmEnsureNodes(); if(!bgm.ctx) return false;
  if(bgm.started) return true;
  bgm.started = true; bgm.step = 0; bgm.nextT = ctx.currentTime + 0.08;
  try { bgm.master.gain.cancelScheduledValues(ctx.currentTime); bgm.master.gain.setValueAtTime(0.0001, ctx.currentTime); bgm.master.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 0.9); } catch(err){}
  bgm.timer = setInterval(bgmSchedule, 110);
  bgmUpdateWeather();
  bgmSchedule();
  return true;
}
function bgmStop(){
  if(bgm.timer){ clearInterval(bgm.timer); bgm.timer = null; }
  bgm.started = false;
  if(bgm.ctx && bgm.master){ try { const c = bgm.ctx; bgm.master.gain.cancelScheduledValues(c.currentTime); bgm.master.gain.setTargetAtTime(0.0001, c.currentTime, 0.04); } catch(err){} }
}
let bgmKicked = false;
function bgmKick(){
  /* 첫 사용자 터치에서만 배경음 시작 (브라우저 자동재생 규칙) */
  if(bgmKicked) return;
  bgmKicked = true;
  if(prefs.sound) bgmStart();
}
window.addEventListener('pointerdown', bgmKick, true);
window.addEventListener('keydown', bgmKick, true);

/* ---- 🕒 메인 루프에서 매 프레임 ---- */
function simUpdate(dt, t, now){
  try {
    /* 날짜·계절 */
    sim.dayT += dt;
    if(sim.dayT >= SIM_DAY_SEC){ sim.dayT -= SIM_DAY_SEC; simNewDay(); }
    /* 자동 날씨 순환 */
    if(sim.weatherMode === 'auto'){
      sim.autoT += dt;
      if(sim.autoT >= SIM_AUTO_WX_SEC){
        sim.autoT = 0;
        sim.wxIdx = (sim.wxIdx + 1) % simAutoList(sim.day).length;
        sim.weather = simAutoWeather(sim.day, sim.wxIdx);
        sim.temp = simTempFor(sim.weather, simSeason(sim.day));
        bodyEl.dataset.weather = sim.weather;
        applyAtmosphere(); applyTimeFx();
        wxOnWeatherChange(true);
        syncWxUI(); saveSim();
        showToast(wxToastMsg(), 1600);
      }
    }
    /* 상점 매출 */
    sim.payT += dt;
    if(sim.payT >= SIM_PAY_SEC){ sim.payT = 0; simPayTick(); }
    /* 날씨 말풍선 */
    if(sim.weather !== 'sunny'){
      sim.sayT -= dt;
      if(sim.sayT <= 0){ sim.sayT = 2.7 + Math.random() * 1.8; wxSpawnSay(false); }
    }
    wxUpdateParticles(dt, t);
    wxUpdateBadges();
    evUpdate(dt, t);
    if(simTextEl){ const tt = simWidgetText(); if(simTextEl.textContent !== tt) simTextEl.textContent = tt; }
    sim.saveT += dt;
    if(sim.saveT > 5){ sim.saveT = 0; saveSim(); }
  } catch(err){}
}
function simOnWorldRefreshed(){
  /* syncCity 뒤에 항상: 새로 놓인 주민에게 우산·털모자를 씌우고, 특수 상점 배지를 새로 고침 */
  wxApplyAccessories();
  wxRefreshBadges();
}
function simInit(){
  simLoad();
  sim.wxIdx = 0;
  if(sim.weatherMode === 'auto'){
    sim.wxIdx = (sim.day - 1) % simAutoList(sim.day).length;
    sim.weather = simAutoWeather(sim.day, sim.wxIdx);
  }
  sim.temp = simTempFor(sim.weather, simSeason(sim.day));
  bodyEl.dataset.weather = sim.weather;
  applyAtmosphere();
  syncWxUI();
  wxSetParticles(sim.weather);
  bgmUpdateWeather();
}
simInit();
window.addEventListener('pagehide', () => { try { saveSim(); } catch(err){} });

/* ---- toast & hint ---- */
const toastEl = document.getElementById('toast');
let toastTimer = null;
let toastClassTimer = null;
function endToastClass(){
  clearTimeout(toastClassTimer);
  toastClassTimer = setTimeout(() => { try{ document.body.classList.remove('toasting'); }catch(err){} }, 320);
}
function dismissToast(){
  try{
    clearTimeout(toastTimer);
    clearTimeout(toastClassTimer);
    toastEl.style.transition = 'none';
    toastEl.classList.remove('show');
    document.body.classList.remove('toasting');
    requestAnimationFrame(() => { try{ toastEl.style.transition = ''; }catch(err){} });
  }catch(err){}
}
function showToast(msg, ms){
  hideHint();
  /* 토스트와 날씨 팝오버는 서로 겹치지 않게: 토스트가 뜨면 팝오버를 닫는다 */
  try{ if(typeof wxPopEl !== 'undefined' && wxPopEl && !wxPopEl.hidden) closeWxPop(); }catch(err){}
  clearTimeout(toastClassTimer);
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  document.body.classList.add('toasting');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.classList.remove('show'); endToastClass(); }, ms || 1900);
}
let hintHidden = false;
function hideHint(){
  if(hintHidden) return;
  hintHidden = true;
  hintEl.classList.add('gone');
}

/* ---- stars ---- */
(function buildStars(){
  const wrap = document.getElementById('stars');
  const rng = mulberry32(2026);
  let html = '';
  for(let i = 0; i < 76; i++){
    const x = (rng() * 100).toFixed(2), y = (rng() * 72).toFixed(2);
    const s = (1 + rng() * 2.2).toFixed(1);
    const d = (2.4 + rng() * 3.2).toFixed(1);
    const dl = (rng() * 3).toFixed(1);
    html += '<i style="left:' + x + '%;top:' + y + '%;width:' + s + 'px;height:' + s + 'px;animation-duration:' + d + 's;animation-delay:' + dl + 's"></i>';
  }
  wrap.innerHTML = html;
})();

/* ---- chip icon ---- */
drawCubeIcon(document.getElementById('chipIcon'), { top: 'grass_top', side: 'grass_side' });

/* ============================================================
   Render loop
============================================================ */
let frames = 0;
let lastNow = performance.now();
let renderBroken = false;
function onRenderError(err){
  renderBroken = true;
  const msg = (err && err.message) ? err.message : String(err);
  gfxDiag.renderError = msg;
  if(window.__voxelErrShow) window.__voxelErrShow('3D 렌더 오류: ' + msg);
  if(window.__voxelFatal){
    window.__voxelFatal('3D 화면을 그리지 못했어요',
      '그림을 그리는 중 문제가 생겼어요. 앱을 완전히 껐다가 다시 열어 보시고, 계속 이 화면이 나오면 아래 [오류 내용]을 캡처해서 보내 주세요.',
      msg + ' / ' + (gfxDiag.context || '') + ' tier ' + gfxDiag.tier);
  }
}

function loop(){
  requestAnimationFrame(loop);
  const now = performance.now();
  const t = now * 0.001;

  if(camTween){
    const k = Math.min(1, (now - camTween.t0) / camTween.ms);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const f = camTween.from, tt = camTween.to;
    if(tt.az !== undefined) az = f.az + (tt.az - f.az) * e;
    if(tt.el !== undefined) el = f.el + (tt.el - f.el) * e;
    if(tt.dist !== undefined) dist = f.dist + (tt.dist - f.dist) * e;
    if(tt.tx !== undefined){ target.x = f.tx + (tt.tx - f.tx) * e; }
    if(tt.ty !== undefined){ target.y = f.ty + (tt.ty - f.ty) * e; }
    if(tt.tz !== undefined){ target.z = f.tz + (tt.tz - f.tz) * e; }
    updateCamera();
    if(k >= 1) camTween = null;
  }

  const dtTrain = Math.min(0.06, Math.max(0, (now - lastNow) / 1000));
  if(trainState.path && trainState.running){
    let ns = trainState.s + trainState.speed * dtTrain * trainState.dir;
    const total = trainState.path.total;
    if(trainState.path.closed){ ns = ((ns % total) + total) % total; }
    else if(ns > total - 0.15){ ns = total - 0.15; trainState.dir = -1; }
    else if(ns < 0.15){ ns = 0.15; trainState.dir = 1; }
    trainState.s = ns;
  }
  updateTrainTransform(now);
  updateAnimItems(t, dtTrain);
  updateOpenItems(dtTrain);
  if(coasterState.path){
    const cTotal = coasterState.path.total;
    let ns = coasterState.s + COASTER_SPEED * dtTrain * coasterState.dir;
    if(coasterState.path.closed) ns = ((ns % cTotal) + cTotal) % cTotal;
    else if(ns >= cTotal){ ns = cTotal; coasterState.dir = -1; }
    else if(ns <= 0){ ns = 0; coasterState.dir = 1; }
    coasterState.s = ns;
  }
  updateCoasterCarts(now);
  cityUpdate(dtTrain, t, now);
  simUpdate(dtTrain, t, now);

  if(hlDirty){ computeHighlight(); hlDirty = false; }

  if(arrowSprite.visible){
    arrowSprite.position.y = arrowBaseY + Math.sin(t * 4.2) * 0.08;
  }
  if(hlGlow.visible){
    hlGlowMat.opacity = 0.42 + Math.sin(t * 3.6) * 0.14;
  }
  // chimney smoke
  if(smokeSprites[0].visible){
    for(let i = 0; i < smokeSprites.length; i++){
      const ph = ((now * 0.00013) + i * 0.25) % 1;
      const sp = smokeSprites[i];
      sp.position.set(
        5.5 + Math.sin(ph * 6.3 + i * 1.7) * 0.35 * (0.3 + ph),
        13.0 + ph * 4.4,
        0.5 + Math.cos(ph * 5.1 + i * 2.1) * 0.3 * ph
      );
      sp.scale.setScalar(1.1 + ph * 2.1);
    }
  }
  // lantern glow flicker at night
  if(timeMode !== 'day' && glowSprites.length){
    const base = TIME_MODES[timeMode].glow;
    for(let i = 0; i < glowSprites.length; i++){
      const s = glowSprites[i];
      if(!s.userData.on) continue;
      s.material.opacity = base * (0.9 + Math.sin(t * 5 + i * 2.3) * (timeMode === 'night' ? 0.13 : 0.08));
    }
  }
  if(renderer && !renderBroken){ try { renderer.render(scene, camera); } catch(err){ onRenderError(err); } }
  frames++;
  lastNow = now;
  if(frames === 1) window.__UI_READY = true;
  if(frames === 4 && hasGL && !renderBroken) window.__READY = true;
}

/* ---- robustness: keep the canvas alive if the browser drops the GL context ---- */
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }, false);
canvas.addEventListener('webglcontextrestored', () => { rebuildAll(); refreshWorldFx(); }, false);

/* ---- desktop keyboard shortcuts ---- */
window.addEventListener('keydown', e => {
  if(e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if(k === 'escape'){ if(roofMenuEl && !roofMenuEl.hidden) closeRoofMenu(); else if(cfmEl && !cfmEl.hidden) closePresetConfirm(); else if(!sheet.hidden) closeSheet(); return; }
  if(roofMenuEl && !roofMenuEl.hidden) return;
  if(!sheet.hidden) return;
  if(k === 'b') setTool('place');
  else if(k === 'x') setTool('break');
  else if(k === 'z') undo();
  else if(k === 'h') setCutaway(!cutaway);
  else if(k === 't') cycleTime();
  else if(k === 'r') rotateAct();
  else if(k === 'p') setPaintMode(!paintMode);
  else if(k === 'g') openRoofMenu();
  else if(k === 's') setTool(tool === 'scale' ? 'place' : 'scale');
  else if(k >= '1' && k <= '9'){
    const list = BLOCKS_UI.filter(d => d.cat === category);
    const d = list[+k - 1];
    if(d) selectBlock(d.key);
  }
});

/* ============================================================
   Boot
============================================================ */
(function boot(){
  try {
  loadPrefs();
  category = prefs.category;
  Object.assign(selected, prefs.selected);
  cutaway = prefs.cutaway;
  cutY = prefs.cutY;

  const mig = ensureSlotsMeta();          // 첫 방문이면 기존 vhb_world_v2 집을 1번 집으로 100% 그대로 승계
  activeSlot = (mig.active >= 1 && mig.active <= 3) ? mig.active : 1;
  const saved = readSlotPayload(activeSlot);
  // fresh start (no saved world yet): open the wide 64×64 flat meadow; the furnished cabin lives in the 🏠 menu
  applyPayloadToWorld(saved);
  const hadSave = !!saved;
  if(saved && (saved.migrated || typeof saved.blocks !== 'number' || !saved.savedAt)) saveNow();   // 승계한 집에 블록 수·저장 시각을 채워 둔다
  worldReady = true;

  resize();
  window.addEventListener('resize', () => { clearTimeout(resize._t); resize._t = setTimeout(resize, 60); });
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  if(window.ResizeObserver){
    const ro = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--dockh', (visibleDockHeight() + 16) + 'px');
      updateViewOffset(window.innerWidth, window.innerHeight);
      camera.updateProjectionMatrix();
      positionSliceBar();
    });
    ro.observe(dockEl);
    ro.observe(topbarEl);
    const sbObs = document.getElementById('subbar');
    if(sbObs) ro.observe(sbObs);
  }
  if(document.fonts && document.fonts.ready && document.fonts.ready.then){
    document.fonts.ready.then(() => { try { layoutTopHud(); } catch(err){} }).catch(() => {});
  }

  // tab counts (item count badge)
  document.querySelectorAll('#tabs .tab').forEach(t => {
    const n = BLOCKS_UI.filter(d => d.cat === t.dataset.cat).length;
    if(n){
      const b = document.createElement('b');
      b.className = 'cnt'; b.textContent = n;
      t.appendChild(b);
    }
  });

  syncTabs();
  renderSlots();
  updateSelNameSoft();
  syncCutUI();
  syncSoundUI();
  syncGroundUI();
  syncScaleUI();
  setTool('place', true);
  setTime(prefs.time, true);
  updateUndoBtn();

  rebuildAll();
  refreshWorldFx();
  resetCamera(preset);
  resize();
  applyDockState(false);
  updateDockPill();

  trainState.running = prefs.train !== false;
  ensureTrainObjects();
  rebuildTrainPath(false);
  rebuildCoasterPath(false);

  setTimeout(() => hideHint(), 11000);
  if(!hadSave && preset === 'flat') showToast('🌱 64×64 넓은 잔디밭이에요! 마음껏 지어 보세요');
  if(preset === 'village' && trainState.path) trainState.running = true;
  loop();

  window.__GAME = {
    get state(){
      return {
        preset, time: timeMode, cutaway, cutY, tool, category,
        selected: selected[category], undo: undoStack.length,
        blocks: world.size, overrides: overrides.size,
        grid: [GX0, GX1, GZ0, GZ1], editY: [MIN_EDIT_Y, MAX_EDIT_Y],
        chunks: chunks.length, chunkSize: CHUNK_SIZE,
        lastRebuildChunks, rebuildMs: lastRebuildMs, rebuildAllMs: lastRebuildAllMs,
        minDist: minDist(), maxDist: maxDist(), fitDist,
        dist, az, el, target: target.toArray(),
        calls: renderer ? renderer.info.render.calls : 0, tris: renderer ? renderer.info.render.triangles : 0,
        gl: hasGL, glContext: gfxDiag.context || 'none', glTier: gfxDiag.tier,
        frames, hl: hlCell,
        placeRot,
        placeScale, scales: scaleOverrides.size,
        rot: hlCell ? getRot(hlCell.x, hlCell.y, hlCell.z) : 0,
        train: {
          ok: !!trainState.path, closed: trainState.closed, total: +(trainState.total || 0).toFixed(2),
          running: trainState.running, s: +(trainState.s || 0).toFixed(3), dir: trainState.dir,
          segs: trainState.path ? trainState.path.segs.length : 0,
          engine: trainState.engine ? trainState.engine.position.toArray().map(v => +v.toFixed(2)) : null,
          visible: !!(trainState.engine && trainState.engine.visible)
        }
      };
    },
    getBlock: (x, y, z) => getB(x, y, z) || null,
    chunkAt: (x, z) => chunkIndexAt(x, z),
    hiddenAt: (x, y, z) => !!(cutaway && y > cutY),
    place: (x, y, z, key, rot, scale) => applyUserSet(x, y, z, BLOCK_ID[key], rot, undefined, false, scale),
    remove: (x, y, z) => applyUserSet(x, y, z, 0),
    undo, setTool, selectBlock, rotateCell, rotateAct, toggleTrain,
    setPlaceRot: (r) => { placeRot = (r | 0) & 3; updateSelName(); hlDirty = true; },
    getRot: (x, y, z) => getRot(x, y, z),
    getScale: (x, y, z) => getScale(x, y, z),
    boundsOf: (x, y, z) => { const n = getB(x, y, z); if(!n) return null; return scaledBlockAabb(x, y, z, n, BLOCKS[n], getRot(x, y, z), getScale(x, y, z)); },
    setScaleAt: (x, y, z, s) => applyScaleToCell(x, y, z, s, true),
    cycleScaleAt: (x, y, z) => {
      const n = getB(x, y, z); if(!n || !isScalable(BLOCKS[n])) return false;
      return applyScaleToCell(x, y, z, nextScaleOf(getScale(x, y, z)), true);
    },
    setPlaceScale: (s) => setPlaceScale(s, true),
    scaleInfo: () => {
      const cells = {};
      for(const [k, v] of scaleOverrides){ if(!world.has(k)) continue; cells[DK(k).join(',')] = { name: world.get(k), scale: v, bounds: scaledBlockAabb(DK(k)[0], DK(k)[1], DK(k)[2], world.get(k), BLOCKS[world.get(k)], getRot(DK(k)[0], DK(k)[1], DK(k)[2]), v) }; }
      return { placeScale, count: scaleOverrides.size, cells };
    },
    trainInfo: () => ({ ok: !!trainState.path, closed: trainState.closed, total: trainState.total,
      running: trainState.running, s: trainState.s, dir: trainState.dir,
      segs: trainState.path ? trainState.path.segs.length : 0,
      path: trainState.path ? trainState.path.segs.map(sg => [sg.x, sg.z, sg.type, sg.pIn, sg.pOut]) : null,
      engine: trainState.engine ? trainState.engine.position.toArray() : null,
      cars: trainState.cars.map(c => c.position.toArray()) }),
    rebuildTrainPath: () => rebuildTrainPath(true),
    rebuildCoasterPath: () => rebuildCoasterPath(true),
    setPaintMode: (v) => setPaintMode(v, true),
    get paintMode(){ return paintMode; },
    coasterRails: () => Array.from(collectCoasterRails().values()).map(r => ({ x: r.x, y: r.y, z: r.z, type: r.type, rot: r.rot, ports: r.ports })),
    coasterTry: () => { try { return buildCoasterPath(); } catch(e){ return { error: String(e && e.stack || e) }; } },
    animInfo: () => ({
      anim: animItems.size,
      keys: Array.from(animItems.values()).map(a => a.name + '@' + a.x + ',' + a.y + ',' + a.z),
      coaster: coasterState.path ? { segs: coasterState.path.segs.length, closed: coasterState.path.closed, total: +coasterState.path.total.toFixed(2), s: +coasterState.s.toFixed(2), carts: coasterCarts ? coasterCarts.filter(g => g.visible).length : 0 } : null
    }),
    refreshFx: () => refreshWorldFx(),
    cityInfo: () => ({
      roads: cityState.roadList.length,
      lights: Array.from(cityState.lights.values()).map(L => {
        const li = animItems.get(L.k);
        return { x: L.x, y: L.y, z: L.z, phase: (li && li.inst && li.inst.getPhase) ? li.inst.getPhase() : null };
      }),
      cars: Array.from(cityState.cars.values()).map(a => ({
        name: a.name, onRoad: a.onRoad, cell: a.cellKey, dir: a.dir, s: +a.s.toFixed(3), v: +a.v.toFixed(3),
        waiting: !!a.waiting, x: +a.px.toFixed(2), y: +(a.py || 0).toFixed(2), z: +a.pz.toFixed(2),
        pos: a.inst ? a.inst.group.position.toArray().map(v => +v.toFixed(2)) : null,
        visible: !!(a.inst && a.inst.group.visible), moving: !!(a.inst && a.inst.setMoving && a.v > 0.04)
      })),
      minis: Array.from(cityState.minis.values()).map(a => ({
        name: a.name, cell: [a.cx, a.cy, a.cz], walking: !!a.walking || a.s < 1, s: +(a.s || 1).toFixed(3),
        feet: +(a.feetNow || 0).toFixed(3), x: +a.px.toFixed(2), z: +a.pz.toFixed(2),
        greet: !!(a.inst && a.inst.isGreeting && a.inst.isGreeting()),
        idleT: +a.idleT.toFixed(2), dir: a.dir, opts: (a.s >= 1 && !a.path) ? cityMiniOptions(a).length : -1,
        pos: a.inst ? a.inst.group.position.toArray().map(v => +v.toFixed(2)) : null,
        mode: a.mode, pathLeft: a.path ? (a.path.length - a.pi) : 0, tripCount: a.tripCount || 0,
        lastTrip: a.lastTrip || null, scale: a.scale || 1, sayT: +(a.sayT || 0).toFixed(2),
        scout: a.inst ? { visible: !!a.inst.group.visible, moving: !!a.walking } : null
      }))
    }),
    moveInInfo: () => ({
      phase: moveIn.phase, offerOpen: moveIn.offerOpen, key: moveIn.key, label: moveIn.label,
      title: miTitleEl ? miTitleEl.textContent : '',
      drop: moveIn.drop ? { x: moveIn.drop.x, y: moveIn.drop.y, z: moveIn.drop.z, feet: moveIn.drop.feet, fx: moveIn.drop.fx, fz: moveIn.drop.fz } : null,
      truck: moveIn.inst ? moveIn.inst.group.position.toArray().map(v => +v.toFixed(2)) : null,
      truckHeading: moveIn.inst ? +moveIn.inst.group.rotation.y.toFixed(2) : null,
      from: moveIn.from, to: moveIn.to, parts: moveIn.parts.length, visits: moveIn.visits, autoT: +moveIn.autoT.toFixed(1),
      residents: Array.from(cityState.minis.values()).filter(a => a.name.indexOf('neighbor_') === 0).map(a => ({ name: a.name, cell: [a.cx, a.cy, a.cz], x: +a.px.toFixed(2), z: +a.pz.toFixed(2), feet: +a.feetNow.toFixed(2), walking: !!a.walking, mode: a.mode, tripCount: a.tripCount || 0 })),
      says: sayBubbles.filter(s => s.agent).map(s => ({ name: s.agent.name, text: s.el.textContent })),
      sayLog: cityState.sayLog.slice(-12),
      sayEls: sayBubbles.filter(s => s.agent && s.el.classList.contains('on')).map(s => { const r = s.el.getBoundingClientRect(); return { text: s.el.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })
    }),
    idMap: () => Object.assign({}, BLOCK_ID),
    weatherInfo: () => ({ mode: sim.weatherMode, weather: sim.weather, temp: sim.temp, day: sim.day, season: simSeason(sim.day).key, dayInSeason: simDayInSeason(sim.day), coins: sim.coins, earned: sim.earned, level: sim.level, widget: simTextEl ? simTextEl.textContent : '', bonus: (WX_BONUS[sim.weather] || {}).tag || '', bonusKeys: ((WX_BONUS[sim.weather] || {}).keys || []).slice(), popOpen: !!(wxPopEl && !wxPopEl.hidden) }),
    setWeather: (k, silent) => setWeather(k, { silent: !!silent }),
    simInfo: () => ({ coins: sim.coins, earned: sim.earned, level: sim.level, day: sim.day, weather: sim.weather, mode: sim.weatherMode, temp: sim.temp, sayLog: cityState.sayLog.slice(-14), badges: wxBadges.filter(b => b.on).map(b => b.el.textContent), beacons: wxBadges.filter(b => b.on && b.el.classList.contains('on')).length, accessories: { umb: Array.from(cityState.minis.values()).filter(a => a._umb && a._umb.visible).length, hat: Array.from(cityState.minis.values()).filter(a => a._hat && a._hat.visible).length, umbGroups: Array.from(cityState.minis.values()).filter(a => a._umb).length, hatGroups: Array.from(cityState.minis.values()).filter(a => a._hat).length }, particles: { rain: wxFx.rainCount, snow: wxFx.snowCount, rainVisible: !!(wxFx.rainLine && wxFx.rainLine.visible), snowVisible: !!(wxFx.snowPts && wxFx.snowPts.visible), rainY: wxFx.drops && wxFx.drops[0] ? +wxFx.drops[0].y.toFixed(2) : null, snowY: wxFx.flakes && wxFx.flakes[0] ? +wxFx.flakes[0].y.toFixed(2) : null }, bgm: { started: bgm.started, ctx: !!bgm.ctx, timer: !!bgm.timer, mode: bgmModeNow(), step: bgm.step }, temp: sim.temp, atmo: { hemi: +hemi.intensity.toFixed(3), sun: +sun.intensity.toFixed(3), sunColor: '#' + sun.color.getHexString(), glowTint: (glowSprites[0] && glowSprites[0].userData.warm) ? glowSprites.find(s => s.userData.warm) ? '#' + glowSprites.find(s => s.userData.warm).material.color.getHexString() : '' : '' } }),
    simTick: (seconds) => { const steps = Math.max(1, Math.round((seconds || 0) / 0.05)); for(let i = 0; i < steps; i++) simUpdate(0.05, performance.now() * 0.001 + i * 0.05, performance.now()); return { coins: sim.coins, day: sim.day, weather: sim.weather }; },
    simPay: () => { simPayTick(); return { coins: sim.coins, earned: sim.earned, level: sim.level }; },
    addCoins: (n) => { sim.coins += n | 0; sim.earned += Math.max(0, n | 0); const nl = simLevelFor(sim.earned); if(nl > sim.level){ sim.level = nl; simOnLevelUp(nl); } syncWxUI(); return sim.coins; },
    setSimDay: (d) => { sim.day = Math.max(1, d | 0); sim.wxIdx = (sim.day - 1) % simAutoList(sim.day).length; if(sim.weatherMode === 'auto') sim.weather = simAutoWeather(sim.day, sim.wxIdx); sim.temp = simTempFor(sim.weather, simSeason(sim.day)); bodyEl.dataset.weather = sim.weather; applyAtmosphere(); applyTimeFx(); wxOnWeatherChange(false); syncWxUI(); return sim.day; },
    spawnBus: () => busSpawn(),
    busInfo: () => ({ on: evBus.on, nextT: +evBus.nextT.toFixed(1), lifeT: +evBus.lifeT.toFixed(1), stopT: +evBus.stopT.toFixed(2), ag: evBus.ag ? { cell: evBus.ag.cellKey, dir: evBus.ag.dir, s: +evBus.ag.s.toFixed(2), v: +evBus.ag.v.toFixed(2), x: +evBus.ag.px.toFixed(2), z: +evBus.ag.pz.toFixed(2), py: +evBus.ag.py.toFixed(2) } : null }),
    triggerFire: () => fireSpawn(),
    fireInfo: () => ({ phase: evFire.phase, nextT: +evFire.nextT.toFixed(1), t: +evFire.t.toFixed(2), target: evFire.target ? { key: evFire.target.shop.key, x: evFire.target.shop.x, z: evFire.target.shop.z, road: [evFire.target.road.x, evFire.target.road.z] } : null, ag: evFire.ag ? { cell: evFire.ag.cellKey, dir: evFire.ag.dir, v: +evFire.ag.v.toFixed(2), x: +evFire.ag.px.toFixed(2), z: +evFire.ag.pz.toFixed(2) } : null }),
    shopList: () => (cityState.shops || []).map(s => ({ key: s.key, x: s.x, y: s.y, z: s.z, topY: +s.topY.toFixed(2), scale: s.scale })),
    openWxPop, closeWxPop, bgmStart, bgmStop, bgmKick,
    wxSayNow: (ms) => { const ok = wxSpawnSay(true); if(ok){ for(const sb of sayBubbles){ if(sb.agent) sb.until = performance.now() + (ms || 6000); } } return ok; },
    wxBadgeEls: () => wxBadges.filter(b => b.on).map(b => { const r = b.el.getBoundingClientRect(); return { text: b.el.textContent, on: b.el.classList.contains('on'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }),
    openMoveInOffer: () => openMoveInOffer(), closeMoveInOffer: () => closeMoveInOffer(), startMoveIn: () => startMoveIn(),
    setMoveInTimer: (s) => { moveIn.autoT = +s; moveIn.lastNow = 0; return true; },
    pickMoveInName: (key) => { if(!BLOCKS[key]) return false; moveIn.key = key; moveIn.label = BLOCKS[key].label; moveIn.name = moveIn.label; return true; },
    sayNow: (i, text) => { const a = Array.from(cityState.minis.values())[i]; if(!a) return false; return citySayShow(a, text || citySayPick(a), 2400); },
    citySim: (dt, n) => { const d = dt || 0.016; const t0 = performance.now() * 0.001; for(let i = 0; i < (n || 1); i++){ const tt = t0 + i * d; for(const ai of animItems.values()){ if(ai.inst && ai.inst.update) ai.inst.update(tt, d); } cityUpdateMinis(tt, d); } return true; },
    freezeMinis: (v) => { for(const a of cityState.minis.values()){ a.path = null; a.pi = 0; a.walking = false; a.s = 1; a.idleT = v ? 99999 : 0.5; if(v){ a.px = a.cx + 0.5; a.pz = a.cz + 0.5; a.feetNow = a.feet; a.heading = a.headingWant; } } return true; },
    advanceLight: (x, y, z) => cityAdvanceLight(x, y, z),
    pickAgentAt: (cx, cy) => { const ag = cityPickAgent(cx, cy); return ag ? { type: ag.type, name: ag.agent.name || ('light@' + ag.agent.x + ',' + ag.agent.y + ',' + ag.agent.z) } : null; },
    greetMini: (x, y, z) => cityGreetMini(x, y, z),
    honkCar: (x, y, z) => cityHonkCar(x, y, z),
    setCategory: (c) => { category = c; syncTabs(); renderSlots(); updateSelNameSoft(); },
    setCutaway, setCutY, setTime, cycleTime,
    resetPreset, saveNow,
    switchSlot, restoreBackup, openPresetConfirm, closePresetConfirm, makeNewInSlot, overwriteInActiveSlot,
    get activeSlot(){ return activeSlot; },
    slotsInfo: () => ({ active: activeSlot, slots: SLOT_NUMS.map(n => slotSummary(n)), backup: (() => { const b = readBackup(); return b ? { from: b.from || null, blocks: b.blocks || 0, savedAt: b.savedAt || 0 } : null; })() }),
    autoRoof: (style) => doMagicRoof(style),
    roofStyle: (style) => doMagicRoof(style),
    clearRoofOnly: () => clearRoofOnly(),
    openRoofMenu, closeRoofMenu,
    findRoofPlan: (opts) => findRoofPlan(opts),
    ghostInfo: () => ({
      visible: !!(ghostGroup.visible && ghostState.visible), key: ghostState.key, rot: ghostState.rot, scale: ghostState.scale,
      cell: ghostState.cell, hash: ghostState.hash, bounds: ghostState.bounds, opacity: ghostMatColor.opacity, edgeOpacity: ghostMatAtlas.opacity,
      edgeColor: '#' + GHOST_EDGE_COLOR.toString(16).padStart(6, '0'),
      meshes: [ghostAtlasMesh, ghostColorMesh, ghostGlowMesh].filter(m => m.visible).length,
      edgeVerts: (ghostEdgeLines.visible && ghostEdgeLines.geometry && ghostEdgeLines.geometry.attributes && ghostEdgeLines.geometry.attributes.position) ? ghostEdgeLines.geometry.attributes.position.count : 0,
      hlGroupVisible: hlGroup.visible
    }),
    groundInfo: () => ({ protect: groundProtect, label: btnGround ? btnGround.querySelector('.lbl').textContent : '', pressed: btnGround ? btnGround.getAttribute('aria-pressed') : '' }),
    isProtectedGround: (x, y, z) => isProtectedGround(x, y, z),
    setGroundProtect: (v) => setGroundProtect(v, true),
    toggleAt: (x, y, z) => toggleOpenable(x, y, z),
    isOpenable: (name) => isOpenableName(name),
    openInfo: () => ({
      open: Array.from(openCells).map(k => DK(k).join(',')),
      items: Array.from(openItems.values()).map(a => ({
        name: a.name, x: a.x, y: a.y, z: a.z, rot: a.rot, sound: a.sound,
        t: +a.t.toFixed(3), target: a.target,
        pose: a.leaves.map(lf => +(lf.mode === 'pos' ? lf.obj.position[lf.axis] : lf.obj.rotation[lf.axis]).toFixed(3))
      }))
    }),
    screenOf: (x, y, z) => {
      const v = new T.Vector3(x + 0.5, y + 0.5, z + 0.5).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
    },
    worldToScreen: (wx, wy, wz) => {
      const v = new T.Vector3(wx, wy, wz).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
    },
    tapAt: (cx, cy) => onTap(cx, cy),
    pickAt: (cx, cy) => pickVoxel(cx, cy),
    highlightNow: () => computeHighlight(),
    setCam: (o) => {
      if(o.az !== undefined) az = o.az;
      if(o.el !== undefined) el = o.el;
      if(o.dist !== undefined){ dist = o.dist; userZoomed = true; }
      if(o.target) target.set(o.target[0], o.target[1], o.target[2]);
      updateCamera();
    },
    setPointer: (x, y) => { lastPointer = x === null ? null : { x, y }; hlDirty = true; },
    clearHighlight: () => { setHighlight(null, false, tool); hlDirty = false; },
    resetCamera: () => { userZoomed = false; resetCamera(preset); }
  };

  /* WebGL 을 끝내 만들지 못했을 때: 알림 카드로 이유를 보여 주고(버튼·아이콘은 살려 둔 채) 멈춘다 */
  if(!hasGL){
    window.__VOXEL_GL_FAIL = true;
    if(window.__voxelFatal){
      const names = gfxDiag.attempts.map(a => a.name || '없음').join(' → ');
      const errs = [];
      gfxDiag.attempts.forEach(a => { if(a.err && errs.indexOf(a.err) < 0) errs.push(a.err); });
      let ua = '';
      try { ua = String(navigator.userAgent || '').replace(/\s+/g, ' ').slice(0, 72); } catch(err){}
      window.__voxelFatal(
        '3D 화면을 켜지 못했어요',
        '이 기기에서 3D 그래픽을 시작하지 못했어요. 앱을 완전히 껐다가 다시 열어 보시고, 계속 이 화면이 나오면 아래 [오류 내용]을 캡처해서 보내 주세요.',
        '시도: ' + names + (errs.length ? ' / ' + errs.join(', ') : '') + (ua ? '\n기기: ' + ua : '')
      );
    }
  }
  } catch(err){
    /* boot 도중 예상 못 한 오류: 조용히 멈추지 않고 이유를 화면에 보여 준다 */
    const msg = (err && err.message) ? err.message : String(err);
    gfxDiag.bootError = msg;
    if(window.__voxelErrShow) window.__voxelErrShow('시작 오류: ' + msg);
    if(window.__voxelFatal){
      window.__voxelFatal('앱을 시작하지 못했어요',
        '앱을 완전히 껐다가 다시 열어 보시고, 계속 이 화면이 나오면 아래 [오류 내용]을 캡처해서 보내 주세요.',
        msg);
    }
  }
})();

})();
