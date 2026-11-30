// Procedural canvas textures + shared materials
import * as THREE from 'three';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const N = 256;
function buildNoise(seed) {
  const r = mulberry(seed), out = new Float32Array(N * N);
  let amp = 1, tot = 0;
  for (const P of [4, 8, 16, 32, 64, 128]) {
    const g = new Float32Array(P * P);
    for (let i = 0; i < P * P; i++) g[i] = r();
    const cell = N / P;
    for (let y = 0; y < N; y++) {
      const fy = y / cell, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      const ya = (y0 % P) * P, yb = ((y0 + 1) % P) * P;
      for (let x = 0; x < N; x++) {
        const fx = x / cell, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % P, xb = (x0 + 1) % P;
        out[y * N + x] += ((g[ya + xa] * (1 - sx) + g[ya + xb] * sx) * (1 - sy) + (g[yb + xa] * (1 - sx) + g[yb + xb] * sx) * sy) * amp;
      }
    }
    tot += amp; amp *= 0.55;
  }
  let mn = 1, mx = 0;
  for (let i = 0; i < N * N; i++) { out[i] /= tot; mn = Math.min(mn, out[i]); mx = Math.max(mx, out[i]); }
  for (let i = 0; i < N * N; i++) out[i] = (out[i] - mn) / (mx - mn);
  return out;
}
const NA = buildNoise(11), NB = buildNoise(47);
const R = mulberry(2024);

function canvas(S, H) {
  const c = document.createElement('canvas'); c.width = S; c.height = H || S;
  return [c, c.getContext('2d')];
}
function toTex(c, clamp) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// multiply canvas by noise: lo..hi range, per-pixel grain, noise frequency k (integer)
function grime(g, S, { lo = 0.75, hi = 1.1, grain = 0.06, k = 2, k2 = 8, streak = 0, A = NA } = {}) {
  const im = g.getImageData(0, 0, S, S), d = im.data, f = N / S;
  let i = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n1 = A[(((y * f * k) | 0) & 255) * N + (((x * f * k) | 0) & 255)];
    const n2 = NB[(((y * f * k2) | 0) & 255) * N + (((x * f * k2) | 0) & 255)];
    let n = n1 * 0.7 + n2 * 0.3;
    if (streak) { const s = NB[(((y * f * 0.5) | 0) & 255) * N + (((x * f * 16) | 0) & 255)]; n = n * (1 - streak) + s * streak; }
    const m = lo + (hi - lo) * n + (R() - 0.5) * grain;
    d[i] = Math.min(255, d[i] * m); d[i + 1] = Math.min(255, d[i + 1] * m); d[i + 2] = Math.min(255, d[i + 2] * m);
    i += 4;
  }
  g.putImageData(im, 0, 0);
}
function cracks(g, S, n, col, w = 1.2, len = 60) {
  g.strokeStyle = col; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = R() * S, y = R() * S, a = R() * 6.28;
    g.lineWidth = w * (0.5 + R());
    g.beginPath(); g.moveTo(x, y);
    const L = len * (0.4 + R());
    for (let s = 0; s < L; s += 5) {
      a += (R() - 0.5) * 0.9; x += Math.cos(a) * 5; y += Math.sin(a) * 5; g.lineTo(x, y);
      if (R() < 0.06) { g.stroke(); g.beginPath(); g.moveTo(x, y); a += (R() - 0.5) * 2; }
    }
    g.stroke();
  }
}
function blotches(g, S, n, rgb, aMax, rMin, rMax) {
  for (let i = 0; i < n; i++) {
    const x = R() * S, y = R() * S, r = rMin + R() * (rMax - rMin);
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${rgb},${aMax * (0.4 + R() * 0.6)})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
function speck(g, S, n, cols, sMin, sMax, a = 1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[(R() * cols.length) | 0]; g.globalAlpha = a * (0.4 + R() * 0.6);
    const s = sMin + R() * (sMax - sMin);
    g.beginPath(); g.ellipse(R() * S, R() * S, s, s * (0.5 + R() * 0.5), R() * 3.14, 0, 6.28); g.fill();
  }
  g.globalAlpha = 1;
}

export const T = {};
export const M = {};
export const wetU = {
  uWet: { value: 0 }, uNoise: { value: null }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
  uMoonCol: { value: new THREE.Color(0, 0, 0) }, uSkyCol: { value: new THREE.Color(0, 0, 0) }, uTime: { value: 0 }, uStars: { value: 0 },
};

function wettable(mat, puddle = 1) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wetU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uWet; uniform sampler2D uNoise; uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform vec3 uSkyCol; uniform float uTime; uniform float uStars;
        float pud;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float pn = texture2D(uNoise, vWPos.xz*0.021).r*0.6 + texture2D(uNoise, vWPos.xz*0.083+vec2(0.37,0.11)).r*0.4;
        pud = smoothstep(0.48,0.53,pn) * smoothstep(0.15,0.75,uWet) * ${puddle.toFixed(2)};
        float dmp = smoothstep(0.38,0.6,pn);
        roughnessFactor = mix(roughnessFactor, mix(0.56,0.38,dmp), uWet*0.85);
        roughnessFactor = mix(roughnessFactor, 0.3, pud);
        diffuseColor.rgb *= mix(1.0, mix(0.72,0.5,dmp), uWet) * mix(1.0,0.45,pud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 rp = vWPos.xz*3.0; vec2 cell = floor(rp); vec2 fp = fract(rp)-0.5;
          float h = fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
          float ph = fract(uTime*1.3 + h*7.0); float rr = length(fp);
          float ring = sin((rr - ph*0.5)*40.0) * smoothstep(0.08,0.0,abs(rr-ph*0.5)) * (1.0-ph);
          vec3 flat_n = normalize(nonPerturbedNormal + vec3(fp*ring*0.25*uStars, 0.0));
          normal = normalize(mix(normal, flat_n, pud));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 vd = normalize(vViewPosition);
          vec3 rW = normalize((vec4(reflect(-vd, normal),0.0)*viewMatrix).xyz);
          float fres = 0.25 + 0.75*pow(1.0 - max(dot(vd, normal),0.0), 4.0);
          float md = max(dot(rW, uMoonDir),0.0);
          vec3 sky = uSkyCol*(0.55+0.45*rW.y);
          float disc = smoothstep(0.99955,0.99966,md); vec2 mc = rW.xz*9.0; float mare = 0.55 + 0.6*texture2D(uNoise, mc).r;
          sky += uMoonCol*(disc*1.5*mare + pow(md,2600.0)*0.06);
          totalEmissiveRadiance += sky * pud * fres;
        }`);
  };
  mat.customProgramCacheKey = () => 'wet' + puddle;
  return mat;
}

function std(map, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: o.r ?? 0.9, metalness: o.m ?? 0, vertexColors: true });
  if (o.bump) { m.bumpMap = map; m.bumpScale = o.bump; }
  m.userData.tile = o.tile ?? 2;
  if (o.wet !== undefined) wettable(m, o.wet);
  return m;
}
export function emis(color, intensity, base = 0x111111) {
  const m = new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });
  m.userData.tile = 1; m.userData.baseI = intensity;
  return m;
}

export function textSign(text, { w = 512, h = 128, bg = '#b01818', fg = '#f4efe0', font = 'Bebas Neue', size = 0.72, border = '#f4efe0', dirt = 0.5, sub } = {}) {
  const [c, g] = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = h * 0.05; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${h * size}px "${font}", "Black Han Sans", "Noto Sans KR", Impact, sans-serif`;
  g.fillText(text, w / 2, h * (sub ? 0.42 : 0.54), w * 0.9);
  if (sub) { g.font = `${h * 0.22}px "${font}", "Black Han Sans", "Noto Sans KR", Impact, sans-serif`; g.fillText(sub, w / 2, h * 0.82, w * 0.9); }
  // dirt
  for (let i = 0; i < 60 * dirt; i++) {
    g.fillStyle = `rgba(20,14,8,${0.05 + R() * 0.12})`;
    const x = R() * w; g.fillRect(x, 0, 2 + R() * 6, h * (0.2 + R() * 0.8));
  }
  return toTex(c, true);
}

export function buildMaterials() {
  let c, g;
  // ---------- asphalt ----------
  [c, g] = canvas(1024);
  g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '20,20,22' : '110,108,104'},${0.08 + R() * 0.12})`; g.fillRect(R() * 1024, R() * 1024, 60 + R() * 260, 40 + R() * 200); }
  speck(g, 1024, 9000, ['#77777a', '#2a2a2c', '#8a8780', '#1c1c1e'], 0.5, 1.6, 0.7);
  blotches(g, 1024, 26, '14,13,12', 0.5, 20, 110);
  blotches(g, 1024, 14, '150,140,120', 0.16, 30, 140);
  cracks(g, 1024, 34, 'rgba(8,8,9,0.85)', 1.6, 160);
  cracks(g, 1024, 30, 'rgba(8,8,9,0.5)', 0.8, 70);
  grime(g, 1024, { lo: 0.6, hi: 1.12, grain: 0.22, k: 2, k2: 16 });
  T.asphalt = toTex(c); M.asphalt = std(T.asphalt, { r: 0.92, bump: 1.6, tile: 12, wet: 1 });
  // ---------- concrete ----------
  [c, g] = canvas(512);
  g.fillStyle = '#9a968c'; g.fillRect(0, 0, 512, 512);
  speck(g, 512, 2500, ['#b5b0a4', '#6f6b63', '#84807a'], 0.5, 1.4, 0.5);
  blotches(g, 512, 16, '40,36,30', 0.35, 14, 70);
  blotches(g, 512, 6, '90,60,30', 0.2, 20, 60);
  cracks(g, 512, 10, 'rgba(25,24,22,0.8)', 1.2, 110);
  g.strokeStyle = 'rgba(30,28,26,0.85)'; g.lineWidth = 3;
  for (const p of [1, 257]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
  grime(g, 512, { lo: 0.68, hi: 1.1, grain: 0.12 });
  T.concrete = toTex(c); M.concrete = std(T.concrete, { r: 0.9, bump: 1.2, tile: 6, wet: 0.8 });
  // ---------- dirt (tan yard ground) ----------
  [c, g] = canvas(512);
  g.fillStyle = '#8f7a59'; g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 30, '70,56,36', 0.3, 20, 90);
  blotches(g, 512, 20, '170,150,112', 0.25, 20, 90);
  speck(g, 512, 5000, ['#a8946e', '#5e5038', '#b9a988', '#746448'], 0.5, 1.8, 0.6);
  grime(g, 512, { lo: 0.72, hi: 1.12, grain: 0.14, k: 3 });
  T.dirt = toTex(c); M.dirt = std(T.dirt, { r: 0.97, bump: 1.4, tile: 8, wet: 1 });
  // ---------- ballast ----------
  [c, g] = canvas(512);
  g.fillStyle = '#5d5953'; g.fillRect(0, 0, 512, 512);
  speck(g, 512, 9000, ['#8c877d', '#3d3a36', '#a09a8c', '#6b655c', '#7a6a55', '#2b2926'], 1.5, 4.2, 0.95);
  grime(g, 512, { lo: 0.7, hi: 1.1, grain: 0.1, k: 4 });
  T.ballast = toTex(c); M.ballast = std(T.ballast, { r: 0.95, bump: 2.5, tile: 3, wet: 0.2 });
  // ---------- grass ground ----------
  [c, g] = canvas(512);
  g.fillStyle = '#4d5a2b'; g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 40, '98,84,48', 0.4, 16, 80);
  blotches(g, 512, 40, '52,78,30', 0.4, 16, 80);
  for (let i = 0; i < 9000; i++) {
    g.strokeStyle = ['#63742f', '#3c4a20', '#7c8440', '#55662a', '#8a7e45'][(R() * 5) | 0]; g.globalAlpha = 0.6; g.lineWidth = 1;
    const x = R() * 512, y = R() * 512, a = R() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke();
  }
  g.globalAlpha = 1;
  grime(g, 512, { lo: 0.62, hi: 1.12, grain: 0.14, k: 3 });
  T.grass = toTex(c); M.grass = std(T.grass, { r: 0.98, bump: 1.2, tile: 9, wet: 0.35 });
  // ---------- field soil under wheat ----------
  [c, g] = canvas(512);
  g.fillStyle = '#9a7a2c'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    g.strokeStyle = ['#c9a23c', '#8a6a22', '#d9b650', '#6f571f', '#b8922f'][(R() * 5) | 0]; g.globalAlpha = 0.7; g.lineWidth = 1.2;
    const x = R() * 512, y = R() * 512, a = -1.57 + (R() - 0.5) * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke();
  }
  g.globalAlpha = 1;
  grime(g, 512, { lo: 0.6, hi: 1.05, grain: 0.14, k: 3 });
  T.soil = toTex(c); M.soil = std(T.soil, { r: 1, tile: 6 });
  // ---------- brick ----------
  [c, g] = canvas(512);
  g.fillStyle = '#3c3632'; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 32; row++) for (let i = -1; i < 10; i++) {
    const x = i * 51.2 + (row % 2) * 25.6, y = row * 16;
    const v = R(); g.fillStyle = `rgb(${120 + v * 50 | 0},${58 + v * 26 | 0},${42 + v * 18 | 0})`;
    if (R() < 0.08) g.fillStyle = '#5a3a30';
    g.fillRect(x + 1.5, y + 1.5, 48.5, 13);
  }
  blotches(g, 512, 14, '20,16,14', 0.4, 20, 90);
  blotches(g, 512, 8, '200,190,170', 0.15, 20, 70);
  grime(g, 512, { lo: 0.6, hi: 1.1, grain: 0.14, streak: 0.3 });
  T.brick = toTex(c); M.brick = std(T.brick, { r: 0.92, bump: 2.2, tile: 2.4 });
  // ---------- plaster (tintable) ----------
  [c, g] = canvas(512);
  g.fillStyle = '#ece8de'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { // vertical grime streaks
    const x = R() * 512, w = 2 + R() * 14, h = 60 + R() * 380, y0 = R() < 0.6 ? 0 : R() * 300;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, `rgba(50,44,34,${0.12 + R() * 0.2})`); gr.addColorStop(1, 'rgba(50,44,34,0)');
    g.fillStyle = gr; g.fillRect(x, y0, w, h);
  }
  blotches(g, 512, 16, '60,52,40', 0.25, 14, 80);
  blotches(g, 512, 6, '70,90,50', 0.2, 20, 70);
  cracks(g, 512, 8, 'rgba(40,36,30,0.6)', 1, 100);
  { const gr = g.createLinearGradient(0, 400, 0, 512); gr.addColorStop(0, 'rgba(40,34,26,0)'); gr.addColorStop(1, 'rgba(40,34,26,0.35)'); g.fillStyle = gr; g.fillRect(0, 400, 512, 112); }
  grime(g, 512, { lo: 0.74, hi: 1.06, grain: 0.07 });
  T.plaster = toTex(c); M.plaster = std(T.plaster, { r: 0.9, bump: 0.6, tile: 4 });
  // ---------- checker floor tiles ----------
  [c, g] = canvas(512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = (x + y) % 2 ? '#d9cfb4' : '#a89872'; g.fillRect(x * 128, y * 128, 128, 128);
    g.strokeStyle = 'rgba(40,34,26,0.8)'; g.lineWidth = 2.5; g.strokeRect(x * 128, y * 128, 128, 128);
  }
  blotches(g, 512, 22, '40,30,20', 0.35, 10, 60);
  cracks(g, 512, 6, 'rgba(30,26,20,0.6)', 1, 60);
  grime(g, 512, { lo: 0.66, hi: 1.08, grain: 0.08 });
  T.tiles = toTex(c); M.tiles = std(T.tiles, { r: 0.55, bump: 0.5, tile: 2 });
  // ---------- wood planks ----------
  [c, g] = canvas(512);
  for (let p = 0; p < 8; p++) {
    const v = R(); g.fillStyle = `rgb(${128 + v * 40 | 0},${98 + v * 30 | 0},${62 + v * 22 | 0})`; g.fillRect(0, p * 64, 512, 64);
    for (let i = 0; i < 50; i++) { g.strokeStyle = `rgba(50,34,18,${0.1 + R() * 0.25})`; g.lineWidth = 1; const y = p * 64 + R() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (R() - 0.5) * 8, 340, y + (R() - 0.5) * 8, 512, y); g.stroke(); }
    g.fillStyle = 'rgba(20,14,8,0.9)'; g.fillRect(0, p * 64, 512, 2.5);
    const sx = R() * 512; g.fillRect(sx, p * 64, 2, 64);
  }
  blotches(g, 512, 10, '30,22,14', 0.3, 20, 80);
  grime(g, 512, { lo: 0.7, hi: 1.08, grain: 0.08 });
  T.wood = toTex(c); M.wood = std(T.wood, { r: 0.85, bump: 1, tile: 2 });
  // ---------- corrugated metal ----------
  [c, g] = canvas(256);
  { const im = g.createImageData(256, 256), d = im.data; let i = 0;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = 150 + 70 * Math.sin(x / 256 * Math.PI * 2 * 12); d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255; i += 4; }
    g.putImageData(im, 0, 0); }
  for (let i = 0; i < 60; i++) { const x = R() * 256, y0 = R() * 200, h = 30 + R() * 200; const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, `rgba(120,62,24,${0.2 + R() * 0.4})`); gr.addColorStop(1, 'rgba(120,62,24,0)'); g.fillStyle = gr; g.fillRect(x, y0, 2 + R() * 9, h); }
  g.fillStyle = 'rgba(20,18,16,0.7)'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 128, 256, 2);
  blotches(g, 256, 8, '110,60,26', 0.3, 10, 40);
  grime(g, 256, { lo: 0.72, hi: 1.05, grain: 0.06 });
  T.corrug = toTex(c); M.corrug = std(T.corrug, { r: 0.6, m: 0.35, bump: 2.5, tile: 2.4 });
  // ---------- roof tar ----------
  [c, g] = canvas(512);
  g.fillStyle = '#8b8e96'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '25,26,30' : '120,122,128'},${0.15 + R() * 0.15})`; g.fillRect(R() * 512, R() * 512, 60 + R() * 200, 40 + R() * 120); }
  g.strokeStyle = 'rgba(18,18,20,0.8)'; g.lineWidth = 3; for (let p = 0; p < 512; p += 128) { g.beginPath(); g.moveTo(p + 1, 0); g.lineTo(p + 1, 512); g.stroke(); }
  speck(g, 512, 3000, ['#73757c', '#2e2f33', '#8a8880'], 0.6, 1.8, 0.6);
  blotches(g, 512, 22, '16,16,18', 0.45, 14, 80);
  blotches(g, 512, 8, '90,70,40', 0.25, 20, 60);
  grime(g, 512, { lo: 0.6, hi: 1.12, grain: 0.14 });
  T.roof = toTex(c); M.roof = std(T.roof, { r: 0.85, bump: 1.2, tile: 6 });
  // ---------- plain tintable ----------
  [c, g] = canvas(256);
  g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, 256, 256);
  blotches(g, 256, 10, '60,50,40', 0.14, 10, 60);
  cracks(g, 256, 6, 'rgba(60,54,46,0.25)', 0.8, 60);
  grime(g, 256, { lo: 0.8, hi: 1.04, grain: 0.05 });
  T.plain = toTex(c);
  M.plain = std(T.plain, { r: 0.8, tile: 2 });
  M.metal = std(T.plain, { r: 0.42, m: 0.7, tile: 2 });
  M.gloss = std(T.plain, { r: 0.3, m: 0.1, tile: 2 });
  M.paint = wettable(std(T.plain, { r: 0.85, tile: 2 }), 1); // road markings
  M.paint.polygonOffset = true; M.paint.polygonOffsetFactor = -2; M.paint.polygonOffsetUnits = -2;
  // ---------- car paint (rust + dust) ----------
  [c, g] = canvas(256);
  g.fillStyle = '#eeeeec'; g.fillRect(0, 0, 256, 256);
  blotches(g, 256, 9, '110,58,24', 0.38, 5, 26);
  blotches(g, 256, 16, '70,62,50', 0.3, 14, 60);
  speck(g, 256, 500, ['#6e3a18', '#3a2a1e'], 0.5, 2, 0.6);
  grime(g, 256, { lo: 0.7, hi: 1.05, grain: 0.06 });
  T.car = toTex(c); M.car = std(T.car, { r: 0.38, m: 0.35, tile: 2.2 });
  // ---------- rust ----------
  [c, g] = canvas(256);
  g.fillStyle = '#7a4a26'; g.fillRect(0, 0, 256, 256);
  blotches(g, 256, 30, '50,28,14', 0.5, 8, 40); blotches(g, 256, 24, '170,96,40', 0.4, 6, 30);
  grime(g, 256, { lo: 0.6, hi: 1.15, grain: 0.18, k: 4 });
  T.rust = toTex(c); M.rust = std(T.rust, { r: 0.85, m: 0.3, bump: 1, tile: 2 });
  // ---------- leaves (voxel canopy) ----------
  [c, g] = canvas(256);
  g.fillStyle = '#3d5a22'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = R(); g.fillStyle = `rgb(${46 + v * 50 | 0},${78 + v * 62 | 0},${26 + v * 26 | 0})`; g.fillRect(x * 32, y * 32, 32, 32); }
  speck(g, 256, 2600, ['#5d8a2e', '#2c4418', '#7ba03a', '#3f6a22', '#8fae48', '#1f3312'], 1.5, 4.5, 0.85);
  grime(g, 256, { lo: 0.62, hi: 1.12, grain: 0.14, k: 4 });
  T.leaves = toTex(c); M.leaves = std(T.leaves, { r: 0.95, bump: 2.2, tile: 2.2 });
  // ---------- bark ----------
  [c, g] = canvas(128);
  g.fillStyle = '#4a3a2a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(${R() < 0.5 ? '20,14,8' : '110,90,66'},${0.3 + R() * 0.4})`; g.lineWidth = 1 + R() * 2; const x = R() * 128; g.beginPath(); g.moveTo(x, R() * 128); g.lineTo(x + (R() - 0.5) * 6, R() * 128); g.stroke(); }
  T.bark = toTex(c); M.bark = std(T.bark, { r: 1, bump: 2, tile: 1 });
  // ---------- glass ----------
  M.glass = new THREE.MeshStandardMaterial({ color: 0x6f8f98, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false });
  M.glass.userData.tile = 1;
  M.carGlass = new THREE.MeshStandardMaterial({ color: 0x10161a, roughness: 0.12, metalness: 0.6 }); M.carGlass.userData.tile = 1;
  M.rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 }); M.rubber.userData.tile = 1;
  M.rail = new THREE.MeshStandardMaterial({ color: 0x8c8782, roughness: 0.35, metalness: 0.9 }); M.rail.userData.tile = 1;
  // ---------- emissives ----------
  M.tube = emis(0xdfffe6, 1.5); M.tubeGreen = emis(0x58ff9a, 3); M.warm = emis(0xffc27a, 3.6); M.red = emis(0xff2a1c, 4);
  M.head = emis(0xfff0c8, 9); M.tail = emis(0xff1a10, 4); M.cool = emis(0xbfe6ff, 2.6); M.greenCross = emis(0x2cff7a, 5);
  M.winGlow = emis(0xffd9a0, 0.7); M.screen = emis(0x9fd0ff, 1.5);
  M.nightEmis = [M.tube, M.tubeGreen, M.warm, M.red, M.cool, M.greenCross, M.winGlow, M.screen];

  // ---------- alpha cards ----------
  // wheat tuft
  [c, g] = canvas(256);
  for (let i = 0; i < 7; i++) {
    const x0 = 28 + i * 33 + (R() - 0.5) * 14, lean = (R() - 0.5) * 34, top = 14 + R() * 46, x1 = x0 + lean;
    const gr = g.createLinearGradient(0, 256, 0, top); gr.addColorStop(0, '#8a7428'); gr.addColorStop(0.55, '#cfa93c'); gr.addColorStop(1, '#f0cf62');
    g.strokeStyle = gr; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0, 150, x1, top + 70); g.stroke();
    // leaf blade
    g.strokeStyle = '#a89230'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, 215 - R() * 40); g.quadraticCurveTo(x0 + (R() - 0.5) * 30, 170, x0 + (R() < 0.5 ? -1 : 1) * (18 + R() * 16), 140 + R() * 30); g.stroke();
    // ear: stacked grains + awns
    g.save(); g.translate(x1, top + 70); g.rotate(lean * 0.006);
    g.strokeStyle = 'rgba(250,226,140,0.95)'; g.lineWidth = 2.6; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * 2.5, -30); g.lineTo(k * 7, -74 - R() * 10); g.stroke(); }
    for (let k = 0; k < 7; k++) for (const sd of [-1, 1]) { g.fillStyle = ['#f6d870', '#e6c050', '#d6aa3c', '#ffe58a'][(R() * 4) | 0]; g.beginPath(); g.ellipse(sd * 5.5, -4 - k * 9, 7, 6.5, 0, 0, 6.28); g.fill(); }
    g.fillStyle = '#eccb5c'; g.beginPath(); g.ellipse(0, -66, 6, 8, 0, 0, 6.28); g.fill();
    g.restore();
  }
  T.wheat = toTex(c, true);
  // grass tuft
  [c, g] = canvas(128);
  for (let i = 0; i < 46; i++) {
    const x0 = 14 + R() * 100, lean = (R() - 0.5) * 50, top = 8 + R() * 70;
    g.strokeStyle = ['#8fa64a', '#6e8a36', '#a8b45a', '#5d7a30', '#b8b068'][(R() * 5) | 0]; g.lineWidth = 2.6 + R() * 2;
    g.beginPath(); g.moveTo(x0, 128); g.quadraticCurveTo(x0, 70, x0 + lean, top); g.stroke();
  }
  T.tuft = toTex(c, true);
  // chain-link fence
  [c, g] = canvas(64);
  g.strokeStyle = 'rgba(190,195,195,1)'; g.lineWidth = 3.2;
  for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); }
  T.fence = toTex(c);
  M.fence = new THREE.MeshStandardMaterial({ map: T.fence, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4, depthWrite: false, color: 0xb8bcbc });
  M.fence.userData.tile = 0.32;

  // decals
  function decal(S, draw) { const [cc, gg] = canvas(S); draw(gg, S); return toTex(cc, true); }
  T.dStain = decal(128, (g, S) => { for (let i = 0; i < 9; i++) { const x = 34 + R() * 60, y = 34 + R() * 60, r = 12 + R() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(8,7,6,0.75)'); gr.addColorStop(0.7, 'rgba(8,7,6,0.4)'); gr.addColorStop(1, 'rgba(8,7,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); } });
  T.dBlood = decal(128, (g, S) => { for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = R() * R() * 50, r = 2 + R() * (16 - d * 0.25); g.fillStyle = `rgba(${70 + R() * 40 | 0},6,4,${0.7 + R() * 0.25})`; g.beginPath(); g.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, Math.max(1, r), Math.max(1, r * (0.5 + R() * 0.5)), a, 0, 6.28); g.fill(); } });
  T.dLitter = decal(256, (g, S) => {
    for (let i = 0; i < 46; i++) {
      const x = 20 + R() * 216, y = 20 + R() * 216; g.save(); g.translate(x, y); g.rotate(R() * 6.28);
      const k = R();
      if (k < 0.45) { g.fillStyle = ['#d8d2c0', '#b9b2a0', '#e6dfc8', '#9c8f72', '#c7b98f'][(R() * 5) | 0]; g.fillRect(-6, -4, 6 + R() * 9, 4 + R() * 7); }
      else if (k < 0.8) { g.fillStyle = ['#5a4a2a', '#6f5a30', '#3d3320', '#7a6a3a', '#4a5526'][(R() * 5) | 0]; g.beginPath(); g.ellipse(0, 0, 4 + R() * 3, 2, 0, 0, 6.28); g.fill(); }
      else { g.fillStyle = ['#8a2a20', '#2a4a7a', '#bfa23a', '#2e2e2e'][(R() * 4) | 0]; g.fillRect(-3, -2, 7, 4); }
      g.restore();
    }
  });
  T.dRubble = decal(256, (g, S) => {
    for (let i = 0; i < 130; i++) { const a = R() * 6.28, d = R() * 105; g.fillStyle = ['#161514', '#2a2826', '#3d3a36', '#55504a', '#201c18'][(R() * 5) | 0]; g.globalAlpha = 0.9; g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(R() * 3); const s = 1.5 + R() * R() * 9; g.fillRect(-s / 2, -s / 2, s, s * (0.5 + R() * 0.6)); g.restore(); }
    g.globalAlpha = 1;
  });
  T.dCrack = decal(256, (g, S) => { g.strokeStyle = 'rgba(6,6,6,0.9)'; g.lineCap = 'round'; for (let b = 0; b < 5; b++) { let x = 128, y = 128, a = R() * 6.28; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 22; s++) { a += (R() - 0.5) * 0.8; x += Math.cos(a) * 5; y += Math.sin(a) * 5; g.lineTo(x, y); } g.stroke(); } });
  T.dTire = decal(256, (g, S) => { for (const o of [70, 180]) { g.strokeStyle = 'rgba(8,8,8,0.55)'; g.lineWidth = 16; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(o, 0); g.bezierCurveTo(o + 30, 90, o - 30, 170, o + 6, 256); g.stroke(); } const gr = g.createLinearGradient(0, 0, 0, 256); g.globalCompositeOperation = 'destination-in'; gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });

  // noise texture for shaders
  { const [cc, gg] = canvas(256); const im = gg.createImageData(256, 256); for (let i = 0; i < N * N; i++) { const v = NA[i] * 255; im.data[i * 4] = v; im.data[i * 4 + 1] = NB[i] * 255; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } gg.putImageData(im, 0, 0);
    T.noise = new THREE.CanvasTexture(cc); T.noise.wrapS = T.noise.wrapT = THREE.RepeatWrapping; wetU.uNoise.value = T.noise; }

  // signs
  { const [fc, fg] = canvas(1024, 64); fg.fillStyle = '#e4e0d2'; fg.fillRect(0, 0, 1024, 64); fg.fillStyle = '#b3221a'; fg.fillRect(0, 0, 1024, 22); fg.fillStyle = '#b3221a'; fg.font = '34px "Bebas Neue", Impact, sans-serif'; fg.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) { fg.fillText('FUEL', 40 + i * 256, 45); fg.fillStyle = '#1d3a6a'; fg.fillText('· 24H ·', 120 + i * 256, 45); fg.fillStyle = '#b3221a'; }
    for (let i = 0; i < 40; i++) { fg.fillStyle = `rgba(30,24,16,${0.05 + R() * 0.14})`; fg.fillRect(R() * 1024, 0, 2 + R() * 8, 64); } T.sFascia = toTex(fc, true); }
  T.sMart = textSign('마트 · 24시', { w: 512, h: 96, bg: '#a51c14' });
  T.sGas = textSign('주유', { w: 256, h: 128, bg: '#a51c14', size: 0.8 });
  T.sPrice = textSign('레귤러 3.89', { w: 256, h: 96, bg: '#e8e2d0', fg: '#1a1a1a', border: '#a51c14', size: 0.55 });
  T.sPharm = textSign('약국', { w: 512, h: 96, bg: '#e9e6da', fg: '#1d7a44', border: '#1d7a44' });
  T.sOpen = textSign('영업중', { w: 128, h: 64, bg: '#1a0504', fg: '#ff3a2a', border: '#ff3a2a' });
  T.sStop = textSign('정지', { w: 128, h: 128, bg: '#b01818', size: 0.5 });
  T.sGrain = textSign('할런 곡물회사', { w: 512, h: 96, bg: '#d9d2bd', fg: '#5a2018', border: null, size: 0.6, dirt: 1.5 });
  T.sVend = textSign('콜라', { w: 128, h: 256, bg: '#b3221a', size: 0.22, border: '#e8e2d0' });
  T.sVend2 = textSign('스낵', { w: 128, h: 256, bg: '#1f4f8a', size: 0.18, border: '#e8e2d0' });
  T.sIce = textSign('얼음', { w: 256, h: 128, bg: '#dfe8ee', fg: '#1f4f8a', border: '#1f4f8a', size: 0.8 });
  const sm = (t, e) => { const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: e || 0 }); m.userData.tile = 1; m.userData.baseI = e || 0; return m; };
  M.sMart = sm(T.sMart, 0.9); M.sGas = sm(T.sGas, 0.75); M.sPrice = sm(T.sPrice, 0.6); M.sPharm = sm(T.sPharm, 0.8); M.sOpen = sm(T.sOpen, 2.5);
  M.sFascia = sm(T.sFascia, 0.8); M.nightEmis.push(M.sFascia); M.sStop = sm(T.sStop); M.sGrain = sm(T.sGrain); M.sVend = sm(T.sVend, 0.8); M.sVend2 = sm(T.sVend2, 0.8); M.sIce = sm(T.sIce, 0.5);
  M.nightEmis.push(M.sMart, M.sGas, M.sPrice, M.sPharm, M.sOpen, M.sVend, M.sVend2, M.sIce);
}
