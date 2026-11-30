// Underground: subway entrance on the surface + a sectioned station block floating in the dark
import * as THREE from 'three';
import { M, textSign } from './tex.js';
import { Batch, col } from './batch.js';
import * as PR from './props.js';
import { P, pick, rr, world } from './props.js';

export const UG = -4.76; // world height of the station floor
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildSubway(scene) {
  // ---------- open stairwell on the surface: low walls, railing, SUBWAY sign, steps going down into the dark
  const E = new Batch(), sx0 = 10.3, sx1 = 13.8, sz0 = 30, sz1 = 38.16;
  E.box(M.concrete, sx1 + 0.2, 0, 34.1, 0.34, 1.0, 8.5, { c: 0xb8bcc0 }); E.box(M.concrete, 12.05, 0, sz0 - 0.2, 4.2, 1.0, 0.34, { c: 0xa8acb0 }); E.box(M.plain, sx1 + 0.2, 1.0, 34.1, 0.42, 0.06, 8.6, { c: 0x1d6a3c }); E.box(M.plain, 12.05, 1.0, sz0 - 0.2, 4.3, 0.06, 0.42, { c: 0x1d6a3c });
  for (let z = sz0; z <= sz1 + 0.1; z += 1.36) E.box(M.metal, sx0 - 0.1, 0, z, 0.06, 1.0, 0.06, { c: 0xc8a820 }); E.box(M.metal, sx0 - 0.1, 0.96, 34.1, 0.05, 0.05, 8.3, { c: 0xc8a820 }); E.box(M.metal, sx0 - 0.1, 0.5, 34.1, 0.04, 0.04, 8.3, { c: 0xc8a820 });
  E.box(M.concrete, 12.05, 0.03, sz1 + 1.4, 4.4, 0.04, 2.6, { c: 0x9a9a94 });
  const sm = new THREE.MeshStandardMaterial({ map: textSign('지하철', { w: 512, h: 128, bg: '#14522e', fg: '#eafff0', border: '#eafff0', size: 0.7 }), roughness: 0.7 }); sm.emissive.set(0xffffff); sm.emissiveMap = sm.map; sm.emissiveIntensity = 1.1; sm.userData = { tile: 1, baseI: 1.1 }; M.nightEmis.push(sm);
  for (const x of [sx0 - 0.1, sx1 + 0.2]) E.box(M.metal, x, 0, sz0 - 0.2, 0.1, 3.3, 0.1, { c: 0x3a3e40 }); E.box(M.plain, 12.05, 2.55, sz0 - 0.2, 4.0, 0.75, 0.1, { c: 0x14522e }); E.box(sm, 12.05, 2.6, sz0 - 0.14, 2.6, 0.65, 0.02, { fit: true }); E.box(M.greenCross, 12.05, 2.46, sz0 - 0.1, 3.6, 0.05, 0.05);
  for (const L of [0, 2]) { const B2 = col.sets[L].boxes; B2.push([sx0 - 0.2, sz0, sx0, sz1 + 0.1], [sx1, sz0, sx1 + 0.4, sz1 + 0.1]); } col.box(sx0 - 0.2, sz0 - 0.4, sx1 + 0.4, sz0);
  const surf = E.build(scene, { name: 'subway_entry' });
  { const l = new THREE.PointLight(0x40ff90, 14, 9, 1.8); l.position.set(12.05, 2.2, sz0 + 0.8); scene.add(l); PR.nightLight(l, 14); }

  // ---------- station (own collision layer 2)
  const S = new Batch(); S.yOff = UG; col.build = 2;
  const X0 = -30, X1 = 14, Z0 = 20, ZT = 25, Z1 = 36, H = 3.7, cx = (X0 + X1) / 2;
  const conc = M.concrete.clone(); conc.onBeforeCompile = () => {}; conc.customProgramCacheKey = () => 'ugc';
  const floorM = conc.clone(); floorM.roughness = 0.4; floorM.metalness = 0.1; floorM.userData.tile = 2.2;
  const wallM = new THREE.MeshStandardMaterial({ roughness: 0.62, vertexColors: true }); wallM.userData.tile = 4; wallM.color.set(0x9a9a9a);
  { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let s = 5; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    g.fillStyle = '#23261c'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (R() < 0.07) continue; const v = R(), top = y < 3; g.fillStyle = top ? `rgb(${52 + v * 20 | 0},${78 + v * 22 | 0},${52 + v * 16 | 0})` : `rgb(${150 + v * 46 | 0},${150 + v * 40 | 0},${78 + v * 30 | 0})`; g.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); }
    for (let i = 0; i < 70; i++) { const x = R() * 512, y0 = R() * 300, h = 80 + R() * 400, gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, `rgba(18,20,12,${0.3 + R() * 0.45})`); gr.addColorStop(1, 'rgba(18,20,12,0)'); g.fillStyle = gr; g.fillRect(x, y0, 6 + R() * 30, h); }
    for (let i = 0; i < 40; i++) { const x = R() * 512, y = R() * 512, r = 20 + R() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${R() < 0.3 ? '70,40,16' : '10,12,8'},${0.3 + R() * 0.4})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    { const gr = g.createLinearGradient(0, 380, 0, 512); gr.addColorStop(0, 'rgba(8,10,6,0)'); gr.addColorStop(1, 'rgba(8,10,6,0.75)'); g.fillStyle = gr; g.fillRect(0, 380, 512, 132); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; wallM.map = t; wallM.bumpMap = t; wallM.bumpScale = 1.5; }
  // block body under the floor (the sectioned "slice of earth")
  S.box(conc, cx, -3.4, (ZT + Z1) / 2, X1 - X0, 3.3, Z1 - ZT, { c: 0x6a6e70 }); S.box(conc, cx, -3.4, (Z0 + ZT) / 2, X1 - X0 + 16, 2.2, ZT - Z0, { c: 0x5a5e60 });
  S.box(floorM, cx, -0.12, (ZT + Z1) / 2, X1 - X0, 0.12, Z1 - ZT, { c: 0x5a6264 });
  S.box(M.paint, cx, 0.0, ZT + 0.35, X1 - X0, 0.012, 0.22, { c: 0xc9a227 });
  // track bed + rails + tunnel stubs on both ends
  S.box(M.ballast, cx, -1.25, (Z0 + ZT) / 2, X1 - X0 + 16, 0.12, ZT - Z0 - 0.3);
  for (let x = X0 - 8; x < X1 + 8; x += 0.7) S.box(M.wood, x, -1.13, 22.4, 0.24, 0.1, 2.5, { c: 0x4a4038 });
  for (const s of [-0.72, 0.72]) S.box(M.rail, cx, -1.03, 22.4 + s, X1 - X0 + 16, 0.14, 0.07);
  S.box(wallM, cx, -1.2, Z0, X1 - X0 + 16, H + 1.2, 0.4, { c: 0xffffff }); S.box(conc, cx, -1.2, ZT - 0.1, X1 - X0, 1.1, 0.2, { c: 0x70746c });
  for (const [tx, s] of [[X0 - 4, -1], [X1 + 4, 1]]) { S.box(conc, tx, H - 0.6, (Z0 + ZT) / 2, 8, 0.6, ZT - Z0 + 0.4, { c: 0x5a5e60 }); S.box(conc, tx, -1.2, ZT + 0.2, 8, H + 0.6, 0.4, { c: 0x5a5e60 }); S.box(M.rubber, tx - s * 3.9, -1.1, (Z0 + ZT) / 2 + 0.1, 0.1, H + 0.4, ZT - Z0 - 0.5); }
  // walls: far ones full height, near ones cut low
  S.box(wallM, X1, 0, (ZT + Z1) / 2, 0.4, H, Z1 - ZT, { c: 0xffffff }); S.box(wallM, cx, 0, Z1, X1 - X0, 1.0, 0.4, { c: 0xe8e8e8 }); S.box(wallM, X0, 0, (ZT + Z1) / 2, 0.4, 1.0, Z1 - ZT, { c: 0xe8e8e8 });
  S.box(M.plain, cx, 1.7, Z0 + 0.22, X1 - X0, 0.5, 0.03, { c: 0x3a5a48 }); S.box(M.plain, X1 - 0.22, 1.7, (ZT + Z1) / 2, 0.03, 0.5, Z1 - ZT, { c: 0x3a5a48 });
  col.box(X0 - 12, Z0 - 1, X1 + 12, ZT + 0.05); col.box(X1 - 0.2, ZT, X1 + 0.4, Z1 + 2.4); col.box(X0, Z1 - 0.2, 10.2, Z1 + 0.4); col.box(X0 - 0.4, ZT, X0 + 0.2, Z1);
  // peeling posters + station name plates on the far wall
  for (let x = X0 + 3; x < X1 - 2; x += 5.5) { S.box(M.plain, x, 1.2, Z0 + 0.23, 1.5, 1.9, 0.03, { c: pick([0xb8a070, 0x6a8a9a, 0xa85a48, 0xc8c2a8]) }); S.box(M.plain, x + 2.6, 2.5, Z0 + 0.23, 2.2, 0.5, 0.03, { c: 0xe8e4d4 }); }
  // derailed train car in the trench, nose up on the platform edge
  { const m0 = PR.mat4(-6, -0.75, 22.9, 0.06, 0, 0.0, 1, 1, 1).multiply(PR.mat4(0, 0, 0, 0, -0.09, 0));
    const L = (x, y, z, w, h, d, mat, c) => S.boxM(mat, m0.clone().multiply(PR.mat4(x, y + h / 2, z)), w, h, d, { c });
    L(0, 0.5, 0, 19, 2.6, 2.9, M.corrug, 0x8a98a4); L(0, 3.1, 0, 18.6, 0.25, 2.5, M.metal, 0x5a6268); L(0, 0.1, 0, 19.2, 0.4, 2.7, M.rust, 0x3a3a3a); L(0, 1.25, 1.46, 19, 0.3, 0.02, M.plain, 0xa5231a);
    for (let i = 0; i < 9; i++) { L(-8 + i * 2, 1.75, 1.46, 1.3, 0.85, 0.03, P() < 0.25 ? M.cool : M.carGlass, 0xffffff); if (i % 3 === 1) L(-7 + i * 2, 0.6, 1.47, 0.9, 1.9, 0.03, M.metal, 0x6a747c); }
    for (const bx of [-6.5, 6.5]) for (const s of [-0.72, 0.72]) S.cyl(M.metal, -6 + bx, -0.95, 22.9 + s, 0.42, 0.12, { rx: Math.PI / 2, c: 0x2a2a2a, seg: 12 }); }
  // pillars
  for (const px of [-25, -17.5, -10, -2.5]) { S.box(wallM, px, 0, 30.6, 0.75, H, 0.75, { c: 0xffffff }); S.box(conc, px, 0, 30.6, 0.9, 0.35, 0.9, { c: 0x4a4e4a }); S.box(conc, px, H, 30.6, 1.0, 0.2, 1.0, { c: 0x5a5e5a }); col.rect(px, 30.6, 0.8, 0.8); }
  // overhead cable trays between the far wall and the pillars, hanging tube lights
  for (const z of [27.4, 30.6, 33.6]) S.box(M.rubber, cx, H - 0.1, z, X1 - X0, 0.05, 0.08);
  const lamps = [[-22, 28], [-9, 27.6], [4, 28.2], [-15, 33.4], [9.5, 33]];
  for (const [lx, lz] of lamps) { S.box(M.rubber, lx, 2.9, lz, 0.02, 0.8, 0.02); S.box(M.tube, lx, 2.8, lz, 1.5, 0.07, 0.16); }
  // turnstiles + ticket booth + exit stairs
  for (let z = 26.4; z < 35.6; z += 1.05) { S.box(M.metal, 4, 0, z, 1.3, 1.0, 0.3, { c: 0x8a9298 }); S.box(M.red, 4.4, 1.0, z, 0.2, 0.04, 0.2); S.box(M.metal, 4, 0.6, z + 0.5, 0.06, 0.06, 0.7, { c: 0xb8b8b0 }); col.rect(4, z, 1.3, 0.16); }
  S.box(M.metal, 7.6, 0, 26.6, 2.8, 0.9, 2.4, { c: 0x5a646a }); S.box(M.glass, 7.6, 0.9, 26.6, 2.8, 1.5, 2.4); S.box(M.metal, 7.6, 2.4, 26.6, 3.0, 0.14, 2.6, { c: 0x4a5258 }); S.box(M.cool, 7.6, 2.3, 26.6, 1.6, 0.05, 0.3); col.rect(7.6, 26.6, 2.8, 2.4);

  S.box(M.metal, 10.2, 0, 32.9, 0.06, 1.0, 5.8, { c: 0xc8a820 }); col.box(10.1, 30, 10.3, 38.3);
  S.box(M.greenCross, 12, 2.9, 29.6, 1.2, 0.3, 0.06);
  // benches, vending, bins, signs, litter
  for (const bx of [-21, -13.5, -6]) PR.bench(S, bx, 35.3, Math.PI);
  PR.vending(S, -27.6, 26.2, 0.3, M.sVend); PR.vending(S, 12.9, 27.8, -Math.PI / 2, M.sVend2); PR.barrel(S, -1, 35.2, 0x3a3a3a); PR.barrel(S, -18.6, 26.1, 0x6a6a62, true); PR.boxPile(S, 0.4, 26.4, 4, 0.5); PR.trashBags(S, -12, 26.3, 3); PR.crate(S, 9.2, 35);
  PR.barrier(S, -19.5, 31.6, 0.4); PR.cone(S, -18, 33.4); PR.cone(S, -20.8, 29.6);
  for (let i = 0; i < 230; i++) S.box(M.plain, rr(X0 + 0.6, X1 - 0.6), 0.0, rr(ZT + 0.5, Z1 - 0.5), rr(0.1, 0.34), rr(0.006, 0.06), rr(0.1, 0.3), { ry: P() * 6, c: pick([0xd8d4c4, 0x9a968a, 0x3a3a3a, 0xb3221a, 0x6a7a52, 0xc8c0a0, 0x2a2e33]) });
  for (let i = 0; i < 26; i++) S.box(wallM, rr(X0 + 1, X1 - 1), 0.0, rr(ZT + 0.6, Z1 - 0.6), rr(0.2, 0.6), 0.03, rr(0.2, 0.5), { ry: P() * 6, c: 0xa8b070 });
  // flooded west end
  const water = new THREE.Mesh(new THREE.PlaneGeometry(11, Z1 - ZT - 0.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x050c0b, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.88 })); water.position.set(X0 + 5.6, UG + 0.07, (ZT + Z1) / 2); water.receiveShadow = true;
  // the stairs + stairwell shaft are always there: they are what you see from the surface
  const T = new Batch(); T.yOff = UG;
  for (let i = 0; i < 17; i++) T.box(conc, 12.05, 0, 30 + (i + 0.5) * 0.48, 3.5, (i + 1) * 0.28, 0.5, { c: i % 2 ? 0x8a8e88 : 0x7c807a });
  T.box(wallM, 13.98, 0, 34.1, 0.3, 4.76, 8.4); T.box(wallM, 10.12, 0, 37.15, 0.3, 4.76, 2.3); T.box(conc, 12.05, 3.7, 29.86, 3.9, 1.06, 0.28, { c: 0x6a6e68 });
  T.build(scene, { name: 'subway_stairs' }); { const l = new THREE.PointLight(0x58ffa0, 9, 11, 1.6); l.position.set(12, UG + 2.6, 32.5); scene.add(l); }
  const group = new THREE.Group(); group.add(water);
  for (const [px, pz, pr] of [[-12, 29, 2.4], [-5, 33.5, 1.8], [1.5, 28.6, 1.5], [-17, 34, 2.0], [8, 31.8, 1.3]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(pr, 14).rotateX(-Math.PI / 2), water.material); m.scale.z = 0.6; m.rotation.y = px; m.position.set(px, UG + 0.012, pz); group.add(m); } S.build(group, { name: 'subway' }); scene.add(group); col.build = 0;
  // lights: cold tubes, green emergency, red tunnel warning (always on down here)
  const pl = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(x, UG + y, z); group.add(l); return l; };
  for (const [lx, lz] of lamps) pl(lx, 2.6, lz, 0xdcecff, 11, 15);
  for (const [gx, gz] of [[-28.8, 31], [-2.5, 34.6], [13.2, 30.2]]) { const b = new Batch(); b.yOff = UG; b.box(M.greenCross, gx, 2.1, gz, 0.5, 0.22, 0.1); b.build(group); pl(gx, 1.9, gz, 0x30ff80, 5, 8); }
  { const b = new Batch(); b.yOff = UG; b.box(M.red, X1 + 0.3, 2.9, 22.4, 0.3, 0.3, 0.3); b.box(M.red, X0 - 0.3, 2.9, 22.4, 0.3, 0.3, 0.3); b.build(group); pl(X1 - 1, 2.6, 22.6, 0xff2010, 10, 13); pl(X0 + 1, 2.6, 22.6, 0xff2010, 7, 11); }
  group.traverse((o) => { if (o.isMesh && o.material.userData.baseI) o.material = Object.assign(o.material.clone(), { emissiveIntensity: o.material.userData.baseI * 0.17 }); });
  group.visible = false;
  world.subway = { group, surf, stair: { x0: 10.3, x1: 13.8, z0: 30, z1: 38.16, H: 4.76 } };
  world.spawn.push([-4, 29, 'z2', 2], [-7, 32.5, 'z1', 2], [-13, 28.5, 'z2', 2], [-16, 33, 'z2', 2], [-22, 29.5, 'z1', 2], [-1, 34, 'z2', 2], [-9.5, 34.6, 'z8', 2], [-24.5, 33.5, 'z8', 2]);
  world.interact.push({ x: 7.6, z: 28.4, r: 1.6, floor: 2, label: '매표소 수색', pBat: 0.5 }, { x: -27.2, z: 27.2, r: 1.6, floor: 2, label: '자판기 수색' });
}
