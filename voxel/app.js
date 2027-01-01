/* ============================================================
   우리 집 3D 복셀 빌더 — app.js
   Three.js (r160, bundled locally) voxel house-building sandbox
============================================================ */
(function(){
'use strict';

const T = window.THREE;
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

/* ============================================================
   Expansion tiles (v3: 75+ blocks) — same 16×16 pure pixel-art style
============================================================ */
function woolTile(name, seed, base, light, dark){
  mkTile(name, seed, (g, r) => {
    px(g, 0, 0, 16, 16, base);
    for(let y = 0; y < 16; y++){
      for(let x = 0; x < 16; x++){
        const a = (x + y) & 3, b = (x - y + 16) & 3;
        if(a === 0) px(g, x, y, 1, 1, light);
        else if(b === 0) px(g, x, y, 1, 1, dark);
      }
    }
    for(let i = 0; i < 10; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 1, r() < 0.5 ? light : dark);
  });
}
function smoothTile(name, seed, base, light, dark){
  mkTile(name, seed, (g, r) => {
    px(g, 0, 0, 16, 16, base);
    for(let i = 0; i < 24; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? light : dark);
    px(g, 2, 1, 3, 1, light); px(g, 9, 10, 3, 1, dark); px(g, 4, 13, 2, 1, light);
  });
}
function roofTile2(name, seed, c1, c2, c3, c4, c5){
  mkTile(name, seed, (g) => {
    px(g, 0, 0, 16, 16, c3);
    for(let row = 0; row < 4; row++){
      const y = row * 4;
      px(g, 0, y, 16, 1, c1);
      px(g, 0, y + 1, 16, 1, c2);
      px(g, 0, y + 2, 16, 1, c3);
      px(g, 0, y + 3, 16, 1, c4);
      const off = (row % 2) * 2;
      for(let x = off; x < 16; x += 4){
        px(g, x, y, 1, 3, c5);
        px(g, x + 1, y, 2, 1, c1);
      }
    }
  });
}
function glassTile(name, seed, tint, tint2, shine){
  mkTile(name, seed, (g) => {
    g.clearRect(0, 0, 16, 16);
    g.fillStyle = tint; g.fillRect(0, 0, 16, 16);
    g.fillStyle = tint2; g.fillRect(1, 9, 14, 6);
    g.fillStyle = shine;
    g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
    g.fillStyle = 'rgba(255,255,255,0.86)';
    for(let i = 0; i < 5; i++) g.fillRect(4 + i, 10 - i, 1, 1);
    for(let i = 0; i < 3; i++) g.fillRect(10 + i, 12 - i, 1, 1);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(3, 12, 1, 1); g.fillRect(12, 5, 1, 1);
  });
}
function neonTile(name, seed, frame, mid, core, hot){
  mkTile(name, seed, (g) => {
    px(g, 0, 0, 16, 16, frame);
    px(g, 1, 1, 14, 14, mid);
    px(g, 2, 2, 12, 12, core);
    px(g, 3, 3, 10, 10, mid);
    px(g, 4, 4, 8, 8, core);
    px(g, 2, 7, 12, 2, hot);
    px(g, 7, 2, 2, 12, hot);
    px(g, 5, 5, 2, 2, hot);
    px(g, 0, 0, 16, 1, frame); px(g, 0, 15, 16, 1, frame);
  });
}

/* 🧱 건축 확장 */
mkTile('quartz', 101, (g, r) => {
  px(g, 0, 0, 16, 16, '#f3efe6');
  for(let i = 0; i < 30; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#fbf8f0', '#eae4d8', '#fffdf8'][(r() * 3) | 0]);
  for(let i = 0; i < 4; i++) px(g, (r() * 10) | 0, (r() * 16) | 0, 3 + ((r() * 2) | 0), 1, '#e3dccd');
  px(g, 0, 0, 16, 1, '#ffffff'); px(g, 0, 15, 16, 1, '#ddd5c4');
});
mkTile('sandstone', 102, (g, r) => {
  px(g, 0, 0, 16, 16, '#e8d39a');
  for(let y = 0; y < 16; y += 4){ px(g, 0, y, 16, 1, '#f2e2b2'); px(g, 0, y + 3, 16, 1, '#d2b97c'); }
  for(let i = 0; i < 44; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#dcc588', '#f0dda6', '#cfb678'][(r() * 3) | 0]);
  for(let i = 0; i < 3; i++) px(g, (r() * 12) | 0, (r() * 16) | 0, 3, 1, '#c9ae70');
});
smoothTile('concrete_red', 103, '#d9453a', '#ee6a5f', '#b8322a');
smoothTile('concrete_yellow', 104, '#f2c83a', '#ffe07a', '#d4a520');
smoothTile('concrete_gray', 105, '#7d7f85', '#95979e', '#66686e');
mkTile('obsidian', 106, (g, r) => {
  px(g, 0, 0, 16, 16, '#1c1428');
  for(let i = 0; i < 60; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#2a1f3d', '#241a34', '#33264a', '#170f22'][(r() * 4) | 0]);
  for(let i = 0; i < 8; i++) px(g, (r() * 14) | 0, (r() * 14) | 0, 2, 1, '#4a3a78');
  for(let i = 0; i < 5; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 1, 1, '#7a63c4');
  px(g, 3, 4, 1, 3, '#5b4a95'); px(g, 10, 9, 2, 1, '#5b4a95');
});
mkTile('dark_plank', 107, (g, r) => {
  px(g, 0, 0, 16, 16, '#5a3c22');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#6f4c2c');
    px(g, 0, y + 3, 16, 1, '#3f2915');
    px(g, 0, y + 1, 16, 1, '#634324');
    for(let i = 0; i < 4; i++) px(g, (r() * 13) | 0, y + 1 + ((r() * 2) | 0), 2 + ((r() * 2) | 0), 1, '#523620');
    const jx = (row % 2 === 0) ? 5 : 12;
    px(g, jx, y, 1, 4, '#33200f');
  }
});
mkTile('marble', 108, (g) => {
  px(g, 0, 0, 16, 16, '#f7f5f1');
  for(let i = 0; i < 30; i++) px(g, (i * 7 + 3) % 16, (i * 11 + 5) % 16, 1, 1, ['#ffffff', '#ece8e2', '#e2ddd5'][i % 3]);
  const veins = [[1, 2, 5, 1], [8, 1, 5, 1], [3, 8, 5, 1], [10, 9, 4, -1], [6, 13, 4, 1]];
  for(const [x0, y0, l, dir] of veins){
    for(let i = 0; i < l; i++) px(g, (x0 + i) & 15, ((y0 + Math.floor(i * 0.6) * dir) % 16 + 16) % 16, 1, 1, i % 2 ? '#cfc9c1' : '#dcd7cf');
  }
  px(g, 0, 0, 16, 1, '#ffffff'); px(g, 0, 15, 16, 1, '#e0dbd3'); px(g, 0, 0, 1, 16, '#ffffff'); px(g, 15, 0, 1, 16, '#e4dfd8');
});
mkTile('check_floor', 109, (g) => {
  for(let y = 0; y < 16; y++){
    for(let x = 0; x < 16; x++){
      const on = (((x >> 2) + (y >> 2)) & 1) === 0;
      px(g, x, y, 1, 1, on ? '#fff1f4' : '#f4a9bd');
    }
  }
  for(let i = 0; i < 16; i += 4){ px(g, i, 0, 1, 16, 'rgba(190,120,140,0.35)'); px(g, 0, i, 16, 1, 'rgba(190,120,140,0.35)'); }
  px(g, 1, 1, 2, 1, '#ffffff'); px(g, 5, 5, 2, 1, '#ffffff');
});
roofTile2('roof_red', 110, '#ff9a8a', '#ee5a50', '#d8443c', '#a52e2a', '#b23630');
roofTile2('roof_blue', 111, '#9cc8ff', '#5a8fe8', '#4576d0', '#2f57a6', '#355fae');
roofTile2('roof_green', 112, '#a6e6a0', '#5fbf6a', '#49a556', '#2f7f40', '#358744');
roofTile2('roof_gray', 113, '#c6cdd6', '#9099a5', '#7a838f', '#5a626d', '#646c78');

/* 🎨 색블록·유리 확장 */
woolTile('wool_pink', 120, '#f7a8c4', '#ffc4d9', '#ea8fb0');
woolTile('wool_mint', 121, '#9ee6d0', '#c2f4e4', '#7fd3bc');
woolTile('wool_sky', 122, '#9fd6fb', '#c6e8ff', '#7fc1ef');
woolTile('wool_yellow', 123, '#ffe58a', '#fff2b8', '#f2d268');
woolTile('wool_lavender', 124, '#c9b4f2', '#e0d2ff', '#b09ae0');
woolTile('wool_white', 125, '#f4f2ec', '#ffffff', '#e0dcd2');
woolTile('wool_black', 126, '#34343c', '#4a4a55', '#22222a');
smoothTile('pastel_pink', 127, '#f6b8cd', '#ffd4e2', '#e79bb6');
smoothTile('pastel_mint', 128, '#a8e8d4', '#c8f6e8', '#8ad4bf');
smoothTile('pastel_sky', 129, '#a8d9fa', '#c9ebff', '#8bc6ee');
smoothTile('pastel_yellow', 130, '#ffe89a', '#fff3c4', '#efd27c');
smoothTile('pastel_lavender', 131, '#cdb8f5', '#e2d4ff', '#b59ee2');
glassTile('glass_clear', 132, 'rgba(212,240,255,0.30)', 'rgba(180,225,250,0.22)', 'rgba(240,252,255,0.9)');
glassTile('glass_blue', 133, 'rgba(70,160,250,0.52)', 'rgba(50,130,225,0.38)', 'rgba(170,220,255,0.95)');
glassTile('glass_pink', 134, 'rgba(255,130,185,0.48)', 'rgba(240,100,160,0.35)', 'rgba(255,200,225,0.95)');
glassTile('glass_yellow', 135, 'rgba(255,215,80,0.48)', 'rgba(245,190,50,0.34)', 'rgba(255,240,180,0.95)');
glassTile('glass_green', 136, 'rgba(95,205,120,0.48)', 'rgba(70,175,95,0.34)', 'rgba(195,245,205,0.95)');

/* 🌾 농장·정원 확장 */
mkTile('farmland_top', 140, (g, r) => {
  px(g, 0, 0, 16, 16, '#6b4426');
  for(let row = 0; row < 4; row++){
    const y = row * 4;
    px(g, 0, y, 16, 1, '#8a5a33');
    px(g, 0, y + 1, 16, 2, '#5a381f');
    px(g, 0, y + 3, 16, 1, '#74492a');
    for(let x = (row % 2) * 3; x < 16; x += 6) px(g, x, y + 1, 1, 2, '#3f2713');
  }
  for(let i = 0; i < 14; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, '#a06b3f');
});
mkTile('farmland_side', 141, (g, r) => {
  dirtFill(g, r);
  px(g, 0, 0, 16, 4, '#6b4426');
  px(g, 0, 0, 16, 1, '#8a5a33');
  for(let x = 0; x < 16; x += 3) px(g, x, 4, 2, 1, '#7a4e2b');
});
mkTile('gravel', 142, (g, r) => {
  px(g, 0, 0, 16, 16, '#8e8a84');
  const pal = ['#a5a19a', '#77736d', '#b3aea6', '#6a6660', '#9b968f', '#c0bbb2'];
  for(let i = 0; i < 70; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 2, pal[(r() * pal.length) | 0]);
  for(let i = 0; i < 8; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 1, '#59554f');
});
mkTile('sand', 143, (g, r) => {
  px(g, 0, 0, 16, 16, '#f0dda2');
  for(let i = 0; i < 46; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#f7e8b8', '#e3cf90', '#fbf0c8', '#dcc788'][(r() * 4) | 0]);
  for(let i = 0; i < 5; i++) px(g, (r() * 14) | 0, (r() * 16) | 0, 2, 1, '#e8d597');
});
mkTile('snow', 144, (g, r) => {
  px(g, 0, 0, 16, 16, '#f2f8ff');
  for(let i = 0; i < 40; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#ffffff', '#e3effc', '#d9e8f8'][(r() * 3) | 0]);
  for(let i = 0; i < 5; i++) px(g, (r() * 14) | 0, (r() * 16) | 0, 2, 1, '#e8f2fd');
});
mkTile('ice', 145, (g) => {
  g.clearRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(150,215,250,0.72)'; g.fillRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(200,238,255,0.55)'; g.fillRect(0, 0, 16, 4);
  g.fillStyle = 'rgba(120,190,235,0.55)'; g.fillRect(1, 9, 14, 5);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  const cracks = [[2, 3, 5], [3, 3, 1], [3, 4, 1], [3, 5, 1], [9, 8, 4], [9, 8, 1], [9, 9, 1], [9, 10, 1], [12, 9, 1], [13, 10, 1], [5, 12, 4], [5, 12, 1], [5, 13, 1], [5, 14, 1]];
  for(const [x, y, w] of cracks) g.fillRect(x, y, w, 1);
  g.fillStyle = 'rgba(238,251,255,0.97)'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
});
mkTile('lava', 146, (g, r) => {
  px(g, 0, 0, 16, 16, '#e2541c');
  for(let i = 0; i < 26; i++) px(g, (r() * 14) | 0, (r() * 16) | 0, 2 + ((r() * 2) | 0), 2, ['#f57a1e', '#ff9a2e', '#d4421a'][(r() * 3) | 0]);
  for(let i = 0; i < 14; i++) px(g, (r() * 14) | 0, (r() * 16) | 0, 2, 1, '#ffd35e');
  for(let i = 0; i < 9; i++) px(g, (r() * 14) | 0, (r() * 16) | 0, 1, 1, '#fff2a8');
  for(let i = 0; i < 8; i++) px(g, (r() * 12) | 0, (r() * 16) | 0, 3, 1, '#a82a12');
});

/* ✨ 빛·장식 확장 */
mkTile('glowstone', 150, (g, r) => {
  px(g, 0, 0, 16, 16, '#c98f2e');
  const pal = ['#ffd35e', '#ffe89a', '#f4b942', '#fff2c4', '#e0a63a'];
  for(let y = 0; y < 16; y += 4){
    for(let x = 0; x < 16; x += 4){
      const ox = x + ((r() * 2) | 0), oy = y + ((r() * 2) | 0);
      px(g, ox, oy, 3, 3, pal[(r() * pal.length) | 0]);
      px(g, ox + 1, oy, 1, 1, '#fff6d0');
    }
  }
  for(let i = 0; i < 10; i++) px(g, (r() * 15) | 0, (r() * 15) | 0, 2, 1, '#8a5e1c');
});
neonTile('neon_pink', 151, '#7a2a5a', '#ff4fa3', '#ff8fc8', '#ffe0f0');
neonTile('neon_sky', 152, '#1f4f7a', '#38b6ff', '#8fe0ff', '#eafaff');
neonTile('neon_yellow', 153, '#7a5a1a', '#ffcc1f', '#ffe97a', '#fffbe0');
mkTile('gold', 154, (g) => {
  px(g, 0, 0, 16, 16, '#f2c334');
  px(g, 1, 1, 14, 14, '#ffd95a');
  px(g, 2, 2, 5, 2, '#fff3a8'); px(g, 2, 2, 2, 5, '#fff3a8');
  px(g, 10, 11, 4, 2, '#d9a520'); px(g, 12, 8, 2, 3, '#d9a520');
  px(g, 0, 0, 16, 1, '#ffe887'); px(g, 0, 15, 16, 1, '#b9881a'); px(g, 0, 0, 1, 16, '#ffe887'); px(g, 15, 0, 1, 16, '#b9881a');
  for(let i = 0; i < 6; i++) px(g, (i * 3 + 2) % 12 + 2, (i * 5 + 3) % 12 + 2, 1, 1, '#ffe066');
});
mkTile('diamond', 155, (g) => {
  px(g, 0, 0, 16, 16, '#2fb7c9');
  px(g, 1, 1, 14, 14, '#57d8e8');
  px(g, 4, 3, 8, 2, '#b8f6ff'); px(g, 3, 5, 10, 4, '#8aecf8'); px(g, 5, 9, 6, 3, '#5fd4e6'); px(g, 6, 12, 4, 2, '#3fb2c8');
  px(g, 5, 4, 3, 2, '#ffffff'); px(g, 10, 8, 2, 2, '#d9fbff');
  px(g, 0, 0, 16, 1, '#9bf2ff'); px(g, 0, 15, 16, 1, '#1a8fa3'); px(g, 0, 0, 1, 16, '#9bf2ff'); px(g, 15, 0, 1, 16, '#1a8fa3');
});
mkTile('heart', 156, (g) => {
  px(g, 0, 0, 16, 16, '#ff9ec4');
  px(g, 0, 0, 16, 1, '#ffc4dc'); px(g, 0, 15, 16, 1, '#e87aa8');
  for(let i = 0; i < 16; i++){ if(i % 2) px(g, i, 0, 1, 1, '#ffd4e6'); }
  const rows = ['.###.###.', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  for(let ry = 0; ry < rows.length; ry++){
    const line = rows[ry];
    for(let rx = 0; rx < line.length; rx++){
      if(line[rx] !== '#') continue;
      px(g, 3 + rx, 4 + ry, 1, 1, (ry === 0 || (ry === 1 && rx < 3)) ? '#ff6b93' : '#ff3d6e');
    }
  }
  px(g, 4, 5, 2, 2, '#ffd0de');
});
mkTile('star', 157, (g, r) => {
  px(g, 0, 0, 16, 16, '#5b46a8');
  for(let i = 0; i < 22; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, ['#6a54bb', '#4b3890', '#7a63cc'][(r() * 3) | 0]);
  px(g, 2, 3, 1, 1, '#fff2a8'); px(g, 13, 4, 1, 1, '#fff2a8'); px(g, 12, 13, 1, 1, '#fff2a8'); px(g, 3, 12, 1, 1, '#fff2a8');
  const rows = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'];
  for(let ry = 0; ry < rows.length; ry++){
    const line = rows[ry];
    for(let rx = 0; rx < line.length; rx++){
      if(line[rx] !== '#') continue;
      px(g, 4 + rx, 4 + ry, 1, 1, ry < 3 ? '#fff08a' : '#ffd94a');
    }
  }
  px(g, 7, 5, 2, 2, '#fffbd0');
});

const TILE_NAMES = [
  'grass_top', 'grass_side', 'dirt', 'stone', 'cobble', 'oak_log_side', 'oak_log_top', 'oak_plank',
  'birch_plank', 'brick', 'plaster', 'glass', 'water', 'roof_terracotta', 'roof_mint', 'roof_slate',
  'leaves', 'leaves2', 'lantern', 'door',
  'quartz', 'sandstone', 'concrete_red', 'concrete_yellow', 'concrete_gray', 'obsidian', 'dark_plank', 'marble',
  'check_floor', 'roof_red', 'roof_blue', 'roof_green', 'roof_gray',
  'wool_pink', 'wool_mint', 'wool_sky', 'wool_yellow', 'wool_lavender', 'wool_white', 'wool_black',
  'pastel_pink', 'pastel_mint', 'pastel_sky', 'pastel_yellow', 'pastel_lavender',
  'glass_clear', 'glass_blue', 'glass_pink', 'glass_yellow', 'glass_green',
  'farmland_top', 'farmland_side', 'gravel', 'sand', 'snow', 'ice', 'lava',
  'glowstone', 'neon_pink', 'neon_sky', 'neon_yellow', 'gold', 'diamond', 'heart', 'star'
];
const ATLAS_COLS = 8, ATLAS_ROWS = Math.ceil(TILE_NAMES.length / ATLAS_COLS);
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

/* ---- 확장 가구·농장·장식 복셀 미니 모델 (v3) ---- */
MODEL_BOXES.piano = [
  [0.06, 0.00, 0.10, 0.20, 0.36, 0.26, '#3b3049'],
  [0.80, 0.00, 0.10, 0.94, 0.36, 0.26, '#3b3049'],
  [0.06, 0.34, 0.08, 0.94, 0.46, 0.88, '#4a3d5e'],
  [0.06, 0.46, 0.10, 0.94, 0.94, 0.30, '#2d2438'],
  [0.12, 0.52, 0.30, 0.88, 0.86, 0.335, '#3f3456'],
  [0.06, 0.46, 0.30, 0.94, 0.535, 0.88, '#f8f4ea'],
  [0.14, 0.535, 0.34, 0.20, 0.56, 0.62, '#1f1b26'],
  [0.27, 0.535, 0.34, 0.33, 0.56, 0.62, '#1f1b26'],
  [0.43, 0.535, 0.34, 0.49, 0.56, 0.62, '#1f1b26'],
  [0.56, 0.535, 0.34, 0.62, 0.56, 0.62, '#1f1b26'],
  [0.70, 0.535, 0.34, 0.76, 0.56, 0.62, '#1f1b26'],
  [0.34, 0.90, 0.255, 0.66, 0.95, 0.305, '#f2e6c8']
];
MODEL_BOXES.stove = [
  [0.06, 0.00, 0.10, 0.94, 0.62, 0.88, '#eef2f6'],
  [0.06, 0.62, 0.06, 0.94, 0.72, 0.92, '#3c4048'],
  [0.14, 0.16, 0.88, 0.86, 0.50, 0.92, '#c3ccd4'],
  [0.20, 0.22, 0.92, 0.80, 0.44, 0.935, '#4c5661'],
  [0.26, 0.28, 0.935, 0.74, 0.38, 0.94, '#ff9a4a'],
  [0.14, 0.52, 0.88, 0.86, 0.58, 0.93, '#aab4bd'],
  [0.18, 0.535, 0.93, 0.28, 0.565, 0.945, '#3c4048'],
  [0.32, 0.535, 0.93, 0.42, 0.565, 0.945, '#3c4048'],
  [0.46, 0.535, 0.93, 0.56, 0.565, 0.945, '#3c4048'],
  [0.60, 0.535, 0.93, 0.70, 0.565, 0.945, '#3c4048'],
  [0.12, 0.72, 0.26, 0.44, 0.76, 0.58, '#23272d'],
  [0.56, 0.72, 0.26, 0.88, 0.76, 0.58, '#23272d'],
  [0.22, 0.76, 0.36, 0.34, 0.80, 0.48, '#ff8a3a'],
  [0.66, 0.76, 0.36, 0.78, 0.80, 0.48, '#ff8a3a']
];
MODEL_BOXES.fridge = [
  [0.14, 0.00, 0.16, 0.86, 0.98, 0.82, '#eef3f7'],
  [0.14, 0.58, 0.82, 0.86, 0.61, 0.845, '#c3ced8'],
  [0.20, 0.64, 0.84, 0.26, 0.92, 0.88, '#93a1ad'],
  [0.20, 0.30, 0.84, 0.26, 0.54, 0.88, '#93a1ad'],
  [0.32, 0.70, 0.83, 0.44, 0.80, 0.85, '#ffb3c7'],
  [0.58, 0.74, 0.83, 0.70, 0.84, 0.85, '#9bd7ff'],
  [0.14, 0.97, 0.16, 0.86, 1.0, 0.82, '#dfe7ee']
];
MODEL_BOXES.island = [
  [0.06, 0.00, 0.10, 0.44, 0.40, 0.88, '#b98455'],
  [0.48, 0.00, 0.10, 0.94, 0.40, 0.88, '#b98455'],
  [0.04, 0.40, 0.06, 0.96, 0.50, 0.94, '#e9dcc9'],
  [0.12, 0.18, 0.88, 0.40, 0.24, 0.915, '#e8c98c'],
  [0.54, 0.18, 0.88, 0.82, 0.24, 0.915, '#e8c98c'],
  [0.16, 0.50, 0.24, 0.42, 0.56, 0.50, '#fff8ec'],
  [0.24, 0.56, 0.30, 0.34, 0.66, 0.40, '#ef5340'],
  [0.50, 0.50, 0.58, 0.66, 0.62, 0.74, '#9bd7ff'],
  [0.26, 0.50, 0.64, 0.52, 0.58, 0.84, '#d9a86c']
];
MODEL_BOXES.washbasin = [
  [0.44, 0.00, 0.36, 0.56, 0.44, 0.64, '#e3ebf2'],
  [0.10, 0.44, 0.14, 0.90, 0.70, 0.86, '#f6f9fc'],
  [0.16, 0.70, 0.20, 0.84, 0.735, 0.82, '#e2eaf2'],
  [0.24, 0.66, 0.28, 0.76, 0.72, 0.74, '#86c4e8'],
  [0.62, 0.735, 0.34, 0.72, 0.92, 0.42, '#c9d3dc'],
  [0.52, 0.88, 0.34, 0.72, 0.93, 0.42, '#dbe3ea'],
  [0.20, 0.735, 0.62, 0.34, 0.82, 0.76, '#ffd23f']
];
MODEL_BOXES.toilet = [
  [0.26, 0.00, 0.30, 0.74, 0.36, 0.84, '#f7fafc'],
  [0.20, 0.36, 0.26, 0.80, 0.46, 0.88, '#e6edf3'],
  [0.26, 0.46, 0.34, 0.74, 0.48, 0.78, '#a8cfe8'],
  [0.20, 0.00, 0.06, 0.80, 0.74, 0.28, '#f1f5f9'],
  [0.20, 0.74, 0.06, 0.80, 0.80, 0.28, '#dbe4ec'],
  [0.42, 0.58, 0.28, 0.58, 0.66, 0.32, '#b7c2cc']
];
MODEL_BOXES.bunk_bed = [
  [0.08, 0.00, 0.06, 0.20, 0.96, 0.18, '#b07a48'],
  [0.80, 0.00, 0.06, 0.92, 0.96, 0.18, '#b07a48'],
  [0.08, 0.00, 0.80, 0.20, 0.96, 0.92, '#b07a48'],
  [0.80, 0.00, 0.80, 0.92, 0.96, 0.92, '#b07a48'],
  [0.14, 0.36, 0.12, 0.86, 0.42, 0.88, '#c98f58'],
  [0.18, 0.42, 0.14, 0.82, 0.52, 0.84, '#f48fb4'],
  [0.18, 0.52, 0.62, 0.82, 0.58, 0.90, '#fff7ee'],
  [0.18, 0.50, 0.44, 0.82, 0.53, 0.48, '#dd6f97'],
  [0.14, 0.78, 0.12, 0.86, 0.84, 0.88, '#c98f58'],
  [0.18, 0.84, 0.14, 0.82, 0.92, 0.84, '#78b4f2'],
  [0.18, 0.92, 0.62, 0.82, 0.96, 0.90, '#fff7ee'],
  [0.03, 0.10, 0.40, 0.07, 0.90, 0.46, '#a36d3d'],
  [0.03, 0.10, 0.58, 0.07, 0.90, 0.64, '#a36d3d'],
  [0.03, 0.30, 0.40, 0.07, 0.35, 0.64, '#e8c15a'],
  [0.03, 0.56, 0.40, 0.07, 0.61, 0.64, '#e8c15a']
];
MODEL_BOXES.chest = [
  [0.08, 0.00, 0.14, 0.92, 0.50, 0.86, '#a9743f'],
  [0.08, 0.10, 0.14, 0.92, 0.16, 0.86, '#7d5229'],
  [0.08, 0.50, 0.12, 0.92, 0.72, 0.88, '#c08a53'],
  [0.08, 0.46, 0.14, 0.92, 0.50, 0.86, '#6f4a2c'],
  [0.42, 0.34, 0.86, 0.58, 0.56, 0.91, '#e8c15a'],
  [0.10, 0.00, 0.10, 0.16, 0.52, 0.14, '#7d5229'],
  [0.84, 0.00, 0.10, 0.90, 0.52, 0.14, '#7d5229']
];
MODEL_BOXES.furnace = [
  [0.06, 0.00, 0.10, 0.94, 0.84, 0.86, '#8d9096'],
  [0.06, 0.84, 0.10, 0.94, 0.93, 0.86, '#a6aab0'],
  [0.22, 0.18, 0.86, 0.78, 0.60, 0.90, '#2b2622'],
  [0.44, 0.18, 0.90, 0.56, 0.215, 0.92, '#5a5450']
];
MODEL_BOXES.crafting_table = [
  [0.06, 0.00, 0.10, 0.94, 0.84, 0.88, '#b07a48'],
  [0.04, 0.84, 0.06, 0.96, 0.94, 0.94, '#d9a86c'],
  [0.10, 0.14, 0.10, 0.18, 0.84, 0.88, '#8f6338'],
  [0.82, 0.14, 0.10, 0.90, 0.84, 0.88, '#8f6338'],
  [0.16, 0.94, 0.20, 0.42, 0.975, 0.32, '#8e969e'],
  [0.16, 0.94, 0.18, 0.24, 0.985, 0.24, '#6c747c'],
  [0.50, 0.94, 0.54, 0.54, 0.99, 0.86, '#8a5f36'],
  [0.44, 0.97, 0.50, 0.62, 0.998, 0.72, '#9aa2aa']
];
MODEL_BOXES.wheat = [
  [0.18, 0.00, 0.20, 0.24, 0.66, 0.26, '#c9b24a'],
  [0.46, 0.00, 0.30, 0.52, 0.80, 0.36, '#d9c45a'],
  [0.70, 0.00, 0.22, 0.76, 0.64, 0.28, '#c2a83f'],
  [0.32, 0.00, 0.62, 0.38, 0.72, 0.68, '#cfb84c'],
  [0.64, 0.00, 0.60, 0.70, 0.58, 0.66, '#bca23e'],
  [0.12, 0.66, 0.14, 0.30, 0.92, 0.30, '#f4d967'],
  [0.24, 0.74, 0.20, 0.42, 0.96, 0.36, '#f4d967'],
  [0.42, 0.80, 0.26, 0.58, 0.98, 0.40, '#f7e07a'],
  [0.66, 0.64, 0.20, 0.80, 0.90, 0.30, '#f4d967'],
  [0.30, 0.52, 0.60, 0.44, 0.76, 0.70, '#f0d05e'],
  [0.60, 0.74, 0.58, 0.74, 0.94, 0.68, '#f7e07a']
];
MODEL_BOXES.carrot = [
  [0.38, 0.00, 0.38, 0.62, 0.18, 0.62, '#e06f1c'],
  [0.28, 0.18, 0.28, 0.72, 0.52, 0.72, '#f2862c'],
  [0.46, 0.52, 0.46, 0.54, 0.66, 0.54, '#3f8f3a'],
  [0.26, 0.62, 0.38, 0.44, 0.84, 0.56, '#66bd57'],
  [0.56, 0.64, 0.42, 0.74, 0.88, 0.60, '#59b24c'],
  [0.40, 0.66, 0.22, 0.58, 0.88, 0.38, '#75c964'],
  [0.40, 0.66, 0.60, 0.60, 0.84, 0.78, '#4ea542']
];
MODEL_BOXES.pumpkin = [
  [0.16, 0.00, 0.16, 0.84, 0.58, 0.84, '#e8792a'],
  [0.08, 0.08, 0.24, 0.16, 0.52, 0.76, '#d96a20'],
  [0.84, 0.08, 0.24, 0.92, 0.52, 0.76, '#d96a20'],
  [0.24, 0.08, 0.08, 0.76, 0.52, 0.16, '#d96a20'],
  [0.24, 0.08, 0.84, 0.76, 0.52, 0.92, '#d96a20'],
  [0.26, 0.58, 0.26, 0.74, 0.62, 0.74, '#f59a4a'],
  [0.40, 0.58, 0.40, 0.58, 0.72, 0.58, '#4a8a3a'],
  [0.44, 0.72, 0.42, 0.62, 0.82, 0.52, '#5fa84a']
];
MODEL_BOXES.melon = [
  [0.14, 0.02, 0.14, 0.86, 0.70, 0.86, '#5cbc54'],
  [0.22, 0.02, 0.12, 0.32, 0.70, 0.88, '#2e7d34'],
  [0.45, 0.02, 0.12, 0.55, 0.70, 0.88, '#2e7d34'],
  [0.68, 0.02, 0.12, 0.78, 0.70, 0.88, '#2e7d34'],
  [0.46, 0.70, 0.46, 0.54, 0.78, 0.54, '#4a8a3a']
];
MODEL_BOXES.bamboo = [
  [0.38, 0.00, 0.38, 0.62, 0.30, 0.62, '#5fa84a'],
  [0.38, 0.32, 0.38, 0.62, 0.62, 0.62, '#6dbb57'],
  [0.38, 0.64, 0.38, 0.62, 0.94, 0.62, '#5fa84a'],
  [0.34, 0.28, 0.34, 0.66, 0.34, 0.66, '#3f7d36'],
  [0.34, 0.60, 0.34, 0.66, 0.66, 0.66, '#3f7d36'],
  [0.62, 0.40, 0.44, 0.84, 0.47, 0.52, '#8ad272'],
  [0.62, 0.70, 0.44, 0.86, 0.77, 0.52, '#7bc763'],
  [0.16, 0.52, 0.44, 0.38, 0.59, 0.52, '#8ad272']
];
MODEL_BOXES.cactus = [
  [0.32, 0.00, 0.32, 0.68, 0.90, 0.68, '#3f9a4a'],
  [0.36, 0.04, 0.30, 0.42, 0.88, 0.34, '#56b060'],
  [0.10, 0.40, 0.38, 0.32, 0.56, 0.62, '#3f9a4a'],
  [0.10, 0.56, 0.40, 0.24, 0.74, 0.60, '#48a552'],
  [0.68, 0.30, 0.38, 0.90, 0.46, 0.62, '#3f9a4a'],
  [0.76, 0.46, 0.40, 0.90, 0.64, 0.60, '#48a552'],
  [0.44, 0.90, 0.44, 0.56, 0.98, 0.56, '#ff8fb0']
];
MODEL_BOXES.torch = [
  [0.44, 0.00, 0.44, 0.56, 0.46, 0.56, '#8a5f36'],
  [0.42, 0.46, 0.42, 0.58, 0.60, 0.58, '#5c3d20']
];
/* self-lit boxes (MeshBasic) layered on top of the color model */
const MODEL_EMISSIVE = {};
MODEL_EMISSIVE.torch = [
  [0.38, 0.60, 0.38, 0.62, 0.76, 0.62, '#ff9a2e'],
  [0.42, 0.74, 0.42, 0.58, 0.88, 0.58, '#ffd35e'],
  [0.46, 0.84, 0.46, 0.54, 0.96, 0.54, '#fff2b0']
];
MODEL_EMISSIVE.furnace = [
  [0.28, 0.24, 0.89, 0.72, 0.36, 0.92, '#ff8a3a'],
  [0.38, 0.30, 0.89, 0.62, 0.48, 0.93, '#ffd35e'],
  [0.44, 0.24, 0.89, 0.56, 0.40, 0.94, '#fff0a0']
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
   Block registry — 96 buildable items in 5 categories (v3 expansion)
   ids 1–38 are unchanged (vhb_world_v2 save compatible); new blocks are ids 39+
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
  // 🛋️ 가구 (12)
  { key:'bed_pink', label:'핑크 침대', cat:'furn', kind:'model' },
  { key:'bed_mint', label:'민트 침대', cat:'furn', kind:'model' },
  { key:'bed_blue', label:'블루 침대', cat:'furn', kind:'model' },
  { key:'sofa', label:'소파', cat:'furn', kind:'model' },
  { key:'chair', label:'원목 의자', cat:'furn', kind:'model' },
  { key:'table', label:'테이블', cat:'furn', kind:'model' },
  { key:'desk', label:'책상', cat:'furn', kind:'model' },
  { key:'bookshelf', label:'책장', cat:'furn', kind:'model' },
  { key:'sink', label:'주방 싱크대', cat:'furn', kind:'model' },
  { key:'bathtub', label:'욕조', cat:'furn', kind:'model' },
  { key:'tv', label:'TV', cat:'furn', kind:'model' },
  { key:'carpet', label:'카펫', cat:'furn', kind:'model' },
  // 🌳 정원·빛 (9)
  { key:'lantern', label:'랜턴', cat:'light', kind:'lantern', all:'lantern' },
  { key:'flower_red', label:'빨강 꽃', cat:'farm', kind:'model' },
  { key:'flower_yellow', label:'노랑 꽃', cat:'farm', kind:'model' },
  { key:'tulip', label:'튤립', cat:'farm', kind:'model' },
  { key:'plant_pot', label:'화분', cat:'farm', kind:'model' },
  { key:'bush', label:'덤불', cat:'farm', kind:'model' },
  { key:'leaves', label:'나무 잎', cat:'farm', kind:'cube', all:'leaves' },
  { key:'mushroom', label:'버섯', cat:'farm', kind:'model' },
  { key:'path_cobble', label:'조약돌 길', cat:'farm', kind:'slab' },
  // hidden helpers used by the island terrain
  { key:'oak_log', label:'참나무 원목', cat:'hidden', kind:'cube', top:'oak_log_top', side:'oak_log_side', bottom:'oak_log_top' },
  { key:'leaves2', label:'연두 잎', cat:'hidden', kind:'cube', all:'leaves2' },
  { key:'cobble', label:'조약돌', cat:'hidden', kind:'cube', all:'cobble' },

  /* ===== v3 expansion — ids 39+ (기존 1~38번은 순서·모양 그대로) ===== */
  // 🧱 건축 확장 (13)
  { key:'quartz', label:'석영 블록', cat:'build', kind:'cube', all:'quartz' },
  { key:'sandstone', label:'사암', cat:'build', kind:'cube', all:'sandstone' },
  { key:'concrete_red', label:'붉은 콘크리트', cat:'build', kind:'cube', all:'concrete_red' },
  { key:'concrete_yellow', label:'노란 콘크리트', cat:'build', kind:'cube', all:'concrete_yellow' },
  { key:'concrete_gray', label:'회색 콘크리트', cat:'build', kind:'cube', all:'concrete_gray' },
  { key:'obsidian', label:'흑요석', cat:'build', kind:'cube', all:'obsidian' },
  { key:'dark_plank', label:'짙은 참나무 판자', cat:'build', kind:'cube', all:'dark_plank' },
  { key:'marble', label:'대리석 타일', cat:'build', kind:'cube', all:'marble' },
  { key:'check_floor', label:'체크 바닥', cat:'build', kind:'cube', all:'check_floor' },
  { key:'roof_red', label:'빨강 기와', cat:'build', kind:'cube', all:'roof_red' },
  { key:'roof_blue', label:'파랑 기와', cat:'build', kind:'cube', all:'roof_blue' },
  { key:'roof_green', label:'초록 기와', cat:'build', kind:'cube', all:'roof_green' },
  { key:'roof_gray', label:'회색 기와', cat:'build', kind:'cube', all:'roof_gray' },
  // 🎨 색블록·유리 확장 (17)
  { key:'wool_pink', label:'핑크 양털', cat:'color', kind:'cube', all:'wool_pink' },
  { key:'wool_mint', label:'민트 양털', cat:'color', kind:'cube', all:'wool_mint' },
  { key:'wool_sky', label:'하늘 양털', cat:'color', kind:'cube', all:'wool_sky' },
  { key:'wool_yellow', label:'노랑 양털', cat:'color', kind:'cube', all:'wool_yellow' },
  { key:'wool_lavender', label:'라벤더 양털', cat:'color', kind:'cube', all:'wool_lavender' },
  { key:'wool_white', label:'흰 양털', cat:'color', kind:'cube', all:'wool_white' },
  { key:'wool_black', label:'검정 양털', cat:'color', kind:'cube', all:'wool_black' },
  { key:'pastel_pink', label:'파스텔 핑크 블록', cat:'color', kind:'cube', all:'pastel_pink' },
  { key:'pastel_mint', label:'파스텔 민트 블록', cat:'color', kind:'cube', all:'pastel_mint' },
  { key:'pastel_sky', label:'파스텔 하늘 블록', cat:'color', kind:'cube', all:'pastel_sky' },
  { key:'pastel_yellow', label:'파스텔 노랑 블록', cat:'color', kind:'cube', all:'pastel_yellow' },
  { key:'pastel_lavender', label:'파스텔 라벤더 블록', cat:'color', kind:'cube', all:'pastel_lavender' },
  { key:'glass_clear', label:'깨끗한 유리', cat:'color', kind:'glass', all:'glass_clear' },
  { key:'glass_blue', label:'파랑 유리', cat:'color', kind:'glass', all:'glass_blue' },
  { key:'glass_pink', label:'분홍 유리', cat:'color', kind:'glass', all:'glass_pink' },
  { key:'glass_yellow', label:'노랑 유리', cat:'color', kind:'glass', all:'glass_yellow' },
  { key:'glass_green', label:'초록 유리', cat:'color', kind:'glass', all:'glass_green' },
  // 🛋️ 가구 확장 (10)
  { key:'piano', label:'피아노', cat:'furn', kind:'model' },
  { key:'stove', label:'가스레인지', cat:'furn', kind:'model' },
  { key:'fridge', label:'냉장고', cat:'furn', kind:'model' },
  { key:'island', label:'아일랜드 식탁', cat:'furn', kind:'model' },
  { key:'washbasin', label:'세면대', cat:'furn', kind:'model' },
  { key:'toilet', label:'변기', cat:'furn', kind:'model' },
  { key:'bunk_bed', label:'이층침대', cat:'furn', kind:'model' },
  { key:'chest', label:'상자', cat:'furn', kind:'model' },
  { key:'furnace', label:'화로', cat:'furn', kind:'model' },
  { key:'crafting_table', label:'제작대', cat:'furn', kind:'model' },
  // 🌾 농장·정원 확장 (12)
  { key:'farmland', label:'경작지', cat:'farm', kind:'cube', top:'farmland_top', side:'farmland_side', bottom:'dirt' },
  { key:'wheat', label:'밀', cat:'farm', kind:'model' },
  { key:'carrot', label:'당근', cat:'farm', kind:'model' },
  { key:'pumpkin', label:'호박', cat:'farm', kind:'model' },
  { key:'melon', label:'수박', cat:'farm', kind:'model' },
  { key:'bamboo', label:'대나무', cat:'farm', kind:'model' },
  { key:'cactus', label:'선인장', cat:'farm', kind:'model' },
  { key:'gravel', label:'자갈', cat:'farm', kind:'cube', all:'gravel' },
  { key:'sand', label:'모래', cat:'farm', kind:'cube', all:'sand' },
  { key:'snow', label:'눈 블록', cat:'farm', kind:'cube', all:'snow' },
  { key:'ice', label:'얼음', cat:'farm', kind:'glass', all:'ice' },
  { key:'lava', label:'용암', cat:'farm', kind:'lantern', all:'lava' },
  // ✨ 빛·장식 확장 (9)
  { key:'glowstone', label:'발광석', cat:'light', kind:'lantern', all:'glowstone' },
  { key:'torch', label:'횃불', cat:'light', kind:'model' },
  { key:'neon_pink', label:'분홍 네온', cat:'light', kind:'lantern', all:'neon_pink' },
  { key:'neon_sky', label:'하늘 네온', cat:'light', kind:'lantern', all:'neon_sky' },
  { key:'neon_yellow', label:'노랑 네온', cat:'light', kind:'lantern', all:'neon_yellow' },
  { key:'gold', label:'황금 블록', cat:'light', kind:'cube', all:'gold' },
  { key:'diamond', label:'다이아몬드 블록', cat:'light', kind:'cube', all:'diamond' },
  { key:'heart', label:'하트 블록', cat:'light', kind:'cube', all:'heart' },
  { key:'star', label:'별 블록', cat:'light', kind:'cube', all:'star' },
  // 🧱 반 블록 (높이 0.5칸) 8종 — id 100번대부터 이어 붙임
  { key:'half_oak', label:'참나무 반블록', cat:'build', kind:'half', all:'oak_plank' },
  { key:'half_birch', label:'자작나무 반블록', cat:'build', kind:'half', all:'birch_plank' },
  { key:'half_quartz', label:'석영 반블록', cat:'build', kind:'half', all:'quartz' },
  { key:'half_stone', label:'돌 반블록', cat:'build', kind:'half', all:'stone' },
  { key:'half_brick', label:'벽돌 반블록', cat:'build', kind:'half', all:'brick' },
  { key:'half_plaster', label:'회벽 반블록', cat:'build', kind:'half', all:'plaster' },
  { key:'half_mint', label:'민트 반블록', cat:'build', kind:'half', all:'roof_mint' },
  { key:'half_marble', label:'대리석 반블록', cat:'build', kind:'half', all:'marble' },
  // 🪜 계단 · 빗면 지붕 6종 (id 108번대~)
  { key:'stair_oak', label:'참나무 계단', cat:'build', kind:'stair', all:'oak_plank' },
  { key:'stair_quartz', label:'석영 계단', cat:'build', kind:'stair', all:'quartz' },
  { key:'stair_stone', label:'돌 계단', cat:'build', kind:'stair', all:'stone' },
  { key:'roof_slope_terracotta', label:'테라코타 빗면 지붕', cat:'build', kind:'roofslope', all:'roof_terracotta' },
  { key:'roof_slope_mint', label:'민트 빗면 지붕', cat:'build', kind:'roofslope', all:'roof_mint' },
  { key:'roof_slope_slate', label:'슬레이트 빗면 지붕', cat:'build', kind:'roofslope', all:'roof_slate' }
];
const BLOCKS = {};
const BLOCKS_UI = [];
const BLOCK_ID = {};
const ID2KEY = [null];
BLOCK_DEFS.forEach((def, i) => {
  def.id = i + 1;
  BLOCKS[def.key] = def;
  BLOCK_ID[def.key] = i + 1;
  ID2KEY[i + 1] = def.key;
  if(def.cat !== 'hidden') BLOCKS_UI.push(def);
});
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
function isGlassKind(name){
  const d = BLOCKS[name];
  return !!d && d.kind === 'glass';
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
  const S = (x, y, z, n) => {
    const k = K(x, y, z);
    if(n) baseWorld.set(k, n); else baseWorld.delete(k);
  };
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
/* atlas-textured triangle / quad (for the sloped roof wedge) */
function addAtlasTri(g, pts, n, tileName){
  const t = tileUV(tileName);
  const uvs = [[t.u0, t.vb], [t.u1, t.vb], [t.u1, t.vt]];
  const base = g.pos.length / 3;
  for(let k = 0; k < 3; k++){
    g.pos.push(pts[k][0], pts[k][1], pts[k][2]);
    g.nor.push(n[0], n[1], n[2]);
    g.uv.push(uvs[k][0], uvs[k][1]);
    g.col.push(1, 1, 1);
  }
  g.idx.push(base, base + 1, base + 2);
}
function addAtlasQuad(g, pts, n, tileName){
  const t = tileUV(tileName);
  const uvs = [[t.u0, t.vb], [t.u1, t.vb], [t.u1, t.vt], [t.u0, t.vt]];
  const base = g.pos.length / 3;
  for(let k = 0; k < 4; k++){
    g.pos.push(pts[k][0], pts[k][1], pts[k][2]);
    g.nor.push(n[0], n[1], n[2]);
    g.uv.push(uvs[k][0], uvs[k][1]);
    g.col.push(1, 1, 1);
  }
  g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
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

function emitBlock(G, x, y, z, name){
  const def = BLOCKS[name];
  if(!def) return;
  const kind = def.kind;
  if(kind === 'cube' || kind === 'lantern'){
    const target = kind === 'lantern' ? G.lantern : G.solid;
    for(let di = 0; di < 6; di++){
      const D = DIRS[di];
      const nb = blockAt(x + D.n[0], y + D.n[1], z + D.n[2]);
      if(nb && isOpaque(nb)) continue;
      const ao = D.v.map(c => aoFor(x, y, z, D, c));
      addFace(target, x, y, z, di, faceTile(def, di), ao, 1);
    }
  } else if(kind === 'glass'){
    for(let di = 0; di < 6; di++){
      const D = DIRS[di];
      const nb = blockAt(x + D.n[0], y + D.n[1], z + D.n[2]);
      if(nb && (isOpaque(nb) || isGlassKind(nb))) continue;
      addFace(G.glass, x, y, z, di, def.all || 'glass', null, 1);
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
  } else if(kind === 'stair'){
    for(let i = 0; i < 4; i++){
      addAtlasBox(G.solid, x, y, z + 0.75 - i * 0.25, x + 1, y + (i + 1) * 0.25, z + 1 - i * 0.25, def.all);
    }
  } else if(kind === 'roofslope'){
    const t = def.all, x0 = x, x1 = x + 1, z0 = z, z1 = z + 1, yb = y, yt = y + 1;
    addAtlasQuad(G.solid, [[x0, yb, z1], [x1, yb, z1], [x1, yt, z0], [x0, yt, z0]], [0, 0.7071, 0.7071], t);
    addAtlasTri(G.solid, [[x0, yb, z0], [x0, yb, z1], [x0, yt, z0]], [-1, 0, 0], t);
    addAtlasTri(G.solid, [[x1, yb, z0], [x1, yt, z0], [x1, yb, z1]], [1, 0, 0], t);
    addAtlasQuad(G.solid, [[x1, yb, z0], [x0, yb, z0], [x0, yt, z0], [x1, yt, z0]], [0, 0, -1], t);
    addAtlasQuad(G.solid, [[x0, yb, z0], [x1, yb, z0], [x1, yb, z1], [x0, yb, z1]], [0, -1, 0], t);
  } else if(kind === 'slab'){
    addAtlasBox(G.solid, x, y, z, x + 1, y + 0.16, z + 1, 'cobble');
  } else if(kind === 'model'){
    const boxes = MODEL_BOXES[name];
    if(boxes){
      for(const b of boxes){
        addColorBox(G.color, x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], b[6]);
      }
    }
    const eb = MODEL_EMISSIVE[name];
    if(eb){
      for(const b of eb){
        addColorBox(G.glowc, x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], b[6]);
      }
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
const matGlowColor = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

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
      glass: mk(matGlass, false, false, 2),
      water: mk(matWater, false, false, 1),
      lantern: mk(matLantern, false, false, 0),
      glowc: mk(matGlowColor, false, false, 0)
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
  const G = { solid: mkGeo(), color: mkGeo(), glass: mkGeo(), water: mkGeo(), lantern: mkGeo(), glowc: mkGeo() };
  for(const [key, name] of chunkCells[ci]){
    const x = ((key >> 11) & 63) + GX0, y = (key & 31) + KY0, z = ((key >> 5) & 63) + GZ0;
    if(cutaway && y > cutY) continue;
    emitBlock(G, x, y, z, name);
  }
  emitDecor(G, def);
  const glCtx = renderer ? renderer.getContext() : null;
  const lost = !glCtx || (glCtx.isContextLost && glCtx.isContextLost());
  for(const k of ['solid', 'color', 'glass', 'water', 'lantern', 'glowc']){
    const withUV = k !== 'color' && k !== 'glowc';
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
function rebuildAround(x, z){
  const cx = clamp((x - GX0) >> 4, 0, CHUNK_N - 1);
  const cz = clamp((z - GZ0) >> 4, 0, CHUNK_N - 1);
  const lx = x - (GX0 + cx * CHUNK_SIZE), lz = z - (GZ0 + cz * CHUNK_SIZE);
  const dxs = [0], dzs = [0];
  if(lx === 0 && cx > 0) dxs.push(-1);
  if(lx === CHUNK_SIZE - 1 && cx < CHUNK_N - 1) dxs.push(1);
  if(lz === 0 && cz > 0) dzs.push(-1);
  if(lz === CHUNK_SIZE - 1 && cz < CHUNK_N - 1) dzs.push(1);
  lastRebuildChunks = 0;
  let total = 0;
  for(const dx of dxs){
    for(const dz of dzs){
      lastRebuildChunks++;
      total += rebuildChunk((cx + dx) + (cz + dz) * CHUNK_N);
    }
  }
  lastRebuildMs = total;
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
for(let i = 0; i < 6; i++){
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

/* ---- light-emitting blocks (lantern, glowstone, torch, neon, lava, furnace fire) ---- */
const GLOW_DEFS = {
  lantern:     { color: 0xffc46b, scale: 2.7, oy: 0.0,  lamp: true,  day: 0.10 },
  glowstone:   { color: 0xffdf7a, scale: 2.5, oy: 0.0,  lamp: false, day: 0.24 },
  torch:       { color: 0xffb45c, scale: 1.5, oy: 0.30, lamp: false, day: 0.22 },
  furnace:     { color: 0xff9a4a, scale: 1.35, oy: -0.15, lamp: false, day: 0.20 },
  neon_pink:   { color: 0xff86c8, scale: 2.4, oy: 0.0,  lamp: false, day: 0.30 },
  neon_sky:    { color: 0x86dcff, scale: 2.4, oy: 0.0,  lamp: false, day: 0.30 },
  neon_yellow: { color: 0xffe87a, scale: 2.4, oy: 0.0,  lamp: false, day: 0.30 },
  lava:        { color: 0xff8a3a, scale: 2.2, oy: 0.0,  lamp: false, day: 0.26 }
};
const GLOW_MAX = 400;
const glowSprites = [];
function refreshWorldFx(){
  // glowing cells visible right now (capped so huge worlds stay fast)
  const cells = [];
  const lampCells = [];
  for(const [key, name] of world){
    const gd = GLOW_DEFS[name];
    if(!gd) continue;
    const [x, y, z] = DK(key);
    if(cutaway && y > cutY) continue;
    if(cells.length < GLOW_MAX) cells.push({ x, y, z, name });
    if(gd.lamp && lampCells.length < lampPool.length) lampCells.push({ x, y, z });
  }
  while(glowSprites.length < cells.length){
    const m = new T.SpriteMaterial({ map: glowTex, color: 0xffc46b, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
    const s = new T.Sprite(m);
    scene.add(s);
    glowSprites.push(s);
  }
  glowSprites.forEach((s, i) => {
    if(i < cells.length){
      const c = cells[i], gd = GLOW_DEFS[c.name];
      s.position.set(c.x + 0.5, c.y + 0.5 + gd.oy, c.z + 0.5);
      s.scale.setScalar(gd.scale);
      s.material.color.setHex(gd.color);
      s.userData.on = true;
      s.userData.baseScale = gd.scale;
      s.userData.dayGlow = gd.day;
    } else {
      s.userData.on = false;
      s.visible = false;
    }
  });
  for(let i = 0; i < lampPool.length; i++){
    if(i < lampCells.length){
      const c = lampCells[i];
      lampPool[i].position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      lampPool[i].userData.on = true;
    } else {
      lampPool[i].userData.on = false;
      lampPool[i].position.set(0, -100, 0);
    }
  }
  const chimneyOn = blockAt(5, 12, 0) === 'cobble';
  for(const sp of smokeSprites) sp.visible = chimneyOn;
  applyTimeFx();
}

/* ============================================================
   Time-of-day lighting
============================================================ */
const TIME_MODES = {
  day:    { hemi: [0xd4ecff, 0xd4bd97, 0.86], sun: { color: 0xfff1d8, int: 2.6, pos: [-9, 46, 19] },   fill: { color: 0xe9eeff, int: 0.72, pos: [26, 12, 20] }, exposure: 1.12, glow: 0.10, lamp: 0, smoke: 0.85 },
  sunset: { hemi: [0xffc59a, 0x6a4a6e, 0.62], sun: { color: 0xffa060, int: 2.25, pos: [-44, 17, 14] },  fill: { color: 0x9d8cff, int: 0.5,  pos: [26, 10, 20] }, exposure: 1.06, glow: 0.72, lamp: 14, smoke: 0.6 },
  night:  { hemi: [0x5d6fc4, 0x202a4e, 0.82], sun: { color: 0xa9c0ff, int: 1.35, pos: [14, 36, -18] }, fill: { color: 0x3a4f9a, int: 0.45, pos: [26, 10, 20] }, exposure: 1.08, glow: 0.95, lamp: 34, smoke: 0.35 }
};
const TIME_ORDER = ['day', 'sunset', 'night'];
/* alpha:false 폴백(캔버스가 불투명)일 때만 쓰는 하늘 배경색 */
const TIME_BG = { day: 0x9ad3fb, sunset: 0xe6a17f, night: 0x16205a };
let timeMode = 'day';

function applyTimeFx(){
  const M = TIME_MODES[timeMode];
  const gMul = timeMode === 'night' ? 1.22 : timeMode === 'sunset' ? 1.07 : 1.0;
  for(const s of glowSprites){
    if(!s.userData.on) continue;
    s.material.opacity = Math.max(M.glow, s.userData.dayGlow || 0);
    s.scale.setScalar((s.userData.baseScale || 2.7) * gMul);
    s.visible = s.material.opacity > 0.02;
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
  const M = TIME_MODES[mode];
  hemi.color.set(M.hemi[0]); hemi.groundColor.set(M.hemi[1]); hemi.intensity = M.hemi[2];
  sun.color.set(M.sun.color); sun.intensity = M.sun.int;
  sun.position.set(M.sun.pos[0], M.sun.pos[1], M.sun.pos[2]);
  fill.color.set(M.fill.color); fill.intensity = M.fill.int;
  fill.position.set(M.fill.pos[0], M.fill.pos[1], M.fill.pos[2]);
  if(renderer){ try { renderer.toneMappingExposure = M.exposure; } catch(err){} }
  if(hasGL && gfxDiag.opaque){ try { scene.background = new T.Color(TIME_BG[mode] || TIME_BG.day); } catch(err){} }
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
    return;
  }
  const cx = cell.x + 0.5, cy = cell.y + 0.5, cz = cell.z + 0.5;
  hlGroup.position.set(cx, cy, cz);
  hlGroup.visible = true;
  const isPlace = mode === 'place';
  hlBoxMat.color.set(valid ? (isPlace ? 0x7fd8ff : 0xff7a55) : 0xb8b8b8);
  hlBoxMat.opacity = valid ? 0.34 : 0.14;
  hlGroup.userData.edges2.material.color.set(isPlace ? 0x2aa9ff : 0xff5a3a);
  hlGroup.userData.edges2.material.opacity = valid ? 0.9 : 0.25;
  hlGroup.scale.setScalar(isPlace ? 1 : 1.06);
  hlGlow.position.set(cx, cy, cz + 0.05);
  hlGlow.visible = valid;
  hlGlowMat.color.set(isPlace ? 0x9fe4ff : 0xffa07a);
  arrowSprite.visible = isPlace && valid;
  arrowBaseY = cy + 1.42;
  arrowSprite.position.set(cx, arrowBaseY, cz);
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

/* ---- 아이템 도크 접기/펼치기 + 전체화면 ---- */
const DOCK_OPEN_KEY = 'vhb_dock_open_v1';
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
      if(b) return { x, y, z, nx, ny, nz };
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
function pickVoxel(cx, cy){
  const rect = canvas.getBoundingClientRect();
  const nx = ((cx - rect.left) / rect.width) * 2 - 1;
  const ny = -((cy - rect.top) / rect.height) * 2 + 1;
  _ndc.set(nx, ny);
  _ray.setFromCamera(_ndc, camera);
  return raycastVoxel(_ray.ray.origin, _ray.ray.direction, 480);
}

let tool = 'place'; // 'place' | 'break'
let hlDirty = true;
let lastPointer = null;

/* ---- 🖌️ 연속 드래그 칠하기/파기 ---- */
let paintMode = false;
let paintStroke = null;
let lastPaintSfx = 0;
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
  } else {
    const valid = hit.y >= MIN_EDIT_Y && hit.y <= MAX_EDIT_Y;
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
function onTap(cx, cy){
  const hit = pickVoxel(cx, cy);
  if(!hit) return;
  if(tool === 'place'){
    const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
    if(!canPlace(tx, ty, tz)){ sfx('nope'); highlightInvalid(); return; }
    const id = BLOCK_ID[selectedOf()];
    applyUserSet(tx, ty, tz, id);
    sfx('place');
  } else {
    if(hit.y < MIN_EDIT_Y || hit.y > MAX_EDIT_Y){ sfx('nope'); highlightInvalid(); return; }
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
function applyUserSet(x, y, z, id){
  if(!inGrid(x, z) || y < MIN_EDIT_Y || y > MAX_EDIT_Y) return;
  const key = K(x, y, z);
  const prevName = world.get(key);
  const prevId = prevName ? BLOCK_ID[prevName] : 0;
  if(prevId === id) return;
  setWorldCell(x, y, z, id === 0 ? null : ID2KEY[id]);
  undoStack.push({ x, y, z, prev: prevId, next: id, stroke: paintStroke });
  if(undoStack.length > 240) undoStack.shift();
  const baseId = baseIdAt(x, y, z);
  if(id === baseId) overrides.delete(key); else overrides.set(key, id);
  rebuildAround(x, z);
  const name = id === 0 ? prevName : ID2KEY[id];
  if(GLOW_DEFS[name] || GLOW_DEFS[prevName] || (x === 5 && z === 0 && y >= 11)) refreshWorldFx();
  scheduleSave();
  updateUndoBtn();
}
function undo(){
  const a = undoStack.pop();
  if(!a) return;
  if(a.group){
    for(let i = a.group.length - 1; i >= 0; i--){
      const it = a.group[i];
      const k2 = K(it.x, it.y, it.z);
      setWorldCell(it.x, it.y, it.z, it.prev === 0 ? null : ID2KEY[it.prev]);
      const b2 = baseIdAt(it.x, it.y, it.z);
      if(it.prev === b2) overrides.delete(k2); else overrides.set(k2, it.prev);
      rebuildAround(it.x, it.z);
    }
    refreshWorldFx();
    scheduleSave();
    updateUndoBtn();
    sfx('undo');
    hlDirty = true;
    return;
  }
  const key = K(a.x, a.y, a.z);
  setWorldCell(a.x, a.y, a.z, a.prev === 0 ? null : ID2KEY[a.prev]);
  const baseId = baseIdAt(a.x, a.y, a.z);
  if(a.prev === baseId) overrides.delete(key); else overrides.set(key, a.prev);
  rebuildAround(a.x, a.z);
  refreshWorldFx();
  scheduleSave();
  updateUndoBtn();
  sfx('undo');
  hlDirty = true;
}

const WORLD_KEY = 'vhb_world_v2';
const LEGACY_WORLD_KEY = 'vhb_world_v1';
const PREFS_KEY = 'vhb_prefs_v1';
let saveTimer = null;
function scheduleSave(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 180);
}
function saveNow(){
  clearTimeout(saveTimer); saveTimer = null;
  try {
    const cells = {};
    for(const [k, v] of overrides){ const [x, y, z] = DK(k); cells[keyStr(x, y, z)] = v; }
    localStorage.setItem(WORLD_KEY, JSON.stringify({ v: 2, preset, size: 64, cells }));
  } catch(err){}
}
function loadSaved(){
  try {
    const raw = localStorage.getItem(WORLD_KEY);
    if(raw){
      const d = JSON.parse(raw);
      if(d && d.v === 2) return d;
    }
    // old 24×24 save (vhb_world_v1): same block ids and coordinates, so it lands cleanly in the 64×64 world
    const leg = localStorage.getItem(LEGACY_WORLD_KEY);
    if(leg){
      const d = JSON.parse(leg);
      if(d && d.v === 1 && d.cells){
        return { v: 2, preset: d.preset === 'flat' ? 'flat' : 'starter', cells: d.cells, migrated: true };
      }
    }
    return null;
  } catch(err){ return null; }
}
const CATS = ['build', 'color', 'furn', 'farm', 'light'];
const prefs = {
  time: 'day', sound: true, cutaway: false, cutY: 4,
  category: 'build',
  selected: { build: 'oak_plank', color: 'wool_pink', furn: 'bed_pink', farm: 'wheat', light: 'lantern' }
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
    if(d.selected && typeof d.selected === 'object'){
      for(const c of CATS){
        const k = d.selected[c];
        if(k && BLOCKS[k] && BLOCKS[k].cat === c) prefs.selected[c] = k;
      }
      // old 3-tab prefs: 'garden' items moved to farm (flowers, leaves…) or light (lantern)
      const oldG = d.selected.garden;
      if(oldG && BLOCKS[oldG]){
        const nc = BLOCKS[oldG].cat;
        if(CATS.includes(nc) && nc !== 'garden') prefs.selected[nc] = oldG;
      }
    }
    if(CATS.includes(d.category)) prefs.category = d.category;
    else if(d.category === 'garden'){
      const oldG = d.selected && d.selected.garden;
      prefs.category = (oldG && BLOCKS[oldG] && CATS.includes(BLOCKS[oldG].cat)) ? BLOCKS[oldG].cat : 'farm';
    }
  } catch(err){}
}
function savePrefs(){
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      time: timeMode, sound: prefs.sound, cutaway, cutY,
      category: category, selected: { ...selected }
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

const STEP_ICON_COL = {
  stair_oak: '#D9B07C', stair_quartz: '#EDE7DA', stair_stone: '#B9BCC2',
  roof_slope_terracotta: '#D96A45', roof_slope_mint: '#8FD0B8', roof_slope_slate: '#7C93AD'
};
function stepIconBoxes(col){
  return [
    [0, 0, 0.75, 1, 0.25, 1, col],
    [0, 0.25, 0.5, 1, 0.5, 0.75, col],
    [0, 0.5, 0.25, 1, 0.75, 0.5, col],
    [0, 0.75, 0, 1, 1, 0.25, col]
  ];
}
function slopeIconBoxes(col){
  const out = [];
  for(let i = 0; i < 8; i++){
    const z0 = i / 8, z1 = (i + 1) / 8, h = 1 - z0 * 0.94;
    out.push([0, 0, z0, 1, Math.max(0.12, h), z1, col]);
  }
  return out;
}
function drawBlockIcon(cv, def){
  if(def.kind === 'stair'){ drawIsoBoxes(cv, stepIconBoxes(STEP_ICON_COL[def.key] || '#D9B07C')); return; }
  if(def.kind === 'roofslope'){ drawIsoBoxes(cv, slopeIconBoxes(STEP_ICON_COL[def.key] || '#D96A45')); return; }
  if(def.kind === 'model' && MODEL_BOXES[def.key]){
    const boxes = MODEL_EMISSIVE[def.key] ? MODEL_BOXES[def.key].concat(MODEL_EMISSIVE[def.key]) : MODEL_BOXES[def.key];
    drawIsoBoxes(cv, boxes);
  }
  else if(def.kind === 'fence') drawIsoBoxes(cv, FENCE_ICON_BOXES);
  else if(def.kind === 'slab') drawIsoBoxes(cv, SLAB_ICON_BOXES);
  else drawCubeIcon(cv, def);
}

/* ---- slots ---- */
const slotsEl = document.getElementById('slots');
const selNameEl = document.getElementById('selName');
let category = 'build';
const selected = { build: 'oak_plank', color: 'wool_pink', furn: 'bed_pink', farm: 'wheat', light: 'lantern' };
const selectedOf = () => selected[category];

function updateSelName(){
  const def = BLOCKS[selectedOf()];
  selNameEl.textContent = def ? def.label : '';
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
    const sr = sel.getBoundingClientRect(), wr = slotsEl.getBoundingClientRect();
    const max = slotsEl.scrollWidth - slotsEl.clientWidth;
    const l = slotsEl.scrollLeft + (sr.left - wr.left) - (slotsEl.clientWidth - sr.width) / 2;
    slotsEl.scrollTo({ left: Math.max(0, Math.min(max, l)), behavior: 'smooth' });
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
  document.querySelectorAll('#tabs .tab').forEach(t => {
    const on = t.dataset.cat === category;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    if(on){
      const tabs = t.parentElement;
      if(tabs && tabs.scrollWidth > tabs.clientWidth){
        const tr = t.getBoundingClientRect(), wr = tabs.getBoundingClientRect();
        const target = tabs.scrollLeft + (tr.left - wr.left) - (tabs.clientWidth - tr.width) / 2;
        const max = tabs.scrollWidth - tabs.clientWidth;
        tabs.scrollLeft = Math.max(0, Math.min(max, target));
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
  selNameEl.textContent = def ? def.label : '';
  updateDockPill();
}

/* ---- tool buttons ---- */
const btnBuild = document.getElementById('btnBuild');
const btnBreak = document.getElementById('btnBreak');
const hintEl = document.getElementById('hint');
function setTool(t, silent){
  tool = t === 'break' ? 'break' : 'place';
  btnBuild.classList.toggle('active', tool === 'place');
  btnBuild.classList.toggle('inactive', tool !== 'place');
  btnBreak.classList.toggle('active', tool === 'break');
  btnBreak.classList.toggle('inactive', tool !== 'break');
  btnBuild.setAttribute('aria-pressed', tool === 'place' ? 'true' : 'false');
  btnBreak.setAttribute('aria-pressed', tool === 'break' ? 'true' : 'false');
  hintEl.textContent = tool === 'place'
    ? '👆 한 손가락: 돌리기 · 두 손가락: 확대·이동 · 톡: 놓기!'
    : '👆 한 손가락: 돌리기 · 두 손가락: 확대·이동 · 톡: 부수기!';
  hlDirty = true;
  if(!silent) sfx('ui');
}
btnBuild.addEventListener('click', () => setTool('place'));
btnBreak.addEventListener('click', () => setTool('break'));

/* ---- cutaway ---- */
const btnCut = document.getElementById('btnCut');
const btnCutUp = document.getElementById('btnCutUp');
const btnCutDown = document.getElementById('btnCutDown');
const sliceLabel = document.getElementById('sliceLabel');
function positionSliceBar(){
  sliceBar.style.top = (topbarEl.getBoundingClientRect().bottom + 8) + 'px';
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
  if(prefs.sound) sfx('ui');
  showToast(prefs.sound ? '🔊 소리를 켰어요' : '🔇 소리를 껐어요');
});

/* ---- sheet (new land / starter) ---- */
const sheet = document.getElementById('sheet');
const btnFlat = document.getElementById('btnFlat');
const btnStarter = document.getElementById('btnStarter');
const btnSheetClose = document.getElementById('btnSheetClose');
const sheetBack = document.getElementById('sheetBack');
let armedBtn = null, armTimer = null;

function disarm(){
  if(armTimer){ clearTimeout(armTimer); armTimer = null; }
  if(armedBtn){
    armedBtn.dataset.armed = '0';
    armedBtn.classList.remove('confirm');
    const small = armedBtn.querySelector('small');
    if(small.dataset.orig) small.textContent = small.dataset.orig;
    armedBtn = null;
  }
}
function armOrRun(btn, action){
  if(btn.dataset.armed === '1'){
    disarm();
    action();
    return;
  }
  disarm();
  const small = btn.querySelector('small');
  small.dataset.orig = small.textContent;
  small.textContent = '한 번 더 누르면 바뀌어요!';
  btn.dataset.armed = '1';
  btn.classList.add('confirm');
  armedBtn = btn;
  armTimer = setTimeout(disarm, 3500);
  sfx('ui');
}
function openSheet(){
  disarm();
  sheet.hidden = false;
  sfx('ui');
}
function closeSheet(){
  disarm();
  sheet.hidden = true;
}
document.getElementById('btnMenu').addEventListener('click', openSheet);
btnSheetClose.addEventListener('click', closeSheet);
sheetBack.addEventListener('click', closeSheet);
btnFlat.addEventListener('click', () => armOrRun(btnFlat, () => { closeSheet(); resetPreset('flat'); }));
btnStarter.addEventListener('click', () => armOrRun(btnStarter, () => { closeSheet(); resetPreset('starter'); }));

function resetPreset(p){
  preset = p === 'flat' ? 'flat' : 'starter';
  buildBase(preset);
  world = new Map(baseWorld);
  overrides.clear();
  indexChunks();
  undoStack.length = 0;
  updateUndoBtn();
  rebuildAll();
  refreshWorldFx();
  resetCamera(preset);
  saveNow();
  hlDirty = true;
  sfx('undo');
  showToast(preset === 'flat' ? '🌱 64×64 새 땅이 준비됐어요! 마음껏 지어 보세요' : '🏡 아늑한 기본 집으로 돌아왔어요');
}

/* ---- toast & hint ---- */
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg){
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1900);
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
  // lantern / neon / lava glow flicker
  if(glowSprites.length){
    for(let i = 0; i < glowSprites.length; i++){
      const s = glowSprites[i];
      if(!s.userData.on) continue;
      const base = Math.max(TIME_MODES[timeMode].glow, s.userData.dayGlow || 0);
      s.material.opacity = base * (0.90 + Math.sin(t * 5 + i * 2.3) * 0.08);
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
  if(k === 'escape'){ if(!sheet.hidden) closeSheet(); return; }
  if(!sheet.hidden) return;
  if(k === 'b') setTool('place');
  else if(k === 'x') setTool('break');
  else if(k === 'z') undo();
  else if(k === 'h') setCutaway(!cutaway);
  else if(k === 't') cycleTime();
  else if(k === 'p') setPaintMode(!paintMode);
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

  const saved = loadSaved();
  // fresh start (no saved world yet): open the wide 64×64 flat meadow; the furnished cabin lives in the 🏠+ menu
  preset = saved ? (saved.preset === 'flat' ? 'flat' : 'starter') : 'flat';
  buildBase(preset);
  world = new Map(baseWorld);
  indexChunks();
  if(saved && saved.cells){
    for(const k in saved.cells){
      const id = saved.cells[k] | 0;
      const a = k.indexOf(','), b = k.indexOf(',', a + 1);
      const x = +k.slice(0, a), y = +k.slice(a + 1, b), z = +k.slice(b + 1);
      if(!inGrid(x, z) || y < KY0 || y > KY1) continue;
      if(id !== 0 && !ID2KEY[id]) continue;
      overrides.set(K(x, y, z), id);
      setWorldCell(x, y, z, id === 0 ? null : ID2KEY[id]);
    }
  }
  const hadSave = !!saved;
  if(saved && saved.migrated) saveNow();   // lift an old vhb_world_v1 save into vhb_world_v2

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
  }

  syncTabs();
  renderSlots();
  updateSelNameSoft();
  syncCutUI();
  syncSoundUI();
  setTool('place', true);
  setTime(prefs.time, true);
  updateUndoBtn();

  rebuildAll();
  refreshWorldFx();
  resetCamera(preset);
  resize();
  applyDockState(false);
  updateDockPill();

  setTimeout(() => hideHint(), 11000);
  if(!hadSave && preset === 'flat') showToast('🌱 64×64 넓은 잔디밭이에요! 마음껏 지어 보세요');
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
        frames, hl: hlCell
      };
    },
    listBlocks: () => BLOCKS_UI.map(d => ({ id: d.id, key: d.key, label: d.label, cat: d.cat, kind: d.kind })),
    ids: () => Object.assign({}, BLOCK_ID),
    glowCells: () => { const out = []; for(const [k, n] of world){ if(GLOW_DEFS[n]) out.push([...DK(k), n]); } return out; },
    getBlock: (x, y, z) => getB(x, y, z) || null,
    chunkAt: (x, z) => chunkIndexAt(x, z),
    hiddenAt: (x, y, z) => !!(cutaway && y > cutY),
    place: (x, y, z, key) => applyUserSet(x, y, z, BLOCK_ID[key]),
    remove: (x, y, z) => applyUserSet(x, y, z, 0),
    undo, setTool, selectBlock,
    setPaintMode: (v) => setPaintMode(v, true),
    get paintMode(){ return paintMode; },
    setCategory: (c) => { category = c; syncTabs(); renderSlots(); updateSelNameSoft(); },
    setCutaway, setCutY, setTime, cycleTime,
    resetPreset, saveNow,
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
