// DEAD SUMMER — phase 1 core: renderer, camera, player, loop, debug hooks
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildMaterials, wetU, mulberry, M } from './tex.js';
import { col, Batch } from './batch.js';
import { world, car as buildCar } from './props.js';
import { buildWorld, heroU, trail } from './world.js';
import { buildSubway } from './subway.js';
import { drawLogo } from './logo.js';
import { ITEMS, DEFAULTS, equip, dressDefault, gearStats, pickupMesh } from './gear.js';
import { Env } from './env.js';
import { Hud } from './hud.js';
import { makeLightPool } from './lightpool.js';
import { makeHuman, dressHero, animateHuman, refreshSilhouette, Zombie, loadChars, rimU, events, floorY, addRim, pose, mk, G as GEO, pt } from './entities.js';

const qs = new URLSearchParams(location.search);
const YAW = Math.PI / 6, PITCH = 38 * Math.PI / 180, DIST = 70;
const FWD = new THREE.Vector3(Math.sin(YAW), 0, -Math.cos(YAW)), RIGHT = new THREE.Vector3(Math.cos(YAW), 0, Math.sin(YAW));

async function start() {
  try { await Promise.all([document.fonts.load('40px "Bebas Neue"'), document.fonts.load('500 20px "Oswald"'), document.fonts.load('40px "Black Han Sans"', '데드 서머 마트 약국'), document.fonts.load('500 16px "Noto Sans KR"', '조작법 장비')]); } catch (e) { /* fallback fonts */ }
  { const lc = document.getElementById('logo'); if (lc) drawLogo(lc, 1600); window.__logo = () => { const c = document.createElement('canvas'); drawLogo(c, 1600); return c.toDataURL('image/png'); }; }
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 6, 700);

  await loadChars();
  // keep close surfaces from blowing out under point/spot lights
  THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', 'max( pow( lightDistance, decayExponent ), decayExponent > 1.99 ? 50.0 : 1.6 )');
  { // surface dissolve for every fogged material: world position varying + radius smuggled in the integer part of fogDensity
    const SC = THREE.ShaderChunk; SC.fog_pars_vertex = SC.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vSurfW;'); SC.fog_pars_fragment = SC.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vSurfW;');
    SC.fog_vertex = SC.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vSurfW = ( inverse( viewMatrix ) * vec4( mvPosition.xyz, 1.0 ) ).xyz;');
    SC.fog_fragment = SC.fog_fragment.replace('fogDensity * fogDensity', 'fract( fogDensity ) * fract( fogDensity )').replace('#ifdef USE_FOG', `#ifdef USE_FOG
    #ifdef FOG_EXP2
    { float sR = floor( fogDensity ) * 0.25; if ( sR > 0.0 && vSurfW.y > -0.4 ) { float sn = ( sin( vSurfW.x * 0.9 ) + sin( vSurfW.z * 1.1 + vSurfW.x * 0.37 ) + sin( vSurfW.x * 2.3 - vSurfW.z * 1.9 ) * 0.6 + sin( vSurfW.z * 5.3 + vSurfW.y * 3.0 + vSurfW.x * 4.1 ) * 0.3 ) * 0.4;
      float sd = length( vSurfW.xz - vec2( 12.05, 34.0 ) ) + sn * min( 5.0, sR * 0.25 ); if ( sd < sR ) discard; float se = smoothstep( sR + 1.6, sR, sd ); gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( vec3( 0.02, 0.014, 0.01 ), vec3( 0.22, 0.17, 0.12 ), smoothstep( 0.8, 1.0, se ) ), se ); } }
    #endif`); }
  buildMaterials(); addRim(M.leaves, 0.3);
  const env = new Env(scene);
  const n0 = scene.children.length, W = buildWorld(scene); const surface = scene.children.slice(n0).filter((o) => !o.isLight && o.type !== 'Object3D'); buildSubway(scene); surface.push(...world.subway.surf);

  // ---------------- player
  const heroOpts = { shirt: 0x8a8d8c, pants: 0x9d8c66, skin: 0xc79a78, hair: 0x3a2a1c, boots: 0x5e422e, glove: 0x8a6a50 };
  const ph = makeHuman(heroOpts); dressHero(ph); dressDefault(ph); ph.sil = true; refreshSilhouette(ph);
  scene.add(ph.root); ph.root.position.set(27, 0, -12.5);
  const owned = Object.values(DEFAULTS).filter((id) => ITEMS[id].name !== '—');
  const player = {
    h: ph, p: ph.root.position, floor: 0, y: 0, body: 0, gear: gearStats(ph.gear, 0.1), battery: 100, batteries: 1, swapT: 0, driving: false, facing: 0, slot: -1, ammo: 7, durability: 46, torchOn: true, dead: false, hurtT: 0, swingT: 0, speed: 0,
    stats: { health: 78, stamina: 100, hunger: 62, thirst: 48, sleep: 66 },
    hurt(d) { if (this.dead) return; this.stats.health -= d * (1 - Math.min(0.75, this.gear.armor / 40)); this.hurtT = 0.5; ph.hitF = true; if (this.stats.health <= 0) { this.stats.health = 0; this.dead = true; hud.toast('사망 — 다시 소환하는 중'); this.respawn = 4; } },
  };
  // headlamp beam: far + narrow when standing, shorter when walking, short + wide + swaying when running
  const BEAM = { stand: { range: 30, ang: 0.24, I: 1500, sway: 0, lead: 15 }, walk: { range: 17, ang: 0.33, I: 800, sway: 0.012, lead: 9 }, run: { range: 10.5, ang: 0.5, I: 760, sway: 0.06, lead: 5.5 } }, beam = { ...BEAM.stand };
  const torch = new THREE.SpotLight(0xfff0d0, 0, 30, 0.24, 0.6, 2); torch.castShadow = true; torch.shadow.mapSize.set(512, 512); torch.shadow.camera.near = 0.4; torch.shadow.camera.far = 34; torch.shadow.bias = -0.002; torch.shadow.normalBias = 0.04;
  scene.add(torch, torch.target);
  const coneU = { uOp: { value: 0 } };
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: coneU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv = uv; vN = normalMatrix*normal; vec4 mv = modelViewMatrix*vec4(position,1.0); vP = mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float uOp; varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ float f = abs(dot(normalize(vN + vec3(1e-5)), normalize(vP))); gl_FragColor = vec4(max(vec3(0.0), vec3(1.0,0.95,0.82)*uOp*pow(clamp(vUv.y,0.0001,1.0),1.6)*f*f), 1.0); }' }));
  cone.frustumCulled = false; cone.renderOrder = 6; scene.add(cone);
  // tiny synth for UI / combat sounds (starts on the first click)
  let AC = null;
  function sfx(kind) { G.log.push(kind); if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), gn = AC.createGain(); o.connect(gn); gn.connect(AC.destination);
    const [f0, f1, d, v, type] = { click: [900, 300, 0.06, 0.12, 'square'], swap: [300, 900, 0.2, 0.12, 'triangle'], hit: [160, 60, 0.12, 0.22, 'sawtooth'], shot: [240, 40, 0.18, 0.35, 'square'], pick: [600, 1200, 0.1, 0.1, 'sine'], whoosh: [220, 50, 0.8, 0.12, 'sine'], groan: [150, 62, 0.55, 0.16, 'sawtooth'] }[kind];
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + d); o.start(t); o.stop(t + d + 0.02); }
  const aura = new THREE.PointLight(0xffdcb8, 0, 6, 1.4); scene.add(aura);
  // soft contact shadow under the hero
  const bc = document.createElement('canvas'); bc.width = bc.height = 64; { const bg = bc.getContext('2d'), gr = bg.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64); }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); blob.renderOrder = 3; scene.add(blob);
  // ---------------- driveable pickup
  const carHead = M.head.clone(), carTail = M.tail.clone(), vb = new Batch(), vg = new THREE.Group();
  buildCar(vb, 0, 0, 0, 'pickup', { c: 0xd8d6cc, noCol: true, headMat: carHead, tailMat: carTail, rack: true, tilt: 0 }); vb.build(vg); scene.add(vg);
  const car = { g: vg, x: 9.6, z: -9.2, ry: -0.62, vd: -0.62, v: 0, pv: 0, roll: 0, pitch: 0, slip: 0, fuel: 40 }, vel = new THREE.Vector3(), pickMeshes = [];
  const coneC = cone.material.clone(), hcone = new THREE.Mesh(cone.geometry, coneC); hcone.rotation.y = Math.PI / 2; hcone.position.set(2.7, 0.95, 0); hcone.scale.set(4.2, 1.5, 15); hcone.frustumCulled = false; hcone.renderOrder = 6; vg.add(hcone);
  const headL = new THREE.SpotLight(0xfff0c8, 0, 46, 0.52, 0.6, 1.3); headL.position.set(2.7, 0.95, 0); headL.target.position.set(14, -0.4, 0); vg.add(headL, headL.target);
  const tailL = new THREE.PointLight(0xff2010, 0, 9, 1.6); tailL.position.set(-3.1, 0.9, 0); vg.add(tailL);
  // ---------------- loot pickups + equipment preview
  for (const [id, x, z, ry] of world.pickups) { const m = pickupMesh(id); m.position.set(x, 0.07, z); m.rotation.y = ry; m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(m); world.interact.push({ x, z, r: 1.7, label: ITEMS[id].name + ' 줍기', item: id, mesh: m, y: 1.1 }); }
  // AA battery packs (respawn slowly) + searchable desks / cars
  const refreshGear = () => { player.gear = gearStats(ph.gear, player.batteries * 0.1); if (invOpen) hud.inventory(invOpen, ph.gear, owned, player.gear, player.batteries); };
  { const yl = mk(0xe8c020, 0.5), bk = mk(0x1a1a1a, 0.5), FH = world.stairs.H;
    for (const [x, z, f = 0, n = 2] of [[19.4, -19.6], [12.2, -24.8], [22.6, -23.6, 0, 1], [16, -24.4], [42, 16.4], [36.2, 19.8], [38.6, 14.6, 1], [46, 21.8, 1], [34, 23.4, 1, 1], [16.5, 14.8], [11.2, 18.2, 0, 1], [-23, 16.5], [-17, 14.2, 0, 1], [-23.5, -21.5], [-19.6, -25.4, 0, 1], [64.4, -65.6, 0, 1], [-26, -101.4, 0, 1]]) {
      const m = new THREE.Group(); pt(m, GEO.box, bk, 0, 0.03, 0, 0.26, 0.05, 0.2); for (let i = 0; i < 3; i++) pt(m, GEO.cyl, yl, -0.07 + i * 0.07, 0.07, 0, 0.03, 0.17, 0.03, Math.PI / 2); m.position.set(x, f * FH + 0.07, z); m.rotation.y = x * 7; scene.add(m);
      world.interact.push({ x, z, r: 1.5, floor: f, label: '배터리 줍기', bat: n, mesh: m, y: 1.0, cool: 0 }); }
    for (const [x, z, f = 0] of [[34.5, 18.7], [41.5, 19.7], [37, 13.1, 1], [44, 13.1, 1]]) world.interact.push({ x, z, r: 1.3, floor: f, label: '책상 수색', pBat: 0.6, y: 1.8 });
    for (const [x, z] of [[15.5, -11.6], [-29, -11.5], [36, 8.6], [62, 2.2], [-1.2, 1.6]]) world.interact.push({ x, z, r: 2.7, label: '차량 수색', pBat: 0.35, y: 2.0 }); }
  const pv = { r: new THREE.WebGLRenderer({ canvas: document.getElementById('prev'), alpha: true, antialias: true }), s: new THREE.Scene(), c: new THREE.PerspectiveCamera(28, 380 / 560, 0.5, 30), h: makeHuman(heroOpts) };
  pv.r.setSize(760, 1120, false); pv.r.toneMapping = THREE.ACESFilmicToneMapping; pv.c.position.set(0, 1.3, 4.25); pv.c.lookAt(0, 0.96, 0); dressHero(pv.h); dressDefault(pv.h); pv.s.add(pv.h.root);
  pv.h.crowbar.visible = false; pv.h.backBar.visible = true;
  { const k = new THREE.DirectionalLight(0xfff0dc, 2.6); k.position.set(2.5, 4, 3.5); const r = new THREE.DirectionalLight(0x62d8c8, 2.2); r.position.set(-3, 2.5, -3); pv.s.add(k, r, new THREE.HemisphereLight(0xbfd0e8, 0x3a3228, 1.1)); }
  let invOpen = false;
  function setGear(slot, id) { equip(ph, slot, id); equip(pv.h, slot, id); if (pv.h.backBar) pv.h.backBar.visible = true; refreshGear(); hud.inventory(invOpen, ph.gear, owned, player.gear, player.batteries); }
  function loot(id) { if (!owned.includes(id)) owned.push(id); setGear(ITEMS[id].slot, id); hud.toast('착용: ' + ITEMS[id].name); }
  function toggleInv(o) { invOpen = o ?? !invOpen; hud.inventory(invOpen, ph.gear, owned, player.gear, player.batteries); document.body.style.cursor = invOpen ? 'default' : 'crosshair'; }
  document.getElementById('inv').addEventListener('mousedown', (e) => { e.stopPropagation(); const r = e.target.closest('.row'); if (!r) return; if (r.dataset.eq) setGear(ITEMS[r.dataset.eq].slot, r.dataset.eq); else if (r.dataset.un) setGear(r.dataset.un, DEFAULTS[r.dataset.un]); });
  function enterExit() {
    if (player.driving) { const sx = Math.sin(car.ry), cz = Math.cos(car.ry); for (const k of [-1.9, 1.9, -2.6, 2.6]) { const x = car.x + sx * k, z = car.z + cz * k; if (!col.blocked(x, z, 0.4)) { player.p.set(x, 0, z); break; } } player.driving = false; ph.root.visible = true; car.v = 0; }
    else if (Math.hypot(car.x - player.p.x, car.z - player.p.z) < 3.4) { player.driving = true; ph.root.visible = false; hud.toast('W/S 가감속 · A/D 조향 · E 내리기'); }
  }
  // hinged doors: pushed open by whoever walks through, spring back slowly
  const doorMat = new THREE.MeshStandardMaterial({ map: M.car.map, roughness: 0.6, metalness: 0.2 });
  for (const d of world.doors) { const g = new THREE.Group(); g.position.set(d.hx, d.y, d.hz); const m = new THREE.Mesh(new THREE.BoxGeometry(d.w * 0.96, 2.08, 0.06), doorMat.clone()); m.material.color.set(d.c); m.position.set(d.w * 0.48, 1.06, 0); m.castShadow = m.receiveShadow = true;
    const win = new THREE.Mesh(new THREE.BoxGeometry(d.w * 0.6, 0.7, 0.07), M.carGlass); win.position.set(d.w * 0.48, 1.5, 0); g.add(m, win); g.rotation.y = d.ns ? 0 : -Math.PI / 2; d.base = g.rotation.y; d.a = 0; d.va = 0; d.g = g; scene.add(g); surface.push(g); }
  function stepDoors(dt) { for (const d of world.doors) { let push = 0; const cx = d.hx + (d.ns ? d.w / 2 : 0), cz = d.hz + (d.ns ? 0 : d.w / 2);
      const feel = (x, z, fl) => { if (fl !== d.layer) return; const dx = x - cx, dz = z - cz, along = d.ns ? dx : dz, acr = d.ns ? dz : dx; if (Math.abs(along) < d.w * 0.7 && Math.abs(acr) < 1.25) push += Math.sign(acr || 1) * (1.3 - Math.abs(acr)) * (d.ns ? 1 : -1); };
      feel(player.p.x, player.p.z, player.floor); for (const z of zombies) if (!z.dead && Math.abs(z.p.x - cx) < 2 && Math.abs(z.p.z - cz) < 2) feel(z.p.x, z.p.z, z.floor);
      d.va += (push * 26 - d.a * (push ? 0 : 3.2) - d.va * 4.5) * dt; d.a = Math.max(-1.75, Math.min(1.75, d.a + d.va * dt)); if (Math.abs(d.a) >= 1.75) d.va = 0; d.g.rotation.y = d.base + d.a; } }
  const muzzle = new THREE.PointLight(0xffc070, 0, 14, 1.6); scene.add(muzzle);
  // pistol laser + aim ring
  const laser = new THREE.Mesh(new THREE.BoxGeometry(1, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 0.25, 0.2), toneMapped: false, fog: false })); laser.visible = false; scene.add(laser);
  const ringPts = []; for (let i = 0; i <= 64; i++) ringPts.push(new THREE.Vector3(Math.cos(i / 64 * 6.283) * 2.5, 0, Math.sin(i / 64 * 6.283) * 2.5));
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineDashedMaterial({ color: 0x9a9284, dashSize: 0.16, gapSize: 0.2, transparent: true, opacity: 0, depthTest: false })); ring.computeLineDistances(); ring.visible = false; ring.renderOrder = 8; scene.add(ring);

  // ---------------- zombies
  const zr = mulberry(99), zombies = world.spawn.map(([x, z, t, f]) => new Zombie(scene, x, z, zr, t, f ?? 0));
  const hud = new Hud();

  // ---------------- post
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: qs.has('hq') ? 4 : 0, stencilBuffer: true });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.5, 0.6, 1.0); composer.addPass(bloom);
  const tilt = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uN: { value: 20 }, uFocus: { value: 0.5 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uAmt: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uN; uniform float uFocus; uniform vec2 uRes; uniform float uAmt; varying vec2 vUv;
      void main(){ float d = abs(vUv.y - uFocus); float r = smoothstep(0.12, 0.5, d) * uRes.y * 0.0095 * uAmt;
        vec3 c = texture2D(tDiffuse, vUv).rgb; float n = 1.0;
        if (r > 0.3) { for (int i = 0; i < 20; i++) { float fi = float(i); if (fi >= uN) break; float a = fi*2.39996; float rad = sqrt((fi+0.5)/uN)*r; c += texture2D(tDiffuse, vUv + vec2(cos(a),sin(a))*rad/uRes).rgb; n += 1.0; } }
        gl_FragColor = vec4(c/n, 1.0); }`,
  });
  composer.addPass(tilt);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDay: { value: 0 }, uRain: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uDay; uniform float uRain; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114));
        // day: warm hazy sepia, lifted blacks. night: deep blue-black
        vec3 sep = l*vec3(1.10,0.97,0.74); c = mix(c, sep, 0.27*uDay*(1.0-uRain*0.6)); c = mix(c, c*0.93+vec3(0.115,0.1,0.07), uDay*0.9);
        c = mix(c, c*vec3(0.92,0.98,1.1), (1.0-uDay)*0.6); c = mix(c, vec3(l)*vec3(0.95,1.0,1.06), uRain*0.2);
        vec2 q = (vUv-0.5)*vec2(1.12,1.0); float v = smoothstep(0.38, 0.95, length(q)*1.25); c *= mix(1.0, 0.32+0.46*uDay, v);
        c += (h(vUv*vec2(1920.0,1080.0)+fract(uTime)*91.7)-0.5)*0.045;
        gl_FragColor = vec4(c,1.0); }`,
  });
  composer.addPass(finish);

  // ---------------- input
  const keys = {}; const mouse = new THREE.Vector2(0.2, 0.1); let mouseDown = false, skyLook = 0, forcedAim = null;
  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'F1') { e.preventDefault(); const h = document.getElementById('help'); h.style.display = h.style.display === 'block' ? 'none' : 'block'; }
    if (e.code === 'BracketLeft') env.setTime(env.time - 1); if (e.code === 'BracketRight') env.setTime(env.time + 1); if (e.code === 'KeyT') env.setTime(env.time + 3);
    if (e.code === 'KeyQ') { setQuality(quality === 'low' ? 'auto' : 'low'); }
    if (e.code === 'KeyR') { env.auto = false; env.rainTarget = env.rainTarget > 0 ? 0 : 0.8; hud.toast(env.rainTarget ? '비' : '개임'); }
    if (e.code === 'Digit1') { player.torchOn = !player.torchOn; player.slot = player.torchOn ? 0 : -1; sfx('click'); }
    if (e.code === 'KeyL') { player.torchOn = !player.torchOn; sfx('click'); }
    if (e.code === 'KeyB' && player.swapT <= 0) { if (player.batteries < 1) hud.toast('여분 배터리 없음'); else if (player.battery > 95) hud.toast('배터리가 가득 참'); else { player.batteries--; player.swapT = 0.9; sfx('click'); hud.toast('배터리 교체 중…'); refreshGear(); } }
    for (let i = 2; i <= 5; i++) if (e.code === 'Digit' + i) player.slot = player.slot === i - 1 ? -1 : i - 1;
    if (e.code === 'KeyI' || (e.code === 'Escape' && invOpen)) toggleInv(); if (e.code === 'KeyE') enterExit();
    if (e.code === 'KeyF' && near && near.item) { loot(near.item); scene.remove(near.mesh); world.interact.splice(world.interact.indexOf(near), 1); near = null; }
    else if (e.code === 'KeyF' && near && near.bat) { player.batteries += near.bat; hud.toast('AA 배터리 획득 ×' + near.bat); sfx('pick'); near.mesh.visible = false; near.cool = 240; near = null; refreshGear(); }
    else if (e.code === 'KeyF' && near && near.cool > 0) hud.toast('이미 수색함');
    else if (e.code === 'KeyF' && near && Math.random() < (near.pBat ?? 0.15)) { near.cool = 150; player.batteries++; hud.toast('발견: AA 배터리'); sfx('pick'); refreshGear(); }
    else if (e.code === 'KeyF' && near) { near.cool = 150; const loot = [['쓸만한 게 없음', ''], ['발견: 콩 통조림', 'BEANS'], ['발견: 붕대', 'BANDAGE'], ['발견: 9MM 탄약 ×3', '9MM'], ['발견: 생수병', 'WATER'], ['텅 빔', '']][Math.random() * 6 | 0]; hud.toast(loot[0]); if (loot[1] === '9MM') player.ammo = Math.min(7, player.ammo + 3); if (loot[1] === 'WATER') player.stats.thirst = Math.min(100, player.stats.thirst + 25); if (loot[1] === 'BEANS') player.stats.hunger = Math.min(100, player.stats.hunger + 25); if (loot[1] === 'BANDAGE') player.stats.health = Math.min(100, player.stats.health + 20); }
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('mousemove', (e) => { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); forcedAim = null; });
  addEventListener('mousedown', (e) => { if (e.button === 0 && !invOpen) mouseDown = true; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); tilt.uniforms.uRes.value.set(innerWidth, innerHeight); });

  // ---------------- loop state
  const camT = new THREE.Vector3().copy(player.p), aim = new THREE.Vector3(1, 0, 0), aimPt = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(); let near = null, frozen = false, forceCut = null, frames = 0, last = performance.now(), walkPose = 0, dbgMove = null, manual = false, started = false;
  const g = { player, env, zombies, camYaw: YAW, car }; let camD = DIST, zoomD = null, camO = {}, ringA = 0, ugWant = false, ugK = 0, surfHid = false;

  function updatePlayer(dt) {
    const s = player.stats;
    if (player.dead) { player.respawn -= dt; ph.dead = true; animateHuman(ph, dt, 0, 'player'); if (player.respawn <= 0) { player.dead = false; ph.dead = false; s.health = 70; setUnder(false); player.floor = 0; player.p.set(27, 0, -12.5); vel.set(0, 0, 0); } return; }
    if (player.driving) { updateCar(dt); return; }
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    tmp.set(0, 0, 0).addScaledVector(RIGHT, mx).addScaledVector(FWD, mz); let runK = keys.ShiftLeft || keys.ShiftRight; if (dbgMove) { tmp.set(dbgMove[0], 0, dbgMove[1]); runK = dbgMove[2]; }
    const run = runK && s.stamina > 1 && tmp.lengthSq() > 0, sp = run ? 5.6 : 3.1;
    // weighty movement: accelerate / decelerate instead of snapping to speed
    if (tmp.lengthSq() > 0) tmp.normalize().multiplyScalar(sp); { const ak = 1 - Math.exp(-dt * (tmp.lengthSq() > 0 ? 8 : 11)); vel.x += (tmp.x - vel.x) * ak; vel.z += (tmp.z - vel.z) * ak; }
    player.p.x += vel.x * dt; player.p.z += vel.z * dt; player.speed = Math.hypot(vel.x, vel.z); if (player.speed < 0.12) player.speed = 0;
    col.resolve(player.p, 0.36, player.floor);
    { const s2 = world.subway.stair, p = player.p, inX = p.x > s2.x0 - 0.1 && p.x < s2.x1 + 0.1, inZ = inX && p.z > s2.z0 && p.z < s2.z1, sy = (p.z - s2.z1) / (s2.z1 - s2.z0) * s2.H;
      if (player.floor === 0 && inZ && p.z < s2.z1 - 0.5) player.floor = 2; else if (player.floor === 2 && inX && p.z > s2.z1 - 0.25) player.floor = 0;
      if (inZ) { if (vel.z < -0.2) ugWant = sy < -2.3; else if (vel.z > 0.2) ugWant = false; } else ugWant = player.floor === 2;
      if (player.floor === 2) { player.y = inZ ? sy : floorY(2); p.y += (player.y - p.y) * Math.min(1, dt * 14); plane.constant = -(1 + p.y); } }
    if (player.floor === 2) { /* handled above */ } else
    { const st = world.stairs, p = player.p; if (p.x > st.x0 && p.x < st.x1 && p.z > st.z0 && p.z < st.z1) { const t = (st.z1 - p.z) / (st.z1 - st.z0); player.y = t * st.H; player.floor = t > 0.5 ? 1 : 0; } else player.y = player.floor * st.H;
      p.y += (player.y - p.y) * Math.min(1, dt * 14); plane.constant = -(1 + p.y); }
    for (const t of [-1.6, 0, 1.6]) { const cx = car.x + Math.cos(car.ry) * t, cz = car.z - Math.sin(car.ry) * t, dx = player.p.x - cx, dz = player.p.z - cz, d = Math.hypot(dx, dz); if (d < 1.35 && d > 0.001) { player.p.x = cx + dx / d * 1.35; player.p.z = cz + dz / d * 1.35; } }
    player.p.x = Math.max(-240, Math.min(240, player.p.x)); player.p.z = Math.max(-136, Math.min(136, player.p.z));
    s.stamina = Math.max(0, Math.min(100, s.stamina + (run ? -11 : 7) * dt)); s.hunger = Math.max(0, s.hunger - dt * 0.05); s.thirst = Math.max(0, s.thirst - dt * 0.08); s.sleep = Math.max(0, s.sleep - dt * 0.03);
    // aim
    if (forcedAim) aimPt.copy(forcedAim); else { ray.setFromCamera(mouse, camera); ray.ray.intersectPlane(plane, aimPt); }
    aim.set(aimPt.x - player.p.x, 0, aimPt.z - player.p.z); if (aim.lengthSq() < 0.01) aim.set(Math.sin(player.facing), 0, Math.cos(player.facing)); aim.normalize();
    const want = Math.atan2(aim.x, aim.z); let d = want - player.facing; d = Math.atan2(Math.sin(d), Math.cos(d)); player.facing += d * Math.min(1, dt * 14);
    { const ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), mvA = player.speed > 0.4 ? Math.atan2(vel.x, vel.z) : player.facing, tg = Math.abs(ad(player.facing, mvA)) > 1.45 ? player.facing : mvA;
      player.body += ad(tg, player.body) * Math.min(1, dt * 8); ph.root.rotation.y = player.body; ph.twist = Math.max(-1.5, Math.min(1.5, ad(player.facing, player.body))); }
    // attack
    const pistol = player.slot === 3;
    if (mouseDown && player.swingT <= 0) {
      if (pistol) {
        if (player.ammo > 0) {
          player.ammo--; player.swingT = 0.28; ph.fire = true; sfx('shot'); muzzle.intensity = 160; muzzle.position.copy(player.p).addScaledVector(aim, 0.8); muzzle.position.y += 1.4;
          let best = null, bd = 30; for (const z of zombies) { if (z.dead || z.floor !== player.floor) continue; tmp.subVectors(z.p, player.p); const along = tmp.dot(aim); if (along < 0.3 || along > bd) continue; const off = Math.abs(tmp.x * aim.z - tmp.z * aim.x); if (off < 0.45) { bd = along; best = z; } }
          if (best) best.hit(55, aim);
        } else hud.toast('권총 탄약 없음');
      } else {
        player.swingT = 0.42; player.hit = false;
      }
    }
    mouseDown = false;
    if (player.swingT > 0) {
      player.swingT -= dt;
      if (!pistol && !player.hit && player.swingT < 0.24) { player.hit = true; let any = false; for (const z of zombies) { if (z.dead || z.floor !== player.floor) continue; tmp.subVectors(z.p, player.p); const dd = tmp.length(); if (dd < 2.0 && tmp.normalize().dot(aim) > 0.35) { z.hit(40, aim); any = true; } } if (any) sfx('hit'); if (any) player.durability = Math.max(0, player.durability - 0.6); }
    }
    muzzle.intensity *= Math.max(0, 1 - dt * 22);
    ph.swing = !pistol && player.swingT > 0 ? 1 - player.swingT / 0.42 : 0; ph.aiming = pistol; ph.torchOn = player.torchOn;
    ph.crowbar.visible = !pistol; ph.gun.visible = pistol; ph.holsterGun.visible = !pistol; if (ph.backBar) ph.backBar.visible = pistol; 
    if (walkPose) { ph.phase = walkPose[0]; animateHuman(ph, 0, walkPose[1], 'player'); player.speed = walkPose[1]; } else animateHuman(ph, dt, player.speed, 'player');
    player.hurtT = Math.max(0, player.hurtT - dt);
    // torch
    { const mv = player.speed > 4.2 ? BEAM.run : player.speed > 0.05 ? BEAM.walk : BEAM.stand, k = 1 - Math.exp(-dt / 0.11); for (const n in beam) beam[n] += (mv[n] - beam[n]) * k;
      if (player.swapT > 0) { player.swapT -= dt; if (player.swapT <= 0) { player.battery = 100; sfx('swap'); hud.toast('배터리 교체 완료'); } }
      const lit = player.torchOn && player.battery > 0 && player.swapT <= 0;
      if (lit) { player.battery = Math.max(0, player.battery - dt * 100 / 480); if (player.battery === 0) { hud.toast('배터리 방전 — B를 누르세요'); sfx('click'); } }
      const tt = wetU.uTime.value, low = player.battery < 20, fl = low && Math.sin(tt * 43) * Math.sin(tt * 6.1 + 1.3) > 0.42 ? 0.2 : 1, bf = lit ? (low ? 0.3 + 0.5 * player.battery / 20 : 1) * fl : 0;
      const cyc = ph.act && player.speed > 0.05 ? ph.act.time / ph.act.getClip().duration * 6.2832 : 0, yaw = Math.sin(cyc) * beam.sway, pit = Math.sin(cyc * 2) * beam.sway * 0.35;
      tmp.set(aim.x * Math.cos(yaw) + aim.z * Math.sin(yaw), 0, aim.z * Math.cos(yaw) - aim.x * Math.sin(yaw));
      torch.intensity = bf * beam.I * (0.1 + 0.9 * env.night); torch.distance = beam.range; torch.angle = beam.ang;
      torch.position.copy(player.p).addScaledVector(aim, 0.3); torch.position.y += 1.42; torch.target.position.copy(player.p).addScaledVector(tmp, beam.lead); torch.target.position.y += 0.35 + pit * beam.lead;
      const L = beam.range * 0.6, rad = L * Math.tan(beam.ang * 0.85); cone.position.copy(torch.position); cone.scale.set(rad, rad, L); cone.lookAt(torch.target.position); coneU.uOp.value = bf * env.night * (0.05 + 0.04 * env.rain); cone.visible = bf > 0;
      ph.lens.material.emissiveIntensity = bf * 6; player.beam = beam; player.lit = bf > 0.25 && env.night > 0.3; player.aimX = aim.x; player.aimZ = aim.z; }
    aura.position.copy(player.p).addScaledVector(FWD, -1.5).addScaledVector(RIGHT, 0.7); aura.position.y += 2.6; aura.intensity = 2 + 20 * env.night;
    // laser + ring
    laser.visible = pistol; ringA += ((pistol ? 1 : 0) - ringA) * Math.min(1, dt / 0.15); ring.material.opacity = 0.3 * ringA; ring.visible = ringA > 0.03; ring.scale.setScalar(0.74);
    if (pistol) { const L = Math.min(22, Math.max(2, tmp.set(aimPt.x - player.p.x, 0, aimPt.z - player.p.z).length())); laser.scale.x = L; laser.position.copy(player.p).addScaledVector(aim, 0.5 + L / 2); laser.position.y += 1.32; laser.rotation.y = Math.atan2(-aim.z, aim.x); ring.position.set(player.p.x, player.p.y + 0.14, player.p.z); }
  }
  // kick loose litter around when something runs / drives through it
  function scatter(dt, x, z, r, vx, vz) { const L = world.litter; if (!r || !L) return; const a = L.im.instanceMatrix.array, r2 = r * r, sp = Math.hypot(vx, vz); if (sp < 1) return;
    for (let i = 0; i < L.n; i++) { const dx = a[i * 16 + 12] - x, dz = a[i * 16 + 14] - z, d2 = dx * dx + dz * dz; if (d2 < r2 && a[i * 16 + 13] < 1) { const d = Math.sqrt(d2) + 0.05; L.vx[i] = vx * 0.55 + dx / d * sp * 0.5; L.vz[i] = vz * 0.55 + dz / d * sp * 0.5; L.live.add(i); } } }
  function stepLitter(dt) { const L = world.litter; if (!L || !L.live.size) return; const a = L.im.instanceMatrix.array, k = Math.exp(-dt * 4.5);
    for (const i of L.live) { a[i * 16 + 12] += L.vx[i] * dt; a[i * 16 + 14] += L.vz[i] * dt; L.vx[i] *= k; L.vz[i] *= k; if (Math.abs(L.vx[i]) + Math.abs(L.vz[i]) < 0.05) L.live.delete(i); } L.im.instanceMatrix.needsUpdate = true; }
  function setUnder(on) { ugWant = on; ugK = on ? 1 : 0; player.floor = on ? 2 : 0; player.y = floorY(player.floor); }
  function updateCar(dt) {
    const thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), st = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
    if (car.fuel > 0) car.v += thr * (thr * car.v < 0 ? 16 : 7.5) * dt; car.v -= car.v * 0.45 * dt; if (!thr) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 2.2 * dt); car.v = Math.max(-6, Math.min(18, car.v));
    car.ry += st * Math.max(-1, Math.min(1, car.v / 5)) * 1.35 * dt;
    // grip: the velocity direction lags the heading (more on wet asphalt) -> skids; suspension: roll in turns, pitch on throttle / brake
    const ad = Math.atan2(Math.sin(car.ry - car.vd), Math.cos(car.ry - car.vd)); car.vd += ad * Math.min(1, dt * (env.wet > 0.5 ? 2.6 : 7)); car.slip = ad;
    car.roll += (Math.max(-0.11, Math.min(0.11, -st * car.v * 0.011 - ad * 0.25)) - car.roll) * Math.min(1, dt * 5); car.pitch += (Math.max(-0.06, Math.min(0.06, -(car.v - car.pv) / Math.max(dt, 1e-3) * 0.007)) - car.pitch) * Math.min(1, dt * 5); car.pv = car.v;
    const hx = Math.cos(car.ry), hz = -Math.sin(car.ry), fx = Math.cos(car.vd), fz = -Math.sin(car.vd), nx = car.x + fx * car.v * dt, nz = car.z + fz * car.v * dt, sg = Math.sign(car.v) || 1;
    if (col.blocked(nx + fx * 1.9 * sg, nz + fz * 1.9 * sg, 0.85) || col.blocked(nx, nz, 0.85)) car.v *= -0.25; else { car.x = nx; car.z = nz; }
    car.fuel = Math.max(0, car.fuel - Math.abs(car.v) * dt * 0.006);
    if (Math.abs(car.v) > 2.5) for (const z of zombies) { if (z.dead || z.floor !== player.floor) continue; const dx = z.p.x - (car.x + fx * 1.5 * sg), dz = z.p.z - (car.z + fz * 1.5 * sg); if (dx * dx + dz * dz < 2.9) { tmp.set(fx * sg + dx * 0.3, 0, fz * sg + dz * 0.3).normalize(); z.hit(Math.abs(car.v) * 9, tmp, Math.abs(car.v) * 1.1); sfx('hit'); } }
    player.p.set(car.x, 0, car.z); player.speed = 0; aim.set(hx, 0, hz); aimPt.copy(player.p).addScaledVector(aim, 10 + car.v); player.facing = Math.atan2(hx, hz); scatter(dt, car.x, car.z, 1.7, fx * car.v, fz * car.v);
    player.lit = false; torch.intensity = 0; cone.visible = false; laser.visible = ring.visible = false; mouseDown = false;
  }
  function updateCutaway(dt) {
    if (player.floor === 2) return; let any = false;
    for (const b of world.buildings) {
      let inside = player.p.x > b.x0 - 0.1 && player.p.x < b.x1 + 0.1 && player.p.z > b.z0 - 0.1 && player.p.z < b.z1 + 0.1;
      if (b.cond) inside = b.cond(inside, player);
      if (forceCut && forceCut[b.name] !== undefined) inside = forceCut[b.name] === true || (typeof forceCut[b.name] === 'number');
      any ||= inside; const tg = forceCut && typeof forceCut[b.name] === 'number' ? forceCut[b.name] : (inside ? 1 : 0);
      const nt = typeof forceCut?.[b.name] === 'number' ? tg : Math.max(0, Math.min(1, b.t + Math.sign(tg - b.t) * dt / 0.75)); if (nt === b.t && b.applied) continue; b.t = nt; b.applied = true; b.U.dis.value = b.t;
      for (const m of b.fade) { m.visible = b.t < 0.999; m.castShadow = m.userData.wasCast && b.t < 0.35; }
    }
    env.inside = any;
  }
  let lightPool = { update() {} };
  const drawList = [];
  const camFr = new THREE.Frustum(), camPV = new THREE.Matrix4(), camSph = new THREE.Sphere(new THREE.Vector3(), 2.2);
  // ---------------- performance: adaptive resolution + quality toggle (Q)
  let quality = qs.get('q') || 'auto', pr = Math.min(window.devicePixelRatio, 1), prMax = Math.min(window.devicePixelRatio, 1), ftAcc = 0, ftN = 0, ftT = 0, fastN = 0;
  function applyPR(v) { pr = Math.max(0.5, Math.min(prMax, v)); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); tilt.uniforms.uRes.value.set(innerWidth * pr, innerHeight * pr); }
  function setQuality(q) { quality = q; const low = q === 'low'; bloom.enabled = !low; tilt.uniforms.uN.value = low ? 8 : 20; torch.castShadow = !low; env.dir.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); if (env.dir.shadow.map) { env.dir.shadow.map.dispose(); env.dir.shadow.map = null; } applyPR(low ? Math.min(prMax, 0.8) : prMax); hud.toast(low ? '화질: 낮음 (Q)' : '화질: 자동 (Q)'); }
  function frame() {
    requestAnimationFrame(frame); if (manual) return;
    const now = performance.now(), raw = (now - last) / 1000, dt = started ? Math.min(0.05, raw) : 0; last = now;
    if (started && raw < 0.5) { ftAcc += raw; ftN++; ftT += raw; if (ftT > 1.2) { const avg = ftAcc / ftN; ftAcc = ftN = ftT = 0;
      if (avg > 1 / 38 && pr > 0.55) { fastN = 0; applyPR(pr - (avg > 1 / 22 ? 0.15 : 0.08)); } else if (avg < 1 / 57 && pr < prMax && quality !== 'low') { if (++fastN >= 4) { fastN = 0; applyPR(pr + 0.05); } } else fastN = 0;
      if (avg > 1 / 25 && pr <= 0.56 && quality === 'auto') setQuality('low'); } }
    tick(dt);
  }
  function tick(dt, render = true) {
    wetU.uTime.value += dt; rimU.value = env.night;
    for (const it of world.interact) if (it.cool > 0) { it.cool -= dt; if (it.cool <= 0 && it.mesh) it.mesh.visible = true; }
    updatePlayer(dt);
    car.g.position.set(car.x, 0.02 + Math.abs(car.roll) * 0.4, car.z); car.g.rotation.set(car.roll, car.ry, car.pitch, 'YXZ'); coneC.uniforms.uOp.value = (player.driving ? 0.07 : 0) * env.night; hcone.visible = player.driving;
    stepDoors(dt); if (!player.driving) scatter(dt, player.p.x, player.p.z, player.speed > 4.2 ? 0.55 : 0, vel.x, vel.z); stepLitter(dt);
    if (player.floor === 0 && player.speed > 0 && !player.driving) trail.stamp(player.p.x, player.p.z); for (const z of zombies) if (z.floor === 0 && z.speed > 0 && !z.dead) trail.stamp(z.p.x, z.p.z, 0.42); trail.flush(); const drv = player.driving ? 1 : 0;
    headL.intensity = drv * (140 + 420 * env.night); tailL.intensity = drv * 14; carHead.emissiveIntensity = drv ? 9 : 0.2; carTail.emissiveIntensity = drv ? 5 : 0.3;
    heroU.value.set(player.p.x, 0, player.p.z, player.driving ? 0 : 1); blob.position.set(player.p.x, player.p.y + 0.09, player.p.z); blob.visible = !player.driving;
    if (player.driving) aura.intensity = 0;
    camera.updateMatrixWorld();
    { const pk = ugK; ugK = Math.max(0, Math.min(1, ugK + (ugWant ? 1 : -1) * dt / 0.8)); if (pk === 0 && ugK > 0) sfx('whoosh'); if (pk === 1 && ugK < 1) sfx('whoosh'); const hid = ugK >= 1;
      if (hid !== surfHid) { surfHid = hid; for (const o of surface) { if (hid) { o.userData.vis = o.visible; o.visible = false; } else o.visible = o.userData.vis ?? true; } if (hid) hud.toast('지하철역'); }
      env.ugK = ugK; env.under = ugK > 0.5; env.surfR = hid ? 400 : 170 * ugK * ugK; world.subway.group.visible = player.p.y < -0.25 || ugK > 0; }
    // characters: always simulate on the active layer, but only draw the ones inside the camera view (skinned meshes are the heaviest thing in the frame)
    camFr.setFromProjectionMatrix(camPV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    drawList.length = 0;
    for (const z of zombies) { const act = z.floor === 2 ? world.subway.group.visible : !surfHid; if (act) z.update(dt, player, camera.quaternion, frozen);
      camSph.center.set(z.p.x, z.p.y + 0.9, z.p.z); const inView = act && camFr.intersectsSphere(camSph); z.h.root.visible = false; if (inView) { z._d = (z.p.x - player.p.x) ** 2 + (z.p.z - player.p.z) ** 2; drawList.push(z); } }
    // skinned characters are the most expensive thing to draw: cap how many are drawn, and only the nearest cast shadows
    drawList.sort((a, b) => a._d - b._d); const maxDraw = quality === 'low' ? 7 : 12, maxShadow = quality === 'low' ? 0 : 4;
    for (let i = 0; i < drawList.length && i < maxDraw; i++) { const z = drawList[i]; z.h.root.visible = true; const sh = i < maxShadow; if (z._sh !== sh) { z._sh = sh; z.h.root.traverse((o) => { if (o.isMesh) o.castShadow = sh; }); } }
    { // segmented health bar next to the zombie you are aiming at / just hit
      let tz = null, bd = 30; if (player.slot === 3 && !player.driving) { for (const z of zombies) { if (z.dead || z.floor !== player.floor) continue; tmp.subVectors(z.p, player.p); const al = tmp.dot(aim); if (al < 0.3 || al > bd) continue; if (Math.abs(tmp.x * aim.z - tmp.z * aim.x) < 0.6) { bd = al; tz = z; } } }
      if (!tz) for (const z of zombies) if (!z.dead && z.hitT > 0 && z.floor === player.floor && (!tz || z.hitT > tz.hitT)) tz = z;
      G.tz = tz; }
    while (events.length) sfx(events.pop());
    updateCutaway(dt);
    // camera follow with slight aim lead
    tmp.copy(player.p).addScaledVector(aim, Math.min(5, tmp2.set(aimPt.x - player.p.x, 0, aimPt.z - player.p.z).length() * 0.16));
    camT.lerp(tmp, Math.min(1, dt * 2.3));
    skyLook += ((keys.KeyV ? 1 : 0) - skyLook) * Math.min(1, dt * 4);
    camD += ((zoomD ?? (player.driving ? DIST + 12 : DIST)) - camD) * Math.min(1, zoomD ? 1 : dt * 2);
    { const cy = camO.yaw ?? YAW, cp = camO.pitch ?? PITCH; camT.x += camO.ox ?? 0; camT.z += camO.oz ?? 0; camera.position.set(camT.x - Math.sin(cy) * Math.cos(cp) * camD, camT.y + Math.sin(cp) * camD, camT.z + Math.cos(cy) * Math.cos(cp) * camD); }
    tmp.copy(camT).setY(camT.y + 1); if (skyLook > 0.001) { tmp2.copy(camera.position).addScaledVector(env.night > 0.5 ? env.moonDir : env.sunDir, 60); tmp2.y -= 5; tmp.lerp(tmp2, skyLook); } camera.lookAt(tmp);
    env.update(dt, camT, camera.position);
    if (world.flicker) for (const l of world.flicker) { const n = Math.sin(wetU.uTime.value * 31 + l.position.x) * Math.sin(wetU.uTime.value * 7.3 + l.position.z); l.intensity *= n > 0.25 ? 0.12 : 1; }
    lightPool.update(player.p);
    // interaction prompt
    near = null; let nd = 1e9; if (!player.driving) for (const it of world.interact) { if ((it.floor ?? 0) !== player.floor || (it.bat && it.cool > 0)) continue; const d = Math.hypot(it.x - player.p.x, it.z - player.p.z); if (d < it.r && d < nd) { nd = d; near = it; } }
    camera.updateMatrixWorld();
    { const nc = player.floor === 0 && (player.driving || Math.hypot(car.x - player.p.x, car.z - player.p.z) < 3.4);
      if (near) hud.prompt(tmp.set(near.x, player.p.y + (near.y ?? 2.3), near.z), camera, near.label); else if (nc) hud.prompt(tmp.set(car.x, 2.3, car.z), camera, player.driving ? '내리기' : '운전하기', 'E', true); else hud.prompt(tmp, camera, null);
      const tz = G.tz; hud.zbar(tz ? tmp2.set(tz.p.x, tz.p.y + (tz.crawler ? 0.5 : 1.25), tz.p.z) : tmp2, camera, tz ? tz.hp / tz.maxHp : 0, !!tz); }
    hud.pips(tmp2.copy(player.p).setY(player.p.y + 2.25), camera, player.ammo, player.slot === 3 && !player.driving);
    if (invOpen) { pv.h.root.rotation.y += dt * 0.7; animateHuman(pv.h, dt, 0, 'player'); pv.r.render(pv.s, pv.c); }
    hud.update(dt, g);
    tmp.copy(player.p).setY(player.p.y + 1).project(camera); tilt.uniforms.uFocus.value = tmp.y * 0.5 + 0.5; tilt.uniforms.uAmt.value = 1 - skyLook;
    finish.uniforms.uTime.value = wetU.uTime.value; finish.uniforms.uDay.value = env.dayF; finish.uniforms.uRain.value = env.rain;
    bloom.strength = 0.4 + 0.12 * env.night;
    env.dir.shadow.autoUpdate = false; if ((frames & 1) === 0 || dt === 0) env.dir.shadow.needsUpdate = true;
    if (render) composer.render(dt);
    frames++; G.frames = frames;
  }

  // ---------------- debug hooks
  function begin() { if (started) return; started = true; document.getElementById('start')?.remove(); try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
  document.getElementById('start')?.addEventListener('click', begin);
  const G = {
    log: [], key: (code, down = true) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })),
    start: begin, manual: (m = true) => { manual = m; }, step: (dt) => tick(dt), sim: (dt, n = 1) => { for (let i = 0; i < n; i++) tick(dt, false); },
    move: (dx, dz, run = false) => { dbgMove = dx === undefined ? null : [dx, dz, run]; }, setBattery: (v, n) => { player.battery = v; if (n !== undefined) player.batteries = n; refreshGear(); },
    poseZ: (i, state, t) => { const h = zombies[i].h; pose(h, state, 0); pose(h, state, h.act.getClip().duration * t); },
    ready: false, frames: 0, env, player, zombies, world, scene, camera, renderer,
    setTime: (h) => env.setTime(h), setRain: (v) => env.setRain(v), teleport: (x, z, f = 0) => { setUnder(f === 2); ugWant = f === 2; player.floor = f; player.y = floorY(f); player.p.set(x, player.y, z); vel.set(0, 0, 0); camT.copy(player.p); }, under: (on) => setUnder(on),
    aimAt: (x, z) => { forcedAim = new THREE.Vector3(x, 1, z); }, torch: (on) => { player.torchOn = !!on; }, slot: (i) => { player.slot = i; },
    zoom: (d) => { zoomD = d; }, cam: (o = {}) => { camO = o; if (o.dist) zoomD = o.dist; },
    label: (t) => { let el = document.getElementById('tlabel'); if (!el) { el = document.createElement('div'); el.id = 'tlabel'; el.style.cssText = 'position:absolute;left:calc(var(--u)*232);top:calc(var(--u)*50);font-size:calc(var(--u)*30);letter-spacing:calc(var(--u)*3);border-left:calc(var(--u)*5) solid var(--red);padding:calc(var(--u)*3) 0 0 calc(var(--u)*12);line-height:1;white-space:nowrap'; document.getElementById('hud').appendChild(el); } el.textContent = t || ''; el.style.display = t ? 'block' : 'none'; }, swing: () => { mouseDown = true; },
    loot, inv: (o) => toggleInv(o), car, drive: (on) => { if (!!on !== player.driving) { if (on) player.p.set(car.x + 2, 0, car.z + 2); enterExit(); } }, spinPreview: (a) => { pv.h.root.rotation.y = a; },
    freeze: (f = true) => { frozen = f; }, cut: (o) => { forceCut = o; }, walkPose: (p, sp = 3.1) => { walkPose = p ? [p, sp] : 0; },
    placeZombie: (i, x, z, face, pose = 1, chase = false, f = 0) => { const zz = zombies[i]; zz.floor = f; zz.state = chase ? 'chase' : zz.state; zz.p.set(x, floorY(f), z); zz.home.set(x, 0, z); zz.tgt.set(x, 0, z); zz.h.root.rotation.y = zz.face = face; zz.h.phase = pose; zz.speed = 0.6; zz.h.reach = chase ? 1 : 0.15; animateHuman(zz.h, 0, 0.6, 'zombie'); },
    stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs.length }),
  };
  if (qs.has('debug')) window.__game = G;
  lightPool = makeLightPool(scene, [aura, tailL, muzzle]); G.lightPool = lightPool;
  { // integrated GPUs (laptops) start in low quality; Q switches back
    let gpu = ''; try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { /* unknown */ }
    G.gpu = gpu; if (!qs.get('q') && /Intel|UHD|Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega|Mali|Adreno|Apple M|SwiftShader|llvmpipe/i.test(gpu) && !/RTX|GTX|RX \d/i.test(gpu)) setQuality('low');
    else if (qs.get('q') === 'low') setQuality('low'); }
  { const ld = document.getElementById('load'); ld.textContent = '데드 서머 — 셰이더 준비 중…'; tick(0, false); try { await renderer.compileAsync(scene, camera); } catch (e) { /* compiles on first frame instead */ } }
  document.getElementById('load').remove();
  frame();
  G.ready = true;
}
start().catch((e) => { console.error('BOOT FAILED', e); document.getElementById('load').textContent = '시작 실패: ' + e.message; });
