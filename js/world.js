// World layout: ground, roads, gas station, store, pharmacy, houses, wheat field, railway, grain yard
import * as THREE from 'three';
import { M, T, wetU } from './tex.js';
import { Batch, col } from './batch.js';
import * as PR from './props.js';
import { P, pick, rr, fr, world, nightLight } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NEAR = { s: true, w: true }; // walls facing the camera (camera sits south-west)
const CUT = 1.0, WT = 0.26;

// ------------------------------------------------------------------ buildings
// roof + camera-facing walls are removed with a ragged "torn paper" dissolve (noise threshold + burnt edge)
function mkFade(meshes, x0, z0, x1, z1) {
  const U = { dis: { value: 0 }, box: { value: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) } };
  for (const m of meshes) { const mat = m.material;
    mat.onBeforeCompile = (sh) => { sh.uniforms.uDis = U.dis; sh.uniforms.uBox = U.box; sh.uniforms.uNoise = wetU.uNoise;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vDW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW; uniform float uDis; uniform vec4 uBox; uniform sampler2D uNoise;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        { vec2 q = vDW.xz*0.05 + vDW.y*vec2(0.04,0.03); float n = texture2D(uNoise, q).r*0.72 + texture2D(uNoise, q*4.1).g*0.28;
          float g = clamp(((vDW.x-uBox.x)*uBox.z + (vDW.z-uBox.y)*uBox.w)*0.5, 0.0, 1.0);
          float v = n*0.5 + (1.0-g)*0.5, th = uDis*1.16 - 0.08;
          if (v < th) discard; float e = smoothstep(th+0.022, th, v) * step(0.001, uDis);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.03,0.022,0.016), vec3(0.5,0.42,0.3), smoothstep(0.7,1.0,e)), e); }`); };
    mat.customProgramCacheKey = () => 'dis' + (mat.transparent ? 1 : 0); mat.needsUpdate = true; }
  return U;
}
function building(scene, B, s) {
  const { x0, z0, x1, z1 } = s, h = s.h ?? 3.2, fadeB = Object.assign(new Batch(), { yOff: B.yOff }), wallMat = s.wallMat ?? M.plaster, wallC = s.wallC ?? 0xd0d2cc, inC = s.inC ?? 0xd9cfb4;
  const b = { name: s.name, x0, z0, x1, z1, h, fade: [], t: 0, doors: [], label: s.label, cond: s.cond };
  const seg = (side, u0, u1, y0, y1) => {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    const put = (BB, ya, yb) => {
      const len = u1 - u0, um = (u0 + u1) / 2, hh = yb - ya;
      if (side === 'n') { BB.box(wallMat, um, ya, z0 + WT * 0.25, len, hh, WT / 2, { c: wallC }); BB.box(M.plaster, um, ya, z0 + WT * 0.75, len, hh, WT / 2, { c: inC }); }
      if (side === 's') { BB.box(wallMat, um, ya, z1 - WT * 0.25, len, hh, WT / 2, { c: wallC }); BB.box(M.plaster, um, ya, z1 - WT * 0.75, len, hh, WT / 2, { c: inC }); }
      if (side === 'w') { BB.box(wallMat, x0 + WT * 0.25, ya, um, WT / 2, hh, len, { c: wallC }); BB.box(M.plaster, x0 + WT * 0.75, ya, um, WT / 2, hh, len, { c: inC }); }
      if (side === 'e') { BB.box(wallMat, x1 - WT * 0.25, ya, um, WT / 2, hh, len, { c: wallC }); BB.box(M.plaster, x1 - WT * 0.75, ya, um, WT / 2, hh, len, { c: inC }); }
    };
    if (NEAR[side]) { if (y0 < CUT) { put(B, y0, Math.min(y1, CUT)); const yc = Math.min(y1, CUT), len = u1 - u0, um = (u0 + u1) / 2; if (side === 's') B.box(M.plain, um, yc, z1 - WT / 2, len, 0.03, WT + 0.02, { c: 0x2e2620 }); else B.box(M.plain, x0 + WT / 2, yc, um, WT + 0.02, 0.03, len, { c: 0x2e2620 }); } if (y1 > CUT) put(fadeB, Math.max(y0, CUT), y1); }
    else put(B, y0, y1);
  };
  const glass = (side, u0, u1, y0, y1, lit) => {
    const BB = NEAR[side] ? fadeB : B, len = u1 - u0, um = (u0 + u1) / 2, hh = y1 - y0, fx = side === 'w' ? x0 + WT / 2 : x1 - WT / 2, fz = side === 'n' ? z0 + WT / 2 : z1 - WT / 2;
    const ns = side === 'n' || side === 's';
    if (ns) BB.box(M.glass, um, y0, fz, len, hh, 0.03); else BB.box(M.glass, fx, y0, um, 0.03, hh, len);
    // frame + mullions
    const fc = s.frameC ?? 0x4a4d50, nm = Math.max(1, Math.round(len / 1.3));
    for (let i = 0; i <= nm; i++) { const u = u0 + len * i / nm; if (ns) BB.box(M.metal, u, y0, fz, 0.06, hh, 0.1, { c: fc }); else BB.box(M.metal, fx, y0, u, 0.1, hh, 0.06, { c: fc }); }
    if (ns) { BB.box(M.metal, um, y1 - 0.05, fz, len, 0.06, 0.1, { c: fc }); BB.box(M.metal, um, y0, fz, len, 0.06, 0.14, { c: fc }); }
    else { BB.box(M.metal, fx, y1 - 0.05, um, 0.1, 0.06, len, { c: fc }); BB.box(M.metal, fx, y0, um, 0.14, 0.06, len, { c: fc }); }
  };
  for (const side of ['n', 's', 'e', 'w']) {
    const ns = side === 'n' || side === 's', a = ns ? x0 : z0 + WT, e = ns ? x1 : z1 - WT;
    const ops = (s.open?.[side] ?? []).slice().sort((p, q) => p.p - q.p);
    let u = a;
    for (const o of ops) {
      const u0 = o.p - o.w / 2, u1 = o.p + o.w / 2, door = o.type === 'door', sill = door ? 0 : (o.sill ?? 0.9), head = o.head ?? (door ? 2.15 : 2.3);
      seg(side, u, u0, 0, h); seg(side, u0, u1, head, h); if (!door) { seg(side, u0, u1, 0, sill); glass(side, u0, u1, sill, head); }
      // colliders
      const cz = side === 'n' ? z0 : z1 - WT, cx = side === 'w' ? x0 : x1 - WT;
      if (ns) col.box(u, cz, door ? u0 : u1, cz + WT); else col.box(cx, u, cx + WT, door ? u0 : u1);
      if (door) {
        const dx = ns ? o.p : (side === 'w' ? x0 : x1), dz = ns ? (side === 'n' ? z0 : z1) : o.p; b.doors.push({ x: dx, z: dz });
        // open door leaf
        const BB = NEAR[side] ? fadeB : B, sw = o.swing ?? 1.9;
        (world.doors ??= []).push({ hx: ns ? u0 : (side === 'w' ? x0 + WT / 2 : x1 - WT / 2), hz: ns ? (side === 'n' ? z0 + WT / 2 : z1 - WT / 2) : u0, w: o.w, ns, y: B.yOff, c: s.doorC ?? 0x8a2a22, layer: col.build });
        if (0) { const hz = side === 'n' ? z0 : z1, dirz = side === 'n' ? -1 : 1; BB.box(M.metal, u0 + Math.cos(sw) * o.w * 0.45, 0.02, hz + dirz * Math.sin(sw) * o.w * 0.45, o.w * 0.9, 2.05, 0.05, { ry: -dirz * sw, c: s.doorC ?? 0x5a5d60 }); }
        else if (0) { const hx = side === 'w' ? x0 : x1, dirx = side === 'w' ? -1 : 1; BB.box(M.metal, hx + dirx * Math.sin(sw) * o.w * 0.45, 0.02, u0 + Math.cos(sw) * o.w * 0.45, 0.05, 2.05, o.w * 0.9, { ry: dirx * sw, c: s.doorC ?? 0x5a5d60 }); }
      }
      u = u1;
    }
    seg(side, u, e, 0, h);
    const cz = side === 'n' ? z0 : z1 - WT, cx = side === 'w' ? x0 : x1 - WT;
    if (ns) col.box(u, cz, e, cz + WT); else col.box(cx, u, cx + WT, e);
  }
  // floor
  { const fm = s.floorMat ?? M.tiles, fc = { c: s.floorC ?? 0xffffff }, k = s.hole, fl = (ax, az, bx, bz) => { if (bx - ax > 0.02 && bz - az > 0.02) B.box(fm, (ax + bx) / 2, -0.14, (az + bz) / 2, bx - ax, 0.2, bz - az, fc); };
    if (!k) fl(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05); else { fl(x0 + 0.05, z0 + 0.05, x1 - 0.05, k[1]); fl(x0 + 0.05, k[3], x1 - 0.05, z1 - 0.05); fl(x0 + 0.05, k[1], k[0], k[3]); fl(k[2], k[1], x1 - 0.05, k[3]); } }
  // roof
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  if (s.noRoof) { /* storey below another one */ } else if (s.roof === 'gable') {
    const rise = 2.0, n = 6, rc = s.roofC ?? 0x6a4a3c;
    fadeB.box(M.plaster, cx, h, cz, w + 0.3, 0.12, d + 0.3, { c: 0xbdb6a6 });
    for (let i = 0; i < n; i++) { const dd = (d + 0.9) * (1 - i / n); fadeB.box(M.roof, cx, h + 0.12 + i * rise / n, cz, w + 0.9, rise / n + 0.02, dd, { c: rc }); }
    fadeB.box(M.brick, x0 + w * 0.25, h + 0.6, cz + d * 0.15, 0.6, 2.4, 0.6);
  } else {
    fadeB.box(M.roof, cx, h, cz, w + 0.3, 0.22, d + 0.3, { c: s.roofC ?? 0xb9c0d0 });
    const pc = s.parC ?? 0xc8cac4, tc = s.trimC ?? 0x9a2018;
    for (const [px, pz, pw, pd] of [[cx, z0 - 0.07, w + 0.4, 0.2], [cx, z1 + 0.07, w + 0.4, 0.2], [x0 - 0.07, cz, 0.2, d + 0.4], [x1 + 0.07, cz, 0.2, d + 0.4]]) {
      fadeB.box(M.plaster, px, h - 0.25, pz, pw, 0.75, pd, { c: pc });
      fadeB.box(M.plain, px, h + 0.5, pz, pw + 0.06, 0.14, pd + 0.06, { c: tc });
    }
  }
  s.furnish?.(B, fadeB, b);
  b.fade = fadeB.build(scene, { clone: true, name: 'fade_' + s.name }); b.U = mkFade(b.fade, x0, z0, x1, z1);
  for (const m of b.fade) m.userData.wasCast = m.castShadow;
  world.buildings.push(b);
  return b;
}
export const heroU = { value: new THREE.Vector4(0, 0, 0, 1) };
// long trails pressed into the wheat behind anything that walks through it
export const trail = (() => { const c = document.createElement('canvas'); c.width = 2048; c.height = 272; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 272); const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  let dirty = false, fr = 0; return { tex, stamp(x, z, r = 0.5) { if (x < -128 || x > 128 || z < -76 || z > -42) return; g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc((x + 128) * 8, (z + 76) * 8, r * 8, 0, 6.3); g.fill(); dirty = true; }, flush() { if (dirty && fr++ % 3 === 0) { tex.needsUpdate = true; dirty = false; } } }; })();
function ptLight(scene, x, y, z, color, intensity, dist) {
  const l = new THREE.PointLight(color, intensity, dist, 1.8); l.position.set(x, y, z); scene.add(l); return nightLight(l, intensity);
}

// ------------------------------------------------------------------ world
export function buildWorld(scene) {
  const G = new Batch();   // ground (no shadow casting)
  const B = new Batch();   // town
  const N = new Batch();   // north (field/rail/yard)
  const free = []; // exclusion rects for vegetation scatter [x0,z0,x1,z1]
  const ex = (x0, z0, x1, z1) => free.push([x0, z0, x1, z1]);
  const isFree = (x, z) => { for (const r of free) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return false; return true; };
  const ground = (mat, x0, z0, x1, z1, top, c = 0xffffff, excl = true) => { G.box(mat, (x0 + x1) / 2, top - 0.4, (z0 + z1) / 2, x1 - x0, 0.4, z1 - z0, { c, skipBottom: true }); if (excl) ex(x0, z0, x1, z1); };

  // ---------- ground layers
  ground(M.grass, -260, -260, 260, 30, 0, 0xffffff, false); ground(M.grass, -260, 38.2, 260, 260, 0, 0xffffff, false); ground(M.grass, -260, 30, 10.25, 38.2, 0, 0xffffff, false); ground(M.grass, 13.85, 30, 260, 38.2, 0, 0xffffff, false); ex(8.6, 28.4, 15.6, 43);
  ground(M.soil, 5.5, -76, 170, -42, 0.015, 0xffffff); ground(M.soil, -170, -76, -5.5, -42, 0.015);
  ground(M.asphalt, -260, -5, 260, 5, 0.05); world.roads.push([-260, -5, 260, 5]);
  ground(M.asphalt, -4, -78, 4, 140, 0.045); world.roads.push([-4, -140, 4, 140]);
  ground(M.concrete, 6, -31, 58, -5, 0.03);
  ground(M.asphalt, -36, -31, -6, -5, 0.03, 0xd8d8d8);
  ground(M.concrete, 4, 5, 70, 7.6, 0.14); ground(M.concrete, -70, 5, -4, 7.6, 0.14);
  ground(M.dirt, -170, -78, 170, -76, 0.02, 0xe0d8c8);
  ground(M.ballast, -170, -87.6, 170, -78, 0.12);
  ground(M.dirt, -90, -140, 90, -87.6, 0.03, 0xf0e8d8);
  ground(M.dirt, 60.2, -76, 93.6, -61.4, 0.03, 0xe8e0d0);
  ground(M.dirt, -4, -140, 4, -87.6, 0.035, 0xc8c0b0, false);
  ground(M.dirt, 21.5, 7.6, 25.5, 24, 0.03); ground(M.dirt, -13.5, 7.6, -9.5, 24, 0.03);
  // kerbs
  for (const [x0, x1] of [[4, 70], [-70, -4]]) G.box(M.concrete, (x0 + x1) / 2, 0, 5.1, x1 - x0, 0.17, 0.25, { c: 0xb8b8b0 });
  G.box(M.concrete, 32, 0, -5.1, 52, 0.14, 0.3, { c: 0xb0b0a8 }); G.box(M.concrete, -21, 0, -5.1, 30, 0.14, 0.3, { c: 0xb0b0a8 });

  // ---------- road markings
  const yel = () => pick([0xc9a227, 0xb89220, 0xa8861e]), wht = () => pick([0xd0d0c8, 0xbcbcb4, 0xa8a8a0]);
  for (let x = -258; x < 258; x += 6) {
    if (Math.abs(x + 3) < 7) continue;
    for (const o of [-0.14, 0.14]) if (P() > 0.06) G.box(M.paint, x + 3, 0.05, o, 6, 0.012, 0.12, { c: yel() });
    for (const o of [-4.5, 4.5]) if (P() > 0.1) G.box(M.paint, x + 3, 0.05, o, 6, 0.012, 0.14, { c: wht() });
  }
  for (let z = -72; z < 138; z += 7) { if (Math.abs(z) < 9) continue; if (P() > 0.12) G.box(M.paint, 0, 0.045, z, 0.13, 0.012, 3, { c: wht() }); }
  for (const [sx, sz, sw, sd] of [[-2, 6.2, 3.6, 0.4], [2, -6.2, 3.6, 0.4], [-6.2, -2.5, 0.4, 4.4], [6.2, 2.5, 0.4, 4.4]]) G.box(M.paint, sx, 0.05, sz, sw, 0.012, sd, { c: wht() });
  for (let i = 0; i < 6; i++) { G.box(M.paint, -3.3 + i * 1.3, 0.05, 8.2, 0.6, 0.012, 2.2, { c: wht() }); }
  // parking bays
  for (let i = 0; i < 5; i++) G.box(M.paint, 8.5 + i * 2.8, 0.035, -13.8, 0.12, 0.012, 4.6, { c: wht() });
  for (let i = 0; i < 7; i++) G.box(M.paint, -33 + i * 2.8, 0.035, -14, 0.12, 0.012, 5, { c: wht() });

  // ---------- GAS STATION STORE
  const store = building(scene, B, {
    name: 'store', label: '마트', x0: 10, z0: -27, x1: 24, z1: -17, wallC: 0xd3d6d2, inC: 0xd8c9a4, trimC: 0x9a2018, h: 3.3,
    open: { s: [{ p: 21.4, w: 1.6, type: 'door' }, { p: 15.2, w: 6.2, sill: 0.7, head: 2.5 }], e: [{ p: -21.5, w: 3.4, sill: 0.9, head: 2.4 }], n: [{ p: 16.9, w: 1.1, type: 'door', swing: 0.3 }] },
    furnish(B, F, b) {
      // ---- rooms: shop floor (south), toilet / storage / workshop (north strip)
      const iw = (ax, az, bx, bz, hh) => { B.box(M.plaster, (ax + bx) / 2, 0, (az + bz) / 2, Math.max(0.16, bx - ax), hh, Math.max(0.16, bz - az), { c: 0xd8c9a4 }); B.box(M.plain, (ax + bx) / 2, hh, (az + bz) / 2, Math.max(0.18, bx - ax + 0.02), 0.035, Math.max(0.18, bz - az + 0.02), { c: 0x3a2e26 }); col.box(Math.min(ax, bx) - 0.08, Math.min(az, bz) - 0.08, Math.max(ax, bx) + 0.08, Math.max(az, bz) + 0.08); };
      for (const [a0, a1] of [[10.26, 10.8], [11.9, 14.9], [16.1, 20.2], [21.4, 23.74]]) iw(a0, -22.4, a1, -22.4, 1.25);
      iw(12.8, -26.74, 12.8, -22.4, 2.3); iw(18, -26.74, 18, -22.4, 2.3);
      // shop floor
      PR.gondola(B, 14.2, -20.6, 5.0); PR.gondola(B, 14.2, -18.6, 5.0, 0.04); PR.wallShelf(B, 10.5, -19.8, 4.2, Math.PI / 2, PR.GOODS, 1.7);
      PR.cooler(B, 17.5, -21.9, 0); PR.cooler(B, 18.8, -21.9, 0); PR.counter(B, 22.9, -20.2, 3.2, Math.PI / 2, 0x5a4030); PR.wallShelf(B, 23.5, -20.2, 2.6, -Math.PI / 2, [0xe8e2d0, 0xb3221a, 0x2a5a9a, 0xd9a520], 1.6);
      PR.boxPile(B, 19.4, -18.2, 3, 0.4); B.box(M.plain, 21.2, 0.06, -18.4, 1.6, 0.015, 1.0, { c: 0x4a2a22 });
      // toilet
      B.box(M.gloss, 11.4, 0, -26.2, 0.42, 0.42, 0.6, { c: 0xe8e8e4 }); B.box(M.gloss, 11.4, 0.42, -26.45, 0.44, 0.5, 0.2, { c: 0xe8e8e4 }); B.box(M.gloss, 10.55, 0.75, -24.2, 0.42, 0.14, 0.55, { c: 0xe8e8e4 }); B.box(M.cool, 10.3, 1.2, -24.2, 0.03, 0.6, 0.45); B.box(M.plain, 12.3, 0, -25.6, 0.3, 0.5, 0.3, { c: 0x5a6a5a }); col.rect(11.4, -26.2, 0.5, 0.8);
      // storage
      PR.wallShelf(B, 14.5, -26.5, 3.0, 0, [0xa8895a, 0x957848, 0xb89a6a, 0x8a6f44, 0x6a7a52], 2.1); PR.wallShelf(B, 13.3, -24.2, 2.4, Math.PI / 2, [0xa8895a, 0x957848, 0xd8d2c0], 1.9); PR.boxPile(B, 16.6, -24.6, 5, 0.55); PR.pallet(B, 17, -23.3, 0.1, 3); PR.crate(B, 15.2, -23.2, 0.7); PR.barrel(B, 17.3, -26.2, 0x2a4a7a);
      // workshop
      PR.table(B, 21.2, -26.3, 2.6, 0.7, 0, 0x6a5a48, 0); B.box(M.plain, 21.2, 1.5, -26.7, 2.4, 0.9, 0.04, { c: 0x8a7a5a }); for (let i = 0; i < 9; i++) B.box(M.metal, 20.2 + i * 0.24, 1.6 + (i % 3) * 0.2, -26.66, 0.05, 0.3, 0.03, { c: pick([0xb3221a, 0x9a9a9a, 0x2a2a2a]) });
      B.cyl(M.plain, 18.9, 0.3, -25.9, 0.3, 0.9, { rz: Math.PI / 2, c: 0xb3221a, seg: 12 }); B.box(M.metal, 18.9, 0.62, -25.9, 0.4, 0.3, 0.3, { c: 0x2a2a2a }); col.circle(18.9, -25.9, 0.5);
      B.box(M.gloss, 23.3, 0, -23.2, 0.6, 0.85, 0.9, { c: 0xa5231a }); B.box(M.gloss, 23.3, 0.85, -23.2, 0.55, 0.3, 0.8, { c: 0x8a1a14 }); col.rect(23.3, -23.2, 0.6, 0.9);
      PR.tires(B, 23.3, -25.8, 4); PR.tires(B, 22.5, -26.0, 2); PR.tires(B, 18.6, -23.2, 3); PR.wallShelf(B, 23.5, -24.6, 1.6, -Math.PI / 2, [0x3a3a3a, 0x6a6a6a, 0xb3221a, 0x2a4a7a], 1.9);
      B.box(M.rubber, 20.8, 0.062, -24.4, 2.6, 0.012, 1.5); B.box(M.metal, 20.8, 0.07, -24.4, 0.5, 0.14, 0.9, { c: 0xc8a820, ry: 0.4 });
      // spilled goods, posters, lamps
      for (let i = 0; i < 46; i++) B.box(M.plain, rr(11, 23), 0.06, rr(-21.9, -17.8), rr(0.1, 0.25), rr(0.04, 0.12), rr(0.1, 0.2), { ry: P() * 6, c: pick(PR.GOODS), rx: P() < 0.3 ? 1.57 : 0 });
      for (let i = 0; i < 24; i++) B.box(M.plain, rr(13.2, 23.4), 0.06, rr(-26.4, -22.9), rr(0.1, 0.3), rr(0.03, 0.14), rr(0.1, 0.25), { ry: P() * 6, c: pick([0xa8895a, 0x3a3a3a, 0x8a6f44, 0x6a6a6a]) });
      for (const [px, pc] of [[14.2, 0xb8a070], [16.4, 0x6a8a9a], [19.6, 0xa85a48], [22.6, 0xc8c2a8]]) B.box(M.plain, px, 1.5, -26.72, 0.8, 1.0, 0.02, { c: pc });
      for (const lx of [11.4, 15.4, 21]) B.box(M.warm, lx, 2.75, -26.68, 1.0, 0.09, 0.14);
      B.box(M.warm, 23.68, 2.75, -20, 0.14, 0.09, 1.2);
      ptLight(scene, 14.8, 2.5, -19.8, 0xffc890, 30, 12); ptLight(scene, 20.4, 2.5, -24.2, 0xffc890, 17, 12); ptLight(scene, 14, 2.4, -25, 0xffb870, 14, 8);
      B.box(M.sOpen, 23.72, 1.7, -18.3, 0.03, 0.4, 0.8, { fit: true });
      // roof clutter (fades with roof)
      // vines on the facade, pipes, awning over the door, hanging lamps on wires inside
      for (let i = 0; i < 70; i++) { const w = P() < 0.5, u = w ? rr(-26.6, -17.4) : rr(10.1, 13.6), y = rr(0.3, 3.3) * (w ? 1 : (1 - (u - 10.1) / 4.5)); F.box(M.leaves, w ? 9.92 : u, Math.max(CUT + 0.02, y), w ? u : -16.92, w ? 0.12 : rr(0.3, 0.6), rr(0.25, 0.6), w ? rr(0.3, 0.6) : 0.12, { c: pick([0x4a6a2a, 0x3d5a24, 0x567a30, 0x62803a]) }); }
      F.box(M.plain, 21.4, 2.35, -16.5, 2.4, 0.08, 1.0, { c: 0x2a2e36, rx: 0.2 }); F.box(M.metal, 24.1, 1.0, -22, 0.1, 2.4, 0.1, { c: 0x6a6a6a });
      for (const [lx, lz] of [[14.5, -19.8], [20.6, -19.4], [15.4, -24.6], [20.8, -24.6]]) { B.beam(M.rubber, V(10.2, 3.25, lz - 1.5), V(lx, 2.55, lz), 0.02); B.beam(M.rubber, V(lx, 2.55, lz), V(23.8, 3.25, lz + 1.2), 0.02); B.cyl(M.metal, lx, 2.36, lz, 0.2, 0.18, { rTop: 0.06, c: 0x2a3a34, seg: 10 }); B.box(M.warm, lx, 2.32, lz, 0.14, 0.05, 0.14); }
      PR.acUnit(F, 13, 3.52, -24.5, 0.1); PR.acUnit(F, 17.5, 3.52, -25, 0); PR.acUnit(F, 21.5, 3.52, -21, 1.57);
      F.box(M.metal, 16, 3.52, -19.5, 5, 0.12, 0.12, { c: 0x7a6a5a }); F.box(M.metal, 19, 3.52, -23.5, 0.12, 0.12, 4.5, { c: 0x6a6a6a });
      F.cyl(M.metal, 11.5, 3.5, -19, 0.2, 0.7, { c: 0x777777 }); F.box(M.plain, 20.5, 3.52, -25.6, 0.9, 0.5, 0.7, { c: 0x8a8a80 });
      for (let i = 0; i < 16; i++) F.box(M.plain, rr(10.5, 23.5), 3.52, rr(-26.5, -17.5), rr(0.15, 0.5), 0.04, rr(0.1, 0.4), { ry: P() * 6, c: pick([0x2a2a2a, 0x5a5448, 0x7a7466]) });
      // fascia sign above door (on near wall -> fades)
      F.box(M.sMart, 17, 2.65, -16.86, 6.4, 0.75, 0.08, { fit: true });
      F.box(M.tube, 17, 2.52, -16.8, 6.4, 0.06, 0.06);
      // awning light strip
    },
  });
  ptLight(scene, 20.8, 2.3, -15.2, 0xffc080, 26, 12); // warm spill in front of the door
  world.interact.push({ x: 14.2, z: -19.6, r: 1.7, label: '선반 수색' }, { x: 22.1, z: -20.2, r: 1.4, label: '카운터 수색' }, { x: 18.1, z: -21.0, r: 1.3, label: '냉장고 열기' }, { x: 15.6, z: -25.2, r: 1.6, label: '창고 수색' }, { x: 21.2, z: -25.4, r: 1.5, label: '작업대 수색', pBat: 0.5 });
  // store exterior clutter
  PR.vending(B, 11.2, -16.5, 0, M.sVend); PR.vending(B, 12.35, -16.5, 0, M.sVend2);
  B.box(M.gloss, 24.55, 0, -19.2, 0.9, 1.1, 1.8, { c: 0xdfe6ea }); B.box(M.sIce, 25.02, 0.35, -19.2, 0.02, 0.6, 1.3, { fit: true }); col.rect(24.55, -19.2, 0.9, 1.8);
  PR.dumpster(B, 13, -28.6, 0.05); PR.tires(B, 25.2, -25.5, 4); PR.tires(B, 26, -25.1, 2); PR.pallet(B, 26.5, -27, 0.3, 3); PR.crate(B, 25.3, -27.4); PR.barrel(B, 9.2, -26); PR.barrel(B, 9.1, -25.2, 0x2a4a7a);
  PR.trashBags(B, 18, -28.2, 4); PR.bench(B, 18.5, -16.4, Math.PI); PR.boxPile(B, 9.2, -19, 3, 0.45);
  B.box(M.plain, 22.9, 0, -16.5, 0.5, 0.9, 0.45, { c: 0x2a4a7a }); col.rect(22.9, -16.5, 0.5, 0.45); // newspaper box
  ex(8, -30, 27, -15);

  // ---------- CANOPY + pumps
  {
    const cx = 41, cz = -18, w = 15, d = 10.5, h = 4.7;
    B.box(M.roof, cx, h, cz, w, 0.5, d, { c: 0x9aa6c0 });
    for (const [px, pz, pw, pd] of [[cx, cz - d / 2, w + 0.2, 0.16], [cx, cz + d / 2, w + 0.2, 0.16], [cx - w / 2, cz, 0.16, d + 0.2], [cx + w / 2, cz, 0.16, d + 0.2]]) {
      B.box(M.plain, px, h - 0.12, pz, pw, 0.42, pd, { c: 0xd8d6cc }); B.box(M.plain, px, h + 0.3, pz, pw + 0.04, 0.34, pd + 0.04, { c: 0x9a2018 });
      { const ns = pw > 1, o = (pz < cz || px < cx) ? -1 : 1; B.box(M.sFascia, px + (ns ? 0 : o * 0.11), h - 0.1, pz + (ns ? o * 0.11 : 0), ns ? pw : 0.03, 0.72, ns ? 0.03 : pd, { fit: true }); }
      B.box(M.tube, px, h - 0.24, pz, pw > 1 ? pw - 0.5 : 0.2, 0.06, pd > 1 ? pd - 0.5 : 0.2);
    }
    B.box(M.plaster, cx, h - 0.06, cz, w - 0.3, 0.06, d - 0.3, { c: 0xc8c8c0 });
    for (const lx of [-3.6, 3.6]) for (const lz of [-2.4, 2.4]) B.box(M.tubeGreen, cx + lx, h - 0.12, cz + lz, 2.6, 0.07, 0.5);
    for (const ix of [-3.6, 3.6]) {
      B.box(M.concrete, cx + ix, 0, cz, 1.5, 0.2, 7.6, { c: 0xc0c0b8 }); col.rect(cx + ix, cz, 1.3, 7.4);
      for (const pz of [-3.3, 3.3]) { B.box(M.plain, cx + ix, 0.2, cz + pz, 0.42, h - 0.2, 0.42, { c: 0xd8d6cc }); B.box(M.plain, cx + ix, 0.2, cz + pz, 0.48, 1.1, 0.48, { c: 0x9a2018 }); }
      PR.pump(B, cx + ix, cz - 1.4, Math.PI / 2); PR.pump(B, cx + ix, cz + 1.4, Math.PI / 2);
      PR.barrel(B, cx + ix, cz + 2.5, 0x3a3a3a);
    }
    for (let i = 0; i < 22; i++) B.box(M.plain, cx + rr(-7, 7), h + 0.5, cz + rr(-5, 5), rr(0.2, 0.9), 0.05, rr(0.15, 0.6), { ry: P() * 6, c: pick([0x2a2a2a, 0x4a463c, 0x6a6458, 0x38402a]) });
    B.sph(M.gloss, cx + 2, h + 0.62, cz - 1, 0.5, 0.2, 0.4, { c: 0x1a1a1a });
    for (let i = 1; i < 5; i++) B.box(M.plain, cx - w / 2 + i * w / 5, h + 0.5, cz, 0.07, 0.03, d - 0.4, { c: 0x2a2e36 });
    B.box(M.plain, cx, h + 0.5, cz, w - 0.4, 0.03, 0.07, { c: 0x2a2e36 });
    for (let i = 0; i < 7; i++) B.box(M.rust, cx + rr(-6, 6), h + 0.5, cz + rr(-4, 4), rr(0.8, 2.2), 0.025, rr(0.6, 1.6), { ry: P() * 3, c: pick([0x8a7a6a, 0x6a6058, 0xa89a88]) });
    PR.acUnit(B, cx - 4.5, h + 0.5, cz + 2.5, 0.2);
    for (const lx of [-3.6, 3.6]) { const l = new THREE.SpotLight(0x3dff8a, 210, 22, 1.15, 0.9, 1.5); l.position.set(cx + lx, h - 0.2, cz); l.target.position.set(cx + lx * 1.15, 0, cz + 0.5); scene.add(l, l.target); nightLight(l, 210); }
    ex(cx - 9, cz - 7, cx + 9, cz + 7);
    // price sign
    B.box(M.metal, 34.5, 0, -6.2, 0.3, 7.2, 0.3, { c: 0x8a8a84 }); B.box(M.plain, 34.5, 4.2, -6.2, 2.6, 3.2, 0.4, { c: 0xd8d6cc });
    for (const s of [-1, 1]) { B.box(M.sGas, 34.5, 6.0, -6.2 + s * 0.21, 2.3, 1.15, 0.02, { fit: true }); B.box(M.sPrice, 34.5, 4.9, -6.2 + s * 0.21, 2.3, 0.9, 0.02, { fit: true }); B.box(M.winGlow, 34.5, 4.35, -6.2 + s * 0.21, 2.3, 0.4, 0.02); }
    B.box(M.red, 34.5, 7.2, -6.2, 2.7, 0.1, 0.45); col.circle(34.5, -6.2, 0.3);
    ptLight(scene, 34.5, 5.6, -4.6, 0xff5038, 46, 15);
  }
  // vehicles around the station
  PR.car(B, 37.4, -21.2, 1.62, 'pickup', { c: 0xc9c6ba, wreck: true });
  PR.car(B, 15.5, -11.6, 1.45, 'sedan', { c: 0x8a8f92, wreck: true, hood: true });
  PR.car(B, 29.6, -8.6, 0.5, 'sedan', { c: 0x6a4a3a, wreck: true, tilt: 0.05, rack: true });
  PR.truck(B, 51, -15.5, 1.1, 'tanker', { c: 0xb8b4a8, lights: true });
  ptLight(scene, 53.6, 1.2, -9.6, 0xff2010, 14, 8);
  PR.barrier(B, 27, -6.6, 0.25); PR.barrier(B, 24.6, -7.3, -0.2); PR.barrier(B, 38.5, -5.9, 0.1); PR.cone(B, 29, -5.8); PR.cone(B, 22.5, -6.2); PR.cone(B, 35, -7.5);
  PR.barrier(B, 46, -25.5, 0.1, false); PR.barrier(B, 48.8, -25.8, -0.05, false); PR.tires(B, 45, -11, 2); PR.crate(B, 33, -26.5); PR.pallet(B, 34.5, -27, 0.2, 2); PR.barrel(B, 32.6, -24.9, 0x9a2a1a, true);
  PR.trashBags(B, 31, -13, 3); PR.boxPile(B, 47.5, -22.5, 4, 0.5);

  // ---------- PHARMACY
  building(scene, B, {
    name: 'pharmacy', label: '약국', x0: -31, z0: -27, x1: -18, z1: -18, wallMat: M.brick, wallC: 0xffffff, inC: 0xd4dcd6, trimC: 0x1d6a3c, parC: 0xb9b6a8, floorC: 0xe8f0f0, roofC: 0x9a9c9a,
    open: { s: [{ p: -24.2, w: 1.5, type: 'door' }, { p: -28.2, w: 3.4, sill: 0.7, head: 2.4 }, { p: -20.6, w: 2.6, sill: 0.7, head: 2.4 }], e: [{ p: -22.5, w: 2.2 }] },
    furnish(B, F) {
      PR.wallShelf(B, -27.2, -26.5, 6.4, 0, PR.MEDS, 2.1); PR.wallShelf(B, -30.5, -23, 4.6, Math.PI / 2, PR.MEDS, 2.1);
      PR.counter(B, -21.2, -24.6, 4.6, 0, 0xcfd6d2); PR.wallShelf(B, -21, -26.5, 4.6, 0, PR.MEDS, 2.1);
      PR.gondola(B, -27, -22.6, 4.2, 0, PR.MEDS); PR.gondola(B, -27, -20.5, 3.2, 0.1, PR.MEDS);
      for (let i = 0; i < 3; i++) PR.chair(B, -19, -21.8 + i * 0.6, -Math.PI / 2, 0x3a5a6a);
      { const iw = (ax, az, bx, bz, hh) => { B.box(M.plaster, (ax + bx) / 2, 0, (az + bz) / 2, Math.max(0.16, bx - ax), hh, Math.max(0.16, bz - az), { c: 0xd4dcd6 }); B.box(M.plain, (ax + bx) / 2, hh, (az + bz) / 2, Math.max(0.18, bx - ax + 0.02), 0.035, Math.max(0.18, bz - az + 0.02), { c: 0x2a322e }); col.box(Math.min(ax, bx) - 0.08, Math.min(az, bz) - 0.08, Math.max(ax, bx) + 0.08, Math.max(az, bz) + 0.08); };
        iw(-24, -26.74, -24, -24.9, 2.3); iw(-24, -23.5, -24, -23.3, 2.3); iw(-23.9, -23.4, -18.26, -23.4, 1.2); B.box(M.gloss, -23.4, 0, -26.2, 0.7, 1.0, 0.7, { c: 0x3a4248 }); B.box(M.plain, -22, 1.5, -26.72, 0.9, 1.1, 0.02, { c: 0x9ac0e0 }); B.box(M.greenCross, -26, 2.3, -26.7, 0.5, 0.16, 0.03); B.box(M.greenCross, -26, 2.13, -26.7, 0.16, 0.5, 0.03); }
      for (let i = 0; i < 40; i++) B.box(M.plain, rr(-30, -19), 0.06, rr(-25.8, -18.8), rr(0.08, 0.2), rr(0.03, 0.1), rr(0.08, 0.16), { ry: P() * 6, c: pick(PR.MEDS) });
      for (const lx of [-28, -24, -20.5]) B.box(M.tube, lx, 2.75, -26.68, 1.4, 0.08, 0.12);
      ptLight(scene, -25, 2.5, -22.5, 0xd8f0ff, 30, 13);
      F.box(M.sPharm, -24.5, 2.6, -17.86, 7, 0.8, 0.08, { fit: true });
      F.box(M.greenCross, -19.2, 3.9, -17.9, 0.4, 1.3, 0.12); F.box(M.greenCross, -19.2, 4.35, -17.9, 1.3, 0.4, 0.12);
      PR.acUnit(F, -27, 3.42, -24, 0); PR.acUnit(F, -21, 3.42, -22, 1.57);
      for (let i = 0; i < 12; i++) F.box(M.plain, rr(-30.5, -18.5), 3.42, rr(-26.5, -18.5), rr(0.15, 0.5), 0.04, rr(0.1, 0.4), { ry: P() * 6, c: pick([0x2a2a2a, 0x5a5448, 0x7a7466]) });
    },
  });
  ptLight(scene, -19.4, 3.6, -16.6, 0x30ff80, 30, 14);
  world.interact.push({ x: -27, z: -23.6, r: 1.8, label: '의약품 수색' }, { x: -21.2, z: -23.6, r: 1.6, label: '카운터 수색' });
  world.target = { name: '약국', x: -24.2, z: -17 };
  PR.car(B, -29, -11.5, 1.7, 'sedan', { c: 0x2a3f5a, wreck: true }); PR.car(B, -12, -13.2, 1.3, 'pickup', { c: 0x6a2a22 });
  PR.dumpster(B, -33, -24, 1.57); PR.bench(B, -27.5, -17.3, Math.PI); PR.trashBags(B, -17, -17.2, 3); PR.barrel(B, -17.2, -26);
  PR.chainFence(B, -36, -31, -36, -6); PR.chainFence(B, -36, -31, -6, -31);
  ex(-33, -29, -16, -16);

  // ---------- CROSSROADS
  PR.sign(B, 5.2, 6.4, Math.PI, M.sStop); PR.sign(B, -5.2, -6.4, 0, M.sStop);
  PR.car(B, -1.2, 1.6, 0.7, 'sedan', { c: 0xb8b4a8, wreck: true, hood: true }); PR.car(B, 9.5, 2.6, 0.15, 'sedan', { c: 0x3a4a3a, wreck: true });
  PR.car(B, -22, -2.4, 3.2, 'pickup', { c: 0x4a4a4c, wreck: true }); PR.car(B, 62, 2.2, 3.0, 'sedan', { wreck: true }); PR.car(B, -58, -2.3, 0.1, 'sedan', { wreck: true });
  PR.barrier(B, -6.5, 3, 1.4, false); PR.barrier(B, -6.9, 0.2, 1.7, false); PR.cone(B, 3, -3); PR.cone(B, 5.2, 0.5); PR.tires(B, -3.2, 4.6, 2);
  for (const [lx, lz, ry] of [[5.6, -6.6, 0.8], [-5.6, 6.8, -2.3]]) {
    B.cyl(M.metal, lx, 0, lz, 0.1, 6.6, { c: 0x5a5d5a, seg: 8 }); const F = fr(lx, lz, ry);
    const [ax, az] = F(1.0, 0); B.box(M.metal, ax, 6.5, az, 2.2, 0.1, 0.1, { ry, c: 0x5a5d5a }); const [hx, hz] = F(2.0, 0); B.box(M.warm, hx, 6.38, hz, 0.7, 0.1, 0.3, { ry });
    ptLight(scene, hx, 6.0, hz, 0xffa850, 70, 26); col.circle(lx, lz, 0.14);
  }
  // power poles along the highway (south side) and along the railway
  let prev = null;
  for (let x = -150; x <= 150; x += 30) { if (Math.abs(x) < 6) { prev = null; continue; } const tops = PR.pole(B, x + (Math.abs(x) < 20 ? 8 * Math.sign(x) : 0), 8.6, Math.PI / 2, P() < 0.3); if (prev) for (let i = 0; i < 3; i++) PR.wire(B, prev[i], tops[i]); prev = tops; }
  prev = null;
  for (let x = -164; x <= 166; x += 33) { const tops = PR.pole(N, x, -77.1, Math.PI / 2, false); if (prev) for (let i = 0; i < 3; i++) PR.wire(N, prev[i], tops[i], 1.0); prev = tops; }

  // ---------- HOUSES (south)
  building(scene, B, {
    name: 'houseA', label: '주택', x0: 9, z0: 12.5, x1: 20, z1: 21.5, wallMat: M.wood, wallC: 0xb9c2c4, inC: 0xd8d0bc, floorMat: M.wood, floorC: 0xb89a70, roof: 'gable', roofC: 0x7a5a4a, h: 2.9,
    open: { n: [{ p: 14.5, w: 1.1, type: 'door' }, { p: 11.4, w: 1.6 }, { p: 17.6, w: 1.8 }], s: [{ p: 12, w: 1.8 }, { p: 17, w: 1.8 }], e: [{ p: 17, w: 1.6 }], w: [{ p: 16, w: 1.4 }] },
    furnish(B) {
      B.box(M.plaster, 15.2, 0, 19.2, 0.14, 2.9, 4.4, { c: 0xd8d0bc }); col.box(15.13, 17, 15.27, 21.4); B.box(M.plaster, 12.2, 0, 16.9, 4.3, 2.9, 0.14, { c: 0xd8d0bc }); col.box(10.1, 16.83, 14.3, 16.97);
      PR.bed(B, 11.6, 19.6, Math.PI / 2, 0x5a6a8a); PR.cabinet(B, 14.4, 20.9, 1.4, 1.9, 0.6, 0); PR.cabinet(B, 9.6, 17.6, 0.5, 0.6, 0.5, 0);
      PR.sofa(B, 17.6, 20.6, Math.PI); PR.table(B, 17.6, 18.6, 1.1, 0.6, 0, 0x5a4028, 0); PR.cabinet(B, 19.5, 16, 0.5, 0.7, 1.4, 0, 0x4a3828); B.box(M.gloss, 19.45, 0.7, 16, 0.08, 0.6, 1.0, { c: 0x111111 });
      PR.table(B, 12, 14.6, 1.4, 0.9, 0, 0x8a6a45, 3); PR.counter(B, 17.6, 13.2, 3.6, 0, 0xc8c2b0); B.box(M.gloss, 19.4, 0, 14.6, 0.75, 1.8, 0.75, { c: 0xe8e8e4 }); col.rect(19.4, 14.6, 0.75, 0.75);
      B.box(M.plain, 17.2, 0.06, 18.8, 2.6, 0.02, 1.8, { c: 0x7a3a30 }); B.box(M.plain, 12, 0.06, 19.6, 1.2, 0.02, 2.2, { c: 0x3a5a6a });
      B.box(M.warm, 9.34, 2.2, 14.5, 0.1, 0.12, 0.5); ptLight(scene, 14, 2.3, 16, 0xffb870, 22, 11);
      for (let i = 0; i < 20; i++) B.box(M.plain, rr(9.6, 19.6), 0.06, rr(13, 21), rr(0.1, 0.3), rr(0.02, 0.1), rr(0.1, 0.25), { ry: P() * 6, c: pick(PR.BOOKS) });
    },
  });
  building(scene, B, {
    name: 'houseB', label: '주택', x0: -26, z0: 12, x1: -15, z1: 20.5, wallMat: M.plaster, wallC: 0xd8c890, inC: 0xcfd4c8, floorMat: M.wood, floorC: 0xa88a66, roof: 'gable', roofC: 0x4a5560, h: 2.9,
    open: { n: [{ p: -19.5, w: 1.1, type: 'door' }, { p: -23, w: 1.8 }, { p: -16.7, w: 1.2 }], s: [{ p: -22.5, w: 2.0 }, { p: -17.5, w: 1.4 }], e: [{ p: 17, w: 1.6 }], w: [{ p: 15.5, w: 1.4 }] },
    furnish(B) {
      B.box(M.plaster, -21, 0, 17.5, 0.14, 2.9, 5.6, { c: 0xcfd4c8 }); col.box(-21.07, 14.7, -20.93, 20.4);
      PR.bed(B, -23.6, 18.6, Math.PI / 2, 0x8a5a4a); PR.cabinet(B, -25.4, 15, 0.6, 1.9, 1.4, 0); PR.wallShelf(B, -22.6, 20.0, 2.2, Math.PI, PR.BOOKS, 1.7);
      PR.sofa(B, -18, 19.6, Math.PI, 0x4a5a4a); PR.table(B, -18, 16.6, 1.5, 0.9, 0.2, 0x7a5a3a, 4); PR.counter(B, -16.8, 12.9, 2.6, 0, 0xb8b2a0);
      B.box(M.plain, -18, 0.06, 17.6, 3, 0.02, 2.2, { c: 0x6a5a3a }); B.box(M.warm, -15.34, 2.2, 15, 0.1, 0.12, 0.5); ptLight(scene, -19, 2.3, 16, 0xffb870, 20, 11);
      for (let i = 0; i < 16; i++) B.box(M.plain, rr(-25.4, -15.6), 0.06, rr(12.6, 20), rr(0.1, 0.3), rr(0.02, 0.1), rr(0.1, 0.25), { ry: P() * 6, c: pick(PR.GOODS) });
    },
  });
  PR.woodFence(B, 7, 9.5, 7, 25); PR.woodFence(B, 7, 25, 27, 25); PR.woodFence(B, 27, 25, 27, 9.5); PR.woodFence(B, 7, 9.5, 13, 9.5); PR.woodFence(B, 16, 9.5, 21, 9.5);
  PR.woodFence(B, -28.5, 9.5, -28.5, 23.5, 1.1, 0x8a7a5a); PR.woodFence(B, -28.5, 23.5, -8, 23.5, 1.1, 0x8a7a5a); PR.woodFence(B, -28.5, 9.5, -21, 9.5, 1.1, 0x8a7a5a); PR.woodFence(B, -18, 9.5, -14, 9.5, 1.1, 0x8a7a5a);
  PR.car(B, 23.5, 15, 1.57, 'sedan', { c: 0x6a2a22 }); PR.car(B, -11.5, 15.5, 1.5, 'pickup', { c: 0x8a8f92, wreck: true });
  PR.picnic(B, 24, 21.5, 0.3); PR.barrel(B, 8.2, 22); PR.trashBags(B, 21.5, 10.4, 2); PR.crate(B, -27.3, 21.8); PR.tires(B, -9.5, 21, 2);
  B.box(M.wood, 14, 0, 11, 0.1, 1.0, 0.1, { c: 0x6a5a48 }); B.box(M.plain, 14, 1.0, 11, 0.22, 0.2, 0.45, { c: 0x2a3a5a });
  ex(8.5, 12, 20.5, 22); ex(-26.5, 11.5, -14.5, 21);

  // ---------- OFFICE (two storeys, across the road from the gas station)
  {
    const X0 = 32, X1 = 52, Z0 = 10.5, Z1 = 24.5, H = 3.4, sx0 = 49.6, sz0 = 14, sz1 = 21, GREY = 0x8a9098;
    ground(M.concrete, 30, 7.6, 54, 10.5, 0.05); ex(30, 9, 54, 27);
    const paper = (BB, ax, az, bx, bz, n) => { for (let i = 0; i < n; i++) BB.box(M.plain, rr(ax, bx), 0.062, rr(az, bz), 0.21, 0.006, 0.3, { ry: P() * 6, c: pick([0xf0eee6, 0xe6e2d6, 0xdcd8cc, 0xf4f0e0, 0xc8d4dc]) }); };
    const cubicle = (BB, x, z, ry, wreck) => {
      const F = fr(x, z, ry), lb2 = (m, lx, y, lz, w, h, d, c, o = {}) => { const [wx, wz] = F(lx, lz); BB.box(m, wx, y, wz, w, h, d, { ry: ry + (o.ry || 0), c, rz: o.rz, rx: o.rx }); };
      lb2(M.plain, 0, 0, -0.95, 2.1, 1.35, 0.06, 0x7a8894); lb2(M.plain, -1.05, 0, -0.1, 0.06, 1.35, 1.7, 0x7a8894); lb2(M.metal, 0, 1.35, -0.95, 2.1, 0.03, 0.08, 0x3a3e44);
      if (wreck) { lb2(M.wood, 0.1, 0.35, 0.1, 1.5, 0.05, 0.7, 0xb8b0a0, { rz: 1.2, ry: 0.4 }); lb2(M.gloss, 0.8, 0.02, 0.5, 0.5, 0.05, 0.34, 0x16181a, { ry: 0.8 }); PR.chair(BB, ...F(0.3, 1.0), ry + 2, 0x2a2e33); }
      else {
        lb2(M.wood, 0, 0.72, -0.5, 1.9, 0.05, 0.75, 0xc8c0b0); for (const e of [-0.9, 0.9]) lb2(M.metal, e, 0, -0.5, 0.05, 0.72, 0.7, 0x4a4e54);
        lb2(M.gloss, 0, 0.9, -0.72, 0.56, 0.36, 0.04, 0x16181a); lb2(P() < 0.6 ? M.screen : M.gloss, 0, 0.92, -0.695, 0.5, 0.3, 0.01, 0x0c0e10); lb2(M.gloss, 0, 0.77, -0.72, 0.08, 0.14, 0.08, 0x16181a);
        lb2(M.plain, 0, 0.77, -0.38, 0.42, 0.02, 0.14, 0x2a2c30); lb2(M.plain, 0.6, 0.77, -0.5, 0.21, 0.03, 0.3, 0xf0eee6, { ry: 0.3 }); lb2(M.plain, -0.65, 0.77, -0.6, 0.09, 0.11, 0.09, pick([0xb3221a, 0x2a5a9a, 0xe8e2d0]));
        lb2(M.metal, 0.7, 0, -0.5, 0.4, 0.6, 0.55, 0x6a7078); PR.chair(BB, ...F(rr(-0.2, 0.2), 0.25), ry + Math.PI + rr(-0.6, 0.6), 0x2a2e33);
      }
      col.obox(...F(0, -0.6), 2.1, 0.9, ry);
    };
    const waterCooler = (BB, x, z) => { BB.box(M.gloss, x, 0, z, 0.36, 1.0, 0.36, { c: 0xdfe4e8 }); BB.cyl(M.glass, x, 1.0, z, 0.14, 0.42, { seg: 12 }); BB.cyl(M.cool, x, 1.02, z, 0.12, 0.3, { seg: 12 }); col.circle(x, z, 0.26); };
    const plant = (BB, x, z) => { BB.cyl(M.plain, x, 0, z, 0.22, 0.4, { rTop: 0.27, c: 0x6a5a4a, seg: 10 }); for (let i = 0; i < 5; i++) BB.box(M.leaves, x + rr(-0.2, 0.2), 0.4 + i * 0.2, z + rr(-0.2, 0.2), 0.4, 0.3, 0.4, { ry: P() * 3, c: 0x6f9a3a }); col.circle(x, z, 0.3); };
    const ceilLight = (BB, x, z, flick) => { BB.box(M.tube, x, H - 0.75, z, 1.4, 0.06, 0.2); const l = ptLight(scene, x, BB.yOff + H - 1.0, z, 0xe8f2ff, 15, 11); if (flick) (world.flicker ??= []).push(l); };
    const b0 = building(scene, B, {
      name: 'office', label: '사무실', x0: X0, z0: Z0, x1: X1, z1: Z1, h: H, noRoof: true, wallMat: M.concrete, wallC: 0xc4c8cc, inC: 0xc8ccd0, floorC: 0xaab0b8, frameC: 0x2a2e33,
      open: { n: [{ p: 42, w: 2.2, type: 'door', swing: 1.25 }, { p: 36.4, w: 6.4, sill: 0.25, head: 2.95 }, { p: 47.4, w: 6.4, sill: 0.25, head: 2.95 }], s: [{ p: 37, w: 5, sill: 0.9, head: 2.6 }, { p: 45.5, w: 5, sill: 0.9, head: 2.6 }], w: [{ p: 17.5, w: 7, sill: 0.9, head: 2.6 }] },
      cond: (inside, pl) => inside && pl.floor === 0,
      furnish(B) {
        // reception
        PR.counter(B, 42, 15.2, 4.2, 0, 0x3a4048); B.box(M.red, 42, 1.9, 15.6, 2.2, 0.32, 0.05); PR.sofa(B, 35, 11.6, 0, 0x3a4652); PR.sofa(B, 33, 13.6, Math.PI / 2, 0x3a4652); PR.table(B, 35.2, 13.6, 1.0, 0.6, 0, 0x2a2e33, 0);
        waterCooler(B, 47.6, 11.3); plant(B, 39.6, 11.2); plant(B, 44.6, 11.2); plant(B, 32.7, 23.8);
        for (const [cx, cz, ry, w] of [[34.5, 18.2, 0, 0], [37, 18.2, 0, 1], [34.5, 22.6, 0, 0], [37, 22.6, 0, 0], [41.5, 19.2, 0, 0], [44, 19.2, 0, 1], [41.5, 23, 0, 0], [44, 23, 0, 0]]) cubicle(B, cx, cz, ry, w);
        PR.cabinet(B, 47.4, 23.9, 1.0, 1.9, 0.5, 0, 0x6a7078, M.metal); PR.cabinet(B, 46.3, 23.9, 1.0, 1.9, 0.5, 0, 0x5a6068, M.metal); PR.boxPile(B, 39.4, 16.8, 4, 0.5); B.box(M.gloss, 48.4, 0, 16.4, 0.6, 1.1, 0.55, { c: 0xd8dce0, ry: 0.2 });
        paper(B, 33, 11.5, 49, 24, 170); for (let i = 0; i < 12; i++) B.box(M.plain, rr(33, 49), 0.0, rr(12, 24), rr(0.2, 0.45), rr(0.03, 0.3), rr(0.2, 0.4), { ry: P() * 6, c: pick([0xa8895a, 0x3a3e44, 0x8a8f94]) });
        ceilLight(B, 36, 13.5, false); ceilLight(B, 43, 20.5, true); ceilLight(B, 36, 21, false);
        // stairs along the east wall (bottom at the south end)
        const n = 17, run = (sz1 - sz0) / n, w = X1 - WT - sx0;
        for (let i = 0; i < n; i++) B.box(M.concrete, sx0 + w / 2, 0, sz1 - (i + 0.5) * run, w, (i + 1) * H / n, run + 0.01, { c: 0xb0b4b8 });
        B.beam(M.metal, V(sx0, 1.0, sz1), V(sx0, H + 1.0, sz0), 0.06, 0x2a2e33); for (let i = 0; i <= 4; i++) B.box(M.metal, sx0, i / 4 * H * (1 - 0.5 / n), sz1 - i / 4 * (sz1 - sz0), 0.05, 1.0, 0.05, { c: 0x2a2e33 });
        col.box(sx0 - 0.1, sz0, sx0, sz1); col.box(sx0 - 0.1, sz0 - 0.12, X1, sz0);
      },
    });
    ptLight(scene, 42, 2.6, 9.2, 0xcfe4ff, 30, 12);
    const U = new Batch(); U.yOff = H; col.build = 1;
    const b1 = building(scene, U, {
      name: 'office2', x0: X0, z0: Z0, x1: X1, z1: Z1, h: H, hole: [sx0, sz0, X1 - WT, sz1], wallMat: M.concrete, wallC: 0xc4c8cc, inC: 0xc8ccd0, floorC: 0x9aa4b0, frameC: 0x2a2e33, roofC: 0xa8acb4, trimC: 0x3a4a5a, parC: 0xb8bcc0,
      open: { n: [{ p: 36.4, w: 6.4, sill: 0.25, head: 2.95 }, { p: 42, w: 2.6, sill: 0.25, head: 2.95 }, { p: 47.4, w: 6.4, sill: 0.25, head: 2.95 }], s: [{ p: 37, w: 5, sill: 0.9, head: 2.6 }, { p: 45.5, w: 5, sill: 0.9, head: 2.6 }], w: [{ p: 17.5, w: 7, sill: 0.9, head: 2.6 }], e: [{ p: 12.2, w: 2, sill: 0.9, head: 2.6 }] },
      cond: (inside) => inside,
      furnish(B, F) {
        for (const [cx, cz, ry, w] of [[34.5, 12.6, 0, 0], [37, 12.6, 0, 0], [39.5, 12.6, 0, 1], [34.5, 16.8, 0, 1], [37, 16.8, 0, 0], [39.5, 16.8, 0, 0], [44, 12.6, 0, 0], [46.5, 12.6, 0, 0]]) cubicle(B, cx, cz, ry, w);
        // meeting room corner + servers
        PR.table(B, 37, 21.6, 3.6, 1.3, 0, 0x3a3028, 0); for (let i = 0; i < 4; i++) { PR.chair(B, 35.6 + i * 0.95, 22.7, Math.PI + rr(-0.4, 0.4), 0x2a2e33); PR.chair(B, 35.6 + i * 0.95, 20.5, rr(-0.4, 0.4), 0x2a2e33); }
        B.box(M.plain, 37, 1.2, 24.2, 2.6, 1.3, 0.04, { c: 0xf0f0ec }); B.box(M.plaster, 40.6, 0, 21.6, 0.12, 2.2, 5.4, { c: 0xc8ccd0 }); col.box(40.54, 18.9, 40.66, 24.3);
        for (let i = 0; i < 3; i++) { B.box(M.gloss, 43 + i * 0.8, 0, 23.8, 0.7, 2.0, 0.9, { c: 0x16181c }); for (let k = 0; k < 6; k++) B.box(k % 2 ? M.greenCross : M.screen, 43 + i * 0.8, 0.3 + k * 0.27, 23.34, 0.5, 0.03, 0.01); } col.box(42.6, 23.3, 45, 24.3);
        waterCooler(B, 48.4, 22.6); plant(B, 32.8, 19.2); plant(B, 48.6, 11.4); PR.sofa(B, 44.5, 17.2, Math.PI, 0x4a3a34); PR.boxPile(B, 42, 16, 3, 0.45);
        paper(B, 33, 11.5, 49, 24, 140);
        // railing around the stairwell
        B.box(M.metal, sx0 - 0.03, 0, (sz0 + sz1) / 2, 0.05, 1.0, sz1 - sz0, { c: 0x2a2e33 }); B.box(M.metal, (sx0 + X1 - WT) / 2, 0, sz1 + 0.03, X1 - WT - sx0, 1.0, 0.05, { c: 0x2a2e33 });
        col.box(sx0 - 0.1, sz0, sx0, sz1); col.box(sx0 - 0.1, sz1, X1, sz1 + 0.1);
        ceilLight(B, 36, 14.5, true); ceilLight(B, 45, 15, false); ceilLight(B, 38, 21.5, false);
        PR.acUnit(F, 36, H + 0.22, 15, 0); PR.acUnit(F, 38, H + 0.22, 15.2, 0); PR.acUnit(F, 46, H + 0.22, 21, 1.57); F.box(M.metal, 42, H + 0.22, 18, 8, 0.14, 0.14, { c: 0x7a7e84 });
        for (let i = 0; i < 14; i++) F.box(M.plain, rr(33, 51), H + 0.22, rr(11.5, 23.5), rr(0.2, 0.6), 0.04, rr(0.15, 0.5), { ry: P() * 6, c: pick([0x2a2a2a, 0x5a5448, 0x7a7466]) });
      },
    });
    col.build = 0; b1.doors = b0.doors;
    const um = U.build(scene, { clone: true, name: 'office_upper' }); for (const m of um) m.userData.wasCast = m.castShadow;
    world.buildings.push({ name: 'officeU', U: mkFade(um, X0, Z0, X1, Z1), x0: X0, z0: Z0, x1: X1, z1: Z1, h: H, fade: um, t: 0, doors: b0.doors, cond: (inside, pl) => inside && pl.floor === 0 });
    world.stairs = { x0: sx0, x1: X1, z0: sz0, z1: sz1, H: H + 0.06 };
    world.interact.push({ x: 42, z: 16.2, r: 1.6, label: '접수대 수색' }, { x: 37, z: 21.6, r: 2, label: '회의실 수색', floor: 1 }, { x: 44, z: 22.8, r: 1.6, label: '서버 랙 수색', floor: 1 });
    PR.car(B, 36, 8.6, 0.1, 'sedan', { c: 0x8a8f92, wreck: true }); PR.bench(B, 46.5, 9.6, 0); PR.trashBags(B, 49.5, 9.3, 3);
  }

  // ---------- trees and bushes
  const treeAt = (BB, x, z, s) => { if (isFree(x, z) && !col.blocked(x, z, 1.2)) PR.tree(BB, x, z, s); };
  for (let i = 0; i < 26; i++) treeAt(B, rr(-70, 75), rr(-40, -32.5), rr(0.9, 1.4));
  for (let i = 0; i < 30; i++) treeAt(B, rr(-75, 80), rr(26, 60), rr(0.9, 1.5));
  for (const [tx, tz] of [[30, -29.5], [60, -24], [62, -12], [-40, -22], [-42, -10], [-8.5, -34], [7, -35], [-36, 14], [-45, 9], [-33, 26], [3, 30], [-6.5, 36], [70, 9], [-66, -9], [-80, 11], [90, -10], [110, 9], [-110, -9], [128, -11], [-135, 10], [58, -31]]) treeAt(B, tx, tz, rr(0.95, 1.35));
  for (let i = 0; i < 150; i++) { const x = rr(-120, 120), z = P() < 0.5 ? rr(-41, -6) : rr(8, 60); if (isFree(x, z) && !col.blocked(x, z, 0.8)) PR.bush(B, x, z, rr(0.7, 1.3)); }
  // dark greenery wrapping the lots: tree belts, hedges, road-edge thickets
  for (let i = 0; i < 46; i++) treeAt(B, rr(-44, 70), rr(-44, -32), rr(0.8, 1.7));
  for (let i = 0; i < 16; i++) treeAt(B, rr(60, 72), rr(-31, -7), rr(0.8, 1.5));
  for (let i = 0; i < 12; i++) treeAt(B, rr(-48, -38), rr(-31, -7), rr(0.8, 1.5));
  for (let i = 0; i < 40; i++) { const x = rr(-130, 130); if (Math.abs(x) > 72 || P() < 0.25) treeAt(B, x, pick([rr(-16, -7.5), rr(9.5, 18)]), rr(0.8, 1.5)); }
  for (let i = 0; i < 22; i++) treeAt(B, rr(-34, 60), rr(26.5, 34), rr(0.8, 1.5));
  for (let i = 0; i < 120; i++) { const k = P(), x = k < 0.4 ? rr(6, 60) : k < 0.7 ? rr(-38, -5) : rr(-80, 80), z = k < 0.7 ? pick([rr(-33.5, -31.2), rr(-6.4, -5.6)]) : pick([rr(-9, -6), rr(8, 10)]); if ((Math.abs(x) > 6) && !col.blocked(x, z, 0.7)) PR.bush(B, x, z, rr(0.7, 1.5)); }
  for (let z = -30; z < -6; z += 1.1) { if (!col.blocked(59.4, z, 0.6)) PR.bush(B, 59.4, z, rr(0.9, 1.4)); if (!col.blocked(7.2, z, 0.5) && (z < -27.5 || z > -16)) PR.bush(B, 7.2 + rr(-0.3, 0.3), z, rr(0.6, 1.0)); }
  for (let i = 0; i < 30; i++) { const x = rr(-34, 58), z = pick([-31.6, -32.4]); if (!col.blocked(x, z, 0.8)) PR.bush(B, x, z, rr(0.8, 1.3)); }

  // ---------- RAILWAY
  for (const tz of [-80.6, -84.9]) {
    for (let x = -168; x < 168; x += 0.62) N.box(M.wood, x, 0.1, tz, 0.24, 0.13, 2.5, { c: pick([0x6a5a48, 0x5a4a3a, 0x7a6a56, 0x4a3c30]), ry: rr(-0.02, 0.02) });
    for (const s of [-0.72, 0.72]) { N.box(M.rail, 0, 0.23, tz + s, 336, 0.15, 0.07); N.box(M.rust, 0, 0.23, tz + s, 336, 0.09, 0.13, { c: 0x8a6a50 }); }
  }
  N.box(M.wood, 0, 0.12, -82.75, 7.6, 0.27, 8.6, { c: 0x6a5a48 }); // level crossing deck
  for (const tz of [-80.6, -84.9]) for (const s of [-0.72, 0.72]) N.box(M.rail, 0, 0.36, tz + s, 7.6, 0.035, 0.09);
  for (const [sx, sz, ry] of [[4.8, -77.4, 0], [-4.8, -88, Math.PI]]) { N.cyl(M.metal, sx, 0, sz, 0.06, 3.6, { c: 0x999999, seg: 6 }); for (const r of [0.6, -0.6]) N.box(M.plain, sx, 3.0, sz, 1.5, 0.16, 0.04, { rz: r, ry, c: 0xe8e4d8 }); N.box(M.red, sx - 0.3, 2.3, sz, 0.2, 0.2, 0.1); col.circle(sx, sz, 0.1); }

  for (const [wx, wc] of [[63, 0xb86a50], [77.2, 0xa85a44], [91.4, 0x8a8a6a]]) {
    N.box(M.corrug, wx, 1.1, -84.9, 13, 2.9, 2.9, { c: wc }); N.box(M.rust, wx, 0.75, -84.9, 13.4, 0.4, 2.6, { c: 0x3a3a3a }); N.box(M.corrug, wx, 4.0, -84.9, 12.6, 0.25, 2.2, { c: wc });
    for (let i = 0; i < 9; i++) N.box(M.metal, wx - 6 + i * 1.5, 1.1, -84.9, 0.12, 2.9, 3.0, { c: 0x5a3a30 });
    for (const bx of [-4.6, 4.6]) for (const ax of [-0.9, 0.9]) for (const s of [-0.72, 0.72]) N.cyl(M.metal, wx + bx + ax, 0.72, -84.9 + s, 0.42, 0.12, { rx: Math.PI / 2, c: 0x3a3a3a, seg: 12 });
    col.box(wx - 6.6, -86.4, wx + 6.6, -83.4);
  }
  // ---------- GRAIN YARD
  PR.chainFence(N, -90, -88.4, -5, -88.4); PR.chainFence(N, 5, -88.4, 90, -88.4);
  PR.truck(N, 33, -91.4, 0.03, 'grain');
  PR.car(N, 47, -93, -0.5, 'pickup', { c: 0x7a8a92, wreck: true });
  building(scene, N, {
    name: 'office', label: '사무실', x0: -30, z0: -105, x1: -21, z1: -98, wallMat: M.plaster, wallC: 0xc8c2ae, inC: 0xc8c4b0, floorMat: M.wood, floorC: 0x9a8a6a, roofC: 0xa8aab0, trimC: 0x6a6a62, h: 3,
    open: { s: [{ p: -24, w: 1.1, type: 'door' }, { p: -27.3, w: 2 }], e: [{ p: -101.5, w: 1.8 }] },
    furnish(B, F) { PR.table(B, -27.5, -102.5, 1.6, 0.8, 0, 0x6a5a48, 1); PR.cabinet(B, -29.4, -100, 0.6, 1.6, 1.2, 0, 0x6a7072, M.metal); PR.wallShelf(B, -25, -104.5, 3, 0, PR.BOOKS, 1.8); PR.boxPile(B, -22.2, -103.5, 3, 0.4); B.box(M.warm, -25.5, 2.5, -104.7, 1, 0.08, 0.12); ptLight(scene, -25.5, 2.3, -101.5, 0xffc890, 20, 10); PR.acUnit(F, -26, 3.22, -102, 0); },
  });
  // open warehouse shed
  {
    const x0 = 18, x1 = 40, z0 = -110, z1 = -94, h = 7.5, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    N.box(M.corrug, cx, 0, z0, x1 - x0, h, 0.2, { c: 0xb0a898 }); N.box(M.corrug, x0, 0, cz, 0.2, h, z1 - z0, { c: 0xb0a898 }); N.box(M.corrug, x1, 0, cz, 0.2, h, z1 - z0, { c: 0xa8a090 });
    N.box(M.corrug, cx, h - 2.2, z1, x1 - x0, 2.2, 0.2, { c: 0x8a9098 });
    col.box(x0, z0 - 0.1, x1, z0 + 0.1); col.box(x0 - 0.1, z0, x0 + 0.1, z1); col.box(x1 - 0.1, z0, x1 + 0.1, z1);
    for (let i = 0; i < 4; i++) { const px = x0 + (x1 - x0) * i / 3; N.box(M.rust, px, 0, z1, 0.3, h, 0.3, { c: 0x8a8a84 }); col.rect(px, z1, 0.3, 0.3); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) N.box(M.corrug, x0 + (i + 0.5) * (x1 - x0) / 6, h + (j === 1 ? 0.9 : 0.45), z0 + (j + 0.5) * (z1 - z0) / 3, (x1 - x0) / 6 - 0.06, 0.12, (z1 - z0) / 3 + 0.5, { c: pick([0x6a7a92, 0x5a6a85, 0x74849a, 0x62708a]), rx: (j - 1) * -0.17 });
    N.box(M.concrete, cx, 0, cz, x1 - x0 - 0.3, 0.08, z1 - z0 - 0.3, { c: 0xd8d0c0 });
    N.cyl(M.soil, cx + 4, 0.05, cz - 2, 4.2, 2.4, { rTop: 0.2, seg: 16, c: 0xffe9a0 }); N.cyl(M.soil, cx + 1.5, 0.05, cz + 2.5, 2.6, 1.2, { rTop: 0.2, seg: 14, c: 0xffe9a0 }); col.circle(cx + 4, cz - 2, 3.2);
    N.box(M.metal, cx - 4, 1.6, cz - 1, 7, 0.4, 1.0, { c: 0x6a7a8a, rz: 0.32, ry: 0.5 }); N.box(M.metal, cx - 6.5, 0, cz + 0.5, 0.2, 0.9, 1.2, { c: 0x444444 }); col.circle(cx - 5, cz, 1.2);
    PR.pallet(N, x0 + 2, z0 + 2, 0.1, 4); PR.crate(N, x0 + 2.2, z0 + 4.2); PR.crate(N, x0 + 3.4, z0 + 2.2, 1.1); PR.barrel(N, x1 - 1.5, z0 + 1.5); PR.barrel(N, x1 - 2.4, z0 + 1.3, 0x2a4a7a);
    for (let i = 0; i < 70; i++) N.box(M.soil, cx + rr(-8, 9), 0.08, cz + rr(-6, 9), rr(0.3, 1.4), 0.03, rr(0.3, 1.2), { ry: P() * 6, c: 0xffe9a0 });
    N.box(M.sGrain, cx, h - 1.75, z1 + 0.11, 9, 1.3, 0.03, { fit: true });
    N.box(M.warm, cx, h - 2.3, z1 - 0.3, 1.2, 0.1, 0.3); ptLight(scene, cx, h - 2.6, z1 - 1.5, 0xffb060, 90, 24);
  }
  // grain elevator: silos + leg tower on a pad at the wheat edge, right by the tracks
  {
    const sz = -68.6;
    for (const sx of [69, 80.6]) {
      N.cyl(M.plaster, sx, 0, sz, 5.2, 17, { seg: 28, c: 0xe2ddd0, uv: 5 }); N.cyl(M.metal, sx, 17, sz, 5.35, 2.2, { rTop: 0.5, seg: 28, c: 0xb4b2a8 }); N.cyl(M.concrete, sx, 0, sz, 5.5, 0.35, { seg: 28, c: 0xc8c4b8 }); col.circle(sx, sz, 5.5);
      for (const ry of [3.4, 6.8, 10.2, 13.6]) N.cyl(M.rust, sx, ry, sz, 5.24, 0.14, { seg: 28, c: 0xa0907c });
      for (let i = 0; i < 9; i++) { const a = P() * 6.28; N.box(M.rust, sx + Math.cos(a) * 5.22, rr(1, 9), sz + Math.sin(a) * 5.22, 0.5, rr(2, 6), 0.06, { ry: -a + Math.PI / 2, c: pick([0x9a6a4a, 0x7a6a5a, 0xb08a6a]) }); }
      // ladder with cage
      const lx = sx - 3.72, lz = sz + 3.72; for (const o of [-0.25, 0.25]) N.box(M.metal, lx + o * 0.7, 0, lz + o * 0.7, 0.06, 17.6, 0.06, { c: 0xc8a820 }); for (let y = 0.4; y < 17.4; y += 0.4) N.box(M.metal, lx, y, lz, 0.5, 0.04, 0.04, { ry: -Math.PI / 4, c: 0xc8a820 });
      N.box(M.metal, lx - 0.3, 8.6, lz + 0.3, 1.2, 0.08, 1.2, { ry: Math.PI / 4, c: 0x8a8a80 });
      // spout to the track
      N.beam(M.rust, V(sx - 1, 9, sz - 4.9), V(sx - 2.5, 4.6, -79.5 + 3.5), 0.55, 0xb05a40); N.box(M.rust, sx - 1, 8.6, sz - 5.2, 0.9, 1.1, 0.7, { c: 0x9a4a34 });
    }
    N.box(M.corrug, 89.6, 0, sz, 5.6, 21, 5.6, { c: 0xbab2a2 }); N.box(M.corrug, 89.6, 21, sz, 3.6, 4, 3.6, { c: 0xa8a090 }); N.box(M.roof, 89.6, 25, sz, 4.2, 0.3, 4.2); col.rect(89.6, sz, 5.6, 5.6);
    N.beam(M.rust, V(89.6, 23.5, sz), V(80.6, 19.3, sz), 0.75, 0x9a4a3a); N.beam(M.rust, V(80.6, 19.5, sz), V(69, 19.5, sz), 0.7, 0x9a4a3a);
    for (const tx of [72, 77.5, 84.5]) { N.box(M.rust, tx, 0, sz, 0.18, 19.2, 0.18, { c: 0x8a8a84 }); }
    N.box(M.sGrain, 89.6, 13, sz + 2.83, 5.2, 0.95, 0.05, { fit: true });
    N.box(M.plaster, 63.4, 0, -63.6, 3.4, 2.6, 2.8, { c: 0xc8c2ae }); N.box(M.roof, 63.4, 2.6, -63.6, 3.8, 0.2, 3.2); col.rect(63.4, -63.6, 3.4, 2.8);
    PR.chainFence(N, 60.2, -76, 60.2, -61.4); PR.chainFence(N, 60.2, -61.4, 93.6, -61.4); PR.chainFence(N, 93.6, -61.4, 93.6, -76);
    PR.pallet(N, 63, -73, 0.3, 3); PR.barrel(N, 64.5, -74.4, 0x8a3a1a); PR.barrel(N, 65.3, -74.2, 0x2a4a7a); PR.crate(N, 75, -74.6); PR.crate(N, 76.2, -74.4, 0.7); PR.tires(N, 86, -74, 3);
    for (let i = 0; i < 60; i++) N.box(M.soil, rr(62, 92), 0.04, rr(-76, -72.5), rr(0.3, 1.3), 0.03, rr(0.3, 1.1), { ry: P() * 6, c: 0xffe9a0 });
    N.cyl(M.soil, 73.5, 0.03, -75.2, 1.8, 0.8, { rTop: 0.15, seg: 12, c: 0xffe9a0 });
  }
  PR.picnic(N, 6, -101, 0.2); PR.barrel(N, -6.5, -90.2, 0x8a3a1a); PR.barrel(N, -7.3, -90.1, 0x8a3a1a); PR.pallet(N, 2, -91, 0.4, 2); PR.crate(N, 42, -91.5); PR.crate(N, 43.1, -91.2, 0.7); PR.barrel(N, 41, -93.4, 0x8a3a1a); PR.picnic(N, 52, -97, 0.4); PR.pallet(N, 55, -91.5, 0.2, 3); PR.tires(N, 44.6, -96, 3);
  PR.tires(N, -20, -96.5, 3); PR.boxPile(N, -19.6, -99, 3, 0.5); PR.pallet(N, 43, -92, 1.2, 3); PR.barrel(N, 44.5, -93.5, 0x6a6a62, true);
  // sawhorse
  for (const s of [-0.5, 0.5]) { N.box(M.wood, -1.8 + s, 0, -93.2, 0.07, 0.8, 0.07, { rz: 0.25 * Math.sign(s) }); } N.box(M.wood, -1.8, 0.78, -93.2, 1.6, 0.1, 0.1, { c: 0xd8d0b0 });

  world.pickups = [['riot', 27.6, -9.6, 0.5], ['helmet', -19.4, -4.7, 2], ['gasmask', -25.2, -19.6, 1], ['camo', 13.4, 18.9, 0.3], ['hiking', -17.2, 14.9, 2.2], ['hivis', 41.2, -95.2, 1.1]];
  // ---------- zombie spawns (small groups)
  world.spawn = [[33, -11, 'z2'], [34.5, -12.2, 'z1'], [31.8, -12.8, 'z2'], [46, -24, 'z2'], [3, -8, 'z1'], [-10, 3, 'z2'], [-12, 4.5, 'z2'], [-24, -12, 'z1'], [18, 8, 'z2'], [-18, 26, 'z1'], [70, -3, 'z2'], [-70, 2, 'z1'], [-72, 3.4, 'z2'],
    [8, -93, 'z3'], [-8, -98, 'z3'], [30, -78.5, 'z3'], [25, -100, 'z3'], [66, -74, 'z3'], [72, -77.2, 'z3'], [86, -73.5, 'z3'],
    [36, 15, 'z6'], [45.5, 21, 'z6'], [39.5, 20.8, 'z6'], [42, 14.5, 'z6', 1], [46, 19.5, 'z6', 1],
    [40, -9.5, 'z8'], [-22, -15, 'z8'], [78, -77.3, 'z8'], [47.5, 13.2, 'z8']];

  G.build(scene, { cast: false, name: 'ground' });
  B.build(scene, { name: 'town' });
  N.build(scene, { name: 'north' });

  // ---------- scatter: wheat, grass tufts, decals, litter
  const wheatMat = cardMat(T.wheat, 0.3, true);
  const inPad = (x, z) => x > 59.6 && x < 94.2 && z > -76.2 && z < -60.8;
  for (const [fx0, fx1] of [[5.6, 128], [-128, -5.6]]) for (let cx = fx0; cx < fx1; cx += 15.3) for (let cz = -76; cz < -42; cz += 11.34)
    cards(scene, wheatMat, cx, cz, Math.min(cx + 15.3, fx1), cz + 11.34, 12.5, () => [rr(0.5, 0.66), rr(1.05, 1.4)], () => pick([0xfff2c8, 0xf4e0a8, 0xffe8b0, 0xe8d49a, 0xfff8d8, 0xf0d890]), (x, z) => !inPad(x, z), 2);
  const tuftMat = cardMat(T.tuft, 0.35);
  for (let cx = -100; cx < 100; cx += 25) for (let cz = -42; cz < 65; cz += 21.4)
    cards(scene, tuftMat, cx, cz, cx + 25, cz + 21.4, 1.7, () => { const s = rr(0.35, 0.8); return [s * 1.3, s]; }, () => pick([0xd8e0b0, 0xb8c890, 0xe8e0b0, 0xa8b880, 0xf0e0a0]), (x, z) => isFree(x, z) && !col.blocked(x, z, 0.1), 2);
  // tall weeds along rails/fence + gravel path edges
  cards(scene, tuftMat, -168, -78.3, 168, -77.7, 6, () => [rr(0.5, 0.9), rr(0.5, 1.0)], () => pick([0xe8e0a0, 0xc8d090, 0xf0e8b0]), null, 2);
  cards(scene, tuftMat, -90, -89.3, 90, -87.5, 3.5, () => [rr(0.5, 0.9), rr(0.5, 1.1)], () => pick([0xe8e0a0, 0xc8d090, 0xb8c080]), (x) => Math.abs(x) > 4.5, 2);
  cards(scene, tuftMat, -90, -140, 90, -90, 0.35, () => [rr(0.4, 0.8), rr(0.3, 0.7)], () => pick([0xe8e0a0, 0xc8c088]), (x, z) => Math.abs(x) > 5 && !col.blocked(x, z, 0.3) && !(x > 18 && x < 40 && z > -110 && z < -94), 2);
  cards(scene, tuftMat, -60, -44, 76, -31, 1.4, () => [rr(0.7, 1.2), rr(0.6, 1.3)], () => pick([0x9aa868, 0x7a8a52, 0xa8b070]), (x, z) => !col.blocked(x, z, 0.3), 2);
  cards(scene, tuftMat, 6, -31, 58, -5, 0.12, () => [rr(0.3, 0.6), rr(0.25, 0.5)], () => 0xc8d090, (x, z) => !col.blocked(x, z, 0.2), 2);

  const dec = (tex, n, area, sMin, sMax, colors, op = 1, y = 0.07) => decals(scene, tex, n, area, sMin, sMax, colors, op, y);
  const roadA = (i) => { const k = P(); if (k < 0.45) return [rr(-120, 120), rr(-5, 5)]; if (k < 0.6) return [rr(-4, 4), rr(-76, 60)]; if (k < 0.85) return [rr(6, 58), rr(-31, -5)]; return [rr(-36, -6), rr(-31, -5)]; };
  dec(T.dStain, 200, roadA, 0.8, 3.0, [0x000000], 0.5);
  dec(T.dCrack, 150, roadA, 1.5, 4, [0x000000], 0.9);
  dec(T.dRubble, 320, roadA, 1.2, 3.6, [0x777777, 0x999999, 0x555555], 1);
  dec(T.dLitter, 420, () => { const k = P(); if (k < 0.5) return roadA(); if (k < 0.75) return [rr(-40, 62), rr(-33, 10)]; return [rr(-60, 60), rr(-100, -76)]; }, 1.5, 3.4, [0xffffff, 0xd8d0c0, 0xb8b0a0], 1);
  dec(T.dTire, 40, () => [rr(-120, 120), rr(-4, 4)], 3, 6, [0x000000], 0.7);
  dec(T.dBlood, 46, () => pick([[rr(10, 50), rr(-26, -6)], [rr(-8, 8), rr(-8, 8)], [rr(11, 23), rr(-26, -18)], [rr(-30, -19), rr(-26, -19)], [rr(-30, 40), rr(-100, -90)]]), 0.8, 2.2, [0xffffff, 0xaaaaaa], 0.95);
  dec(T.dStain, 80, () => [rr(-60, 60), rr(-110, -89)], 1.5, 5, [0x3a2a1a], 0.4);
  dec(T.dStain, 50, () => pick([[rr(11, 23), rr(-26, -18)], [rr(-30, -19), rr(-26, -19)]]), 0.8, 2.2, [0x1a1208], 0.6, 0.08);
  // 3D litter (bricks, cans, boxes, planks)
  {
    const n = 1500, geo = new THREE.BoxGeometry(1, 1, 1), im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: T.plain, roughness: 0.85 }), n);
    const d = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n * 3 && k < n; i++) {
      let [x, z] = P() < 0.7 ? roadA() : [rr(-70, 70), rr(-110, 30)];
      if (col.blocked(x, z, 0.15)) continue;
      const t = P();
      if (t < 0.35) d.scale.set(rr(0.1, 0.24), 0.07, rr(0.06, 0.11)); else if (t < 0.6) d.scale.set(0.07, 0.07, rr(0.1, 0.14)); else if (t < 0.85) d.scale.set(rr(0.15, 0.4), rr(0.02, 0.2), rr(0.15, 0.35)); else d.scale.set(rr(0.6, 1.6), 0.03, rr(0.08, 0.16));
      d.position.set(x, 0.06 + d.scale.y / 2, z); d.rotation.set(0, P() * 6.28, 0); d.updateMatrix(); im.setMatrixAt(k, d.matrix);
      im.setColorAt(k, c.set(pick(t < 0.35 ? [0x7a3a2a, 0x8a4a34, 0x5a5650, 0x8a867c] : t < 0.6 ? [0xb3221a, 0x8a8a8a, 0x2a5a9a, 0xd9a520] : t < 0.85 ? [0xa8895a, 0xd8d2c0, 0x3a3a3a, 0x8a6f44, 0x5a6a4a] : [0x8a7050, 0x6a5a48]))); k++;
    }
    im.count = k; im.castShadow = true; im.receiveShadow = true; scene.add(im); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.litter = { im, n: k, vx: new Float32Array(k), vz: new Float32Array(k), live: new Set() };
  }
  return { store, wheatMat, tuftMat };
}

// ---------------------------------------------------------------- instanced cards
function cardMat(tex, alphaTest, part) {
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest, side: THREE.DoubleSide, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wetU.uTime; sh.uniforms.uHero = heroU; sh.uniforms.uTrail = { value: trail.tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uHero; uniform sampler2D uTrail;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float k = uv.y*uv.y;
        float sw = sin(uTime*1.6 + ip.x*0.31 + ip.z*0.23)*0.13 + sin(uTime*2.9 + ip.x*1.1 - ip.z*0.7)*0.04;
        mvPosition.x += sw*k; mvPosition.z += sw*0.6*k;
        ${part ? 'vec2 dh = ip.xz - uHero.xz; float dl = length(dh); float pr = smoothstep(1.25, 0.15, dl) * uHero.w; mvPosition.xz += normalize(dh + vec2(0.001)) * pr * 0.75 * uv.y; mvPosition.y -= pr * 0.55 * k; float tr = texture2D(uTrail, (ip.xz - vec2(-128.0,-76.0)) / vec2(256.0,34.0)).r; mvPosition.y -= tr * 0.78 * uv.y; mvPosition.x += tr * 0.5 * uv.y * sin(ip.z*7.0); mvPosition.z += tr * 0.45 * uv.y;' : ''}
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0,1.0,0.0,0.0)).xyz); nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'card' + (part ? 1 : 0);
  return m;
}
let cardGeo = {};
function cardG(n) {
  if (cardGeo[n]) return cardGeo[n];
  const p = [], u = [], nn = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = i * 4;
    p.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) nn.push(0, 1, 0);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(idx);
  return cardGeo[n] = g;
}
function cards(scene, mat, x0, z0, x1, z1, density, sizeFn, colFn, ok, quads) {
  const n = Math.round((x1 - x0) * (z1 - z0) * density); if (n <= 0) return;
  const im = new THREE.InstancedMesh(cardG(quads), mat, n), d = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
  for (let i = 0; i < n; i++) {
    const x = rr(x0, x1), z = rr(z0, z1); if (ok && !ok(x, z)) continue;
    const [w, h] = sizeFn(); d.position.set(x, 0, z); d.rotation.set(rr(-0.18, 0.18), P() * 3.14, rr(-0.18, 0.18)); d.scale.set(w, h, w); d.updateMatrix();
    im.setMatrixAt(k, d.matrix); im.setColorAt(k, c.set(colFn())); k++;
  }
  im.count = k; im.receiveShadow = true; im.castShadow = false;
  im.geometry = im.geometry; im.frustumCulled = true;
  im.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 0.5, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 2);
  scene.add(im);
}
function decals(scene, tex, n, area, sMin, sMax, colors, opacity, y) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, opacity, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const im = new THREE.InstancedMesh(g, m, n), d = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [x, z] = area(i), s = rr(sMin, sMax); d.position.set(x, y + i * 0.00002, z); d.rotation.set(0, P() * 6.28, 0); d.scale.set(s, 1, s * rr(0.7, 1.3)); d.updateMatrix();
    im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.set(pick(colors)));
  }
  im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = 2; scene.add(im);
}
