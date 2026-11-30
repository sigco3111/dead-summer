// Equipment: item definitions (model parts + small stats), equip logic
import * as THREE from 'three';
import { G, pt, mk, refreshSilhouette } from './entities.js';

export const SLOTS = ['HEAD', 'FACE', 'BODY', 'VEST', 'BACK', 'LEGS', 'FEET', 'WEAPON'];
const H = Math.PI / 2;
// build(g, h): g = slot group (head-local for HEAD/FACE, torso-local for BODY/VEST/BACK)
export const ITEMS = {
  cap: { slot: 'HEAD', name: '빨간 야구모자', armor: 0, weight: 0.1, noise: 0, build(g) {
    const r = mk(0xc23a2a, 0.8), d = mk(0x8f2a1f, 0.8), s = new THREE.Group(); s.scale.setScalar(0.85); g.add(s); g = s;
    pt(g, G.dome, r, 0, 0.025, -0.008, 0.112, 0.088, 0.128); pt(g, G.box, d, 0, 0.03, 0.15, 0.165, 0.016, 0.13, 0.12); pt(g, G.sph, d, 0, 0.112, -0.008, 0.016, 0.01, 0.016); } },
  helmet: { slot: 'HEAD', name: '오토바이 헬멧', armor: 7, weight: 1.4, noise: 0, drop: -1.72, build(g) {
    const s = mk(0x18181c, 0.22, 0.4);
    pt(g, G.sph, s, 0, 0.02, 0, 0.15, 0.155, 0.16); pt(g, G.box, mk(0x2e4a66, 0.1, 0.7), 0, 0.01, 0.135, 0.2, 0.085, 0.04); pt(g, G.box, s, 0, -0.09, 0.09, 0.2, 0.08, 0.13);
    pt(g, G.box, mk(0xe8e4d8, 0.4), 0, 0.165, -0.01, 0.035, 0.02, 0.26); pt(g, G.box, mk(0xc23a2a, 0.4), 0.05, 0.155, -0.01, 0.02, 0.02, 0.24); } },
  noface: { slot: 'FACE', name: '—', armor: 0, weight: 0, noise: 0, build() {} },
  gasmask: { slot: 'FACE', name: '방독면', armor: 1, weight: 0.6, noise: 0, drop: -1.62, build(g) {
    const r = mk(0x202327, 0.6), f = mk(0x6a6e6a, 0.5, 0.5);
    pt(g, G.box, r, 0, -0.035, 0.1, 0.14, 0.13, 0.07); pt(g, G.box, r, 0, 0.0, 0, 0.225, 0.04, 0.24);
    for (const s of [-1, 1]) { pt(g, G.cyl, mk(0x2a4a4a, 0.1, 0.6), s * 0.04, 0.005, 0.137, 0.03, 0.02, 0.03, H); pt(g, G.cyl, f, s * 0.075, -0.085, 0.12, 0.042, 0.06, 0.042, H, 0, s * 0.5); } } },
  tee: { slot: 'BODY', name: '회색 티셔츠', armor: 0, weight: 0.2, noise: 0, shirt: 0x8a8d8c, long: false, build() {} },
  camo: { slot: 'BODY', name: '사냥용 위장 재킷', armor: 2, weight: 1.2, noise: -2, shirt: 0x5c6238, long: true, drop: -1.0, flat: true, build(g) {
    const a = mk(0x3a4224), b = mk(0x7c7650), c = mk(0x5c6238);
    pt(g, G.box, c, 0, 0.3, 0, 0.44, 0.48, 0.25);
    const q = [[-0.1, 0.42, 1], [0.12, 0.3, 1], [-0.05, 0.16, 1], [0.1, 0.46, -1], [-0.12, 0.26, -1], [0.04, 0.14, -1], [0.15, 0.2, 1], [-0.16, 0.36, -1]];
    q.forEach(([x, y, s], i) => pt(g, G.box, i % 2 ? a : b, x, y, s * 0.126, 0.1 + (i % 3) * 0.03, 0.08, 0.008, 0, 0, i));
    pt(g, G.box, a, 0, 0.56, -0.02, 0.2, 0.06, 0.2); } },
  carrier: { slot: 'VEST', name: '올리브 방탄 조끼', armor: 8, weight: 3.2, noise: 1, build(g) {
    const o = mk(0x5d6638, 0.9), d = mk(0x474e2c, 0.9);
    pt(g, G.box, o, 0, 0.36, 0.125, 0.34, 0.34, 0.06); pt(g, G.box, o, 0, 0.36, -0.125, 0.34, 0.36, 0.06); pt(g, G.box, d, 0, 0.22, 0, 0.445, 0.13, 0.255);
    for (const s of [-1, 1]) pt(g, G.box, d, s * 0.13, 0.555, 0, 0.075, 0.035, 0.3);
    for (const x of [-0.115, 0, 0.115]) pt(g, G.box, d, x, 0.2, 0.175, 0.095, 0.13, 0.06); pt(g, G.box, mk(0x25272a), -0.12, 0.44, 0.165, 0.07, 0.12, 0.04); pt(g, G.box, o, 0.02, 0.4, 0.158, 0.16, 0.05, 0.01); } },
  hivis: { slot: 'VEST', name: '형광 안전 조끼', armor: 1, weight: 0.3, noise: 0, drop: -1.0, flat: true, build(g) {
    const y = mk(0xd4f02a, 0.8, 0, 0.35), s = mk(0xd8dcdc, 0.3, 0.6, 0.5);
    pt(g, G.box, y, 0, 0.32, 0, 0.445, 0.5, 0.255);
    for (const yy of [0.2, 0.36]) pt(g, G.box, s, 0, yy, 0, 0.452, 0.045, 0.262); for (const x of [-0.12, 0.12]) pt(g, G.box, s, x, 0.43, 0, 0.045, 0.28, 0.262); } },
  riot: { slot: 'VEST', name: '경찰 방진 조끼', armor: 14, weight: 4.5, noise: 2, drop: -1.0, flat: true, build(g) {
    const k = mk(0x15171b, 0.7), w = mk(0xe8e8e4, 0.6, 0, 0.25);
    pt(g, G.box, k, 0, 0.34, 0, 0.47, 0.46, 0.31); pt(g, G.box, k, 0, 0.06, 0.11, 0.26, 0.14, 0.06); pt(g, G.box, k, 0, 0.59, -0.06, 0.22, 0.09, 0.16);
    for (const s of [-1, 1]) pt(g, G.sph, k, s * 0.3, 0.54, 0, 0.1, 0.07, 0.12);
    pt(g, G.box, w, 0, 0.45, 0.158, 0.26, 0.06, 0.01); pt(g, G.box, w, 0, 0.45, -0.158, 0.3, 0.07, 0.01); for (const x of [-0.13, 0, 0.13]) pt(g, G.box, mk(0x22252a), x, 0.25, 0.17, 0.1, 0.14, 0.05); } },
  pack: { slot: 'BACK', name: '초록 배낭', armor: 0, weight: 1.5, noise: 0, cap: 28, build(g, h) {
    const gr = mk(0x2f4a34, 0.9), dk = mk(0x243828, 0.9);
    pt(g, G.box, gr, 0, 0.33, -0.25, 0.34, 0.44, 0.2); pt(g, G.box, dk, 0, 0.2, -0.365, 0.26, 0.2, 0.06); pt(g, G.box, dk, 0, 0.54, -0.25, 0.35, 0.06, 0.22);
    pt(g, G.cyl, mk(0x5a6a7c, 0.9), 0, 0.64, -0.25, 0.075, 0.42, 0.075, 0, 0, H); for (const x of [-0.13, 0.13]) pt(g, G.box, mk(0x1a1a1a), x, 0.64, -0.25, 0.03, 0.16, 0.16);
    pt(g, G.box, mk(0xf2e63a, 0.4, 0, 0.9), 0, 0.4, -0.353, 0.24, 0.035, 0.008);
    for (const s of [-1, 1]) pt(g, G.box, dk, s * 0.12, 0.42, 0.0, 0.05, 0.3, 0.28);
    h.backBar = pt(g, G.cyl, mk(0xb5281e, 0.45, 0.5), 0.19, 0.36, -0.27, 0.018, 0.78, 0.018, 0, 0, 0.25); h.backBar.visible = false; } },
  hiking: { slot: 'BACK', name: '등산 배낭 60L', armor: 0, weight: 2.4, noise: 1, cap: 40, drop: -1.0, flat: true, build(g, h) {
    const or = mk(0xcf6a2c, 0.85), dk = mk(0x2a3038, 0.9);
    pt(g, G.box, or, 0, 0.4, -0.28, 0.38, 0.62, 0.25); pt(g, G.box, dk, 0, 0.3, -0.415, 0.3, 0.3, 0.05); pt(g, G.box, dk, 0, 0.74, -0.27, 0.36, 0.1, 0.27);
    pt(g, G.cyl, mk(0x3a4a2a, 0.9), 0, 0.06, -0.3, 0.09, 0.4, 0.09, 0, 0, H); pt(g, G.cyl, mk(0x2a7ac0, 0.3, 0.3), 0.215, 0.26, -0.27, 0.04, 0.22, 0.04);
    pt(g, G.box, mk(0xf2e63a, 0.4, 0, 0.9), 0, 0.56, -0.408, 0.26, 0.035, 0.008); for (const s of [-1, 1]) pt(g, G.box, dk, s * 0.12, 0.42, 0.0, 0.05, 0.3, 0.28);
    h.backBar = pt(g, G.cyl, mk(0xb5281e, 0.45, 0.5), -0.215, 0.4, -0.28, 0.018, 0.78, 0.018); h.backBar.visible = false; } },
  cargo: { slot: 'LEGS', name: '황갈색 카고 바지 + 무릎 보호대', armor: 1, weight: 0.6, noise: 0 },
  boots: { slot: 'FEET', name: '낡은 갈색 부츠', armor: 1, weight: 1.1, noise: 0 },
  crowbar: { slot: 'WEAPON', name: '쇠지렛대', armor: 0, weight: 1.8, noise: 0 },
};
export const DEFAULTS = { HEAD: 'cap', FACE: 'noface', BODY: 'tee', VEST: 'carrier', BACK: 'pack', LEGS: 'cargo', FEET: 'boots', WEAPON: 'crowbar' };

export function equip(h, slot, id) {
  const it = ITEMS[id], g = h.slots[slot]; h.gear ??= {}; h.gear[slot] = id;
  if (g) { for (const c of [...g.children]) g.remove(c); it.build?.(g, h); }
  if (slot === 'BODY') { h.mat.shirt.color.set(it.shirt); h.mat.fore.color.copy(it.long ? h.mat.shirt.color : h.mat.skin.color); if (id !== 'tee') for (const c of [...g.children].slice(0, 1)) g.remove(c); }
  if (slot === 'HEAD' && h.hairMesh) h.hairMesh.visible = !!it.hair;
  if (h.sil) refreshSilhouette(h);
}
export function dressDefault(h) { for (const s of SLOTS) equip(h, s, DEFAULTS[s]); }
export function gearStats(gear, extra = 0) {
  let armor = 0, weight = 13.5, noise = 0, cap = 28;
  for (const s of SLOTS) { const it = ITEMS[gear[s]]; if (!it) continue; armor += it.armor; weight += it.weight; noise += it.noise; if (it.cap) cap = it.cap; }
  return { armor, weight: Math.round((weight + extra) * 10) / 10, noise, cap };
}
// world pickup model: the item's own geometry laid on the ground
export function pickupMesh(id) {
  const it = ITEMS[id], g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  it.build(inner, {});
  if (it.flat) { inner.rotation.x = -H; inner.position.set(0, 0.16, 0.35); } else inner.position.y = it.drop + 1.72 + 0.12;
  if (id === 'helmet') inner.position.y = 0.16; if (id === 'gasmask') inner.position.y = 0.12;
  return g;
}
