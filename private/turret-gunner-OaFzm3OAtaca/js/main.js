// Turret Gunner — beach level web prototype.
// Plain ES modules + three.js, no build step. Tunable data lives at the top of data.js.
import * as THREE from 'three';
import { WEAPONS, ENEMIES, UPGRADES, RARITY, buildWaves, MODIFIERS } from './data.js?v=3';
import { buildModels } from './models.js?v=3';
import { Audio } from './audio.js?v=3';
import { Particles } from './particles.js?v=3';

const DEG = Math.PI / 180;
const qs = new URLSearchParams(location.search);
const DEBUG_WAVE = parseInt(qs.get('wave') || '0', 10);
const GOD = qs.has('god');

// ------------------------------------------------------------------ world constants
const CAM_Y = 23.3;
const YAW_LIM = 75 * DEG, PITCH_MIN = -40 * DEG, PITCH_MAX = 60 * DEG;
const LANES = { L: -48, C: 0, R: 48 };

// Height of the ground at (x, d), where d = distance out from the emplacement (d = -z).
function groundH(x, d) {
  let h;
  if (d < 6) h = 21 - Math.max(0, d) * 0.02;
  else if (d < 26) { const t = (d - 6) / 20; h = 20.9 - 17.9 * (t * t * (3 - 2 * t)); }
  else if (d < 90) h = 3 - 2.5 * (d - 26) / 64;
  else if (d < 130) h = 0.5 - 2 * (d - 90) / 40;
  else h = -1.5 - Math.min(8, (d - 130) * 0.05);
  if (d > 26) h += Math.sin(x * 0.05) * 0.3 + Math.sin(x * 0.13 + d * 0.07) * 0.2;
  return h;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];

// ------------------------------------------------------------------ renderer / scene
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone) document.getElementById('ioshint').classList.remove('hidden');

const renderer = new THREE.WebGLRenderer({ antialias: !isTouch, powerPreference: 'high-performance' });
const maxDpr = isTouch ? 1.5 : 2;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, maxDpr));
renderer.setSize(innerWidth, innerHeight);
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 1600);
camera.rotation.order = 'YXZ';
camera.position.set(0, CAM_Y, 0);
scene.add(camera);

const SKY = { day: { top: 0x3f8fd0, horizon: 0xcfe6ee, fog: 0xc4dde4, hemi: 1.05, sun: 1.6 },
              night: { top: 0x0a1530, horizon: 0x2a3d5a, fog: 0x22324a, hemi: 0.45, sun: 0.35 } };
const hemi = new THREE.HemisphereLight(0xdff2ff, 0x8a7a55, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 1.6);
sun.position.set(90, 200, 140);
scene.add(sun);
scene.fog = new THREE.Fog(SKY.day.fog, 160, 900);
const boomLight = new THREE.PointLight(0xffa050, 0, 60, 1.6);
scene.add(boomLight);

// sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(SKY.day.top) }, horizon: { value: new THREE.Color(SKY.day.horizon) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float t = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(horizon, top, pow(t,0.7)),1.0); }'
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 12), skyMat);
scene.add(sky);

// ------------------------------------------------------------------ terrain
function buildTerrain() {
  const W = 760, D = 560, sx = 190, sz = 160;
  const g = new THREE.PlaneGeometry(W, D, sx, sz);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -D / 2 + 60); // z from +60 to -500
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grass = new THREE.Color(0x7a8f45), grass2 = new THREE.Color(0x92a352), dirt = new THREE.Color(0xa88a5a),
        sand = new THREE.Color(0xe8cf95), wet = new THREE.Color(0xc2a874), under = new THREE.Color(0x7fb5a0);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), d = -pos.getZ(i);
    const h = groundH(x, d);
    pos.setY(i, h);
    const n = (Math.sin(x * 0.31) * Math.cos(d * 0.27) + 1) * 0.5;
    if (d < 7) c.copy(grass).lerp(grass2, n);
    else if (d < 27) c.copy(dirt).lerp(grass, clamp((27 - d) / 20 - 0.2, 0, 1) * 0.7);
    else if (h > 0.6) c.copy(sand).offsetHSL(0, 0, (n - 0.5) * 0.05);
    else if (h > -0.4) c.copy(wet);
    else c.copy(under);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(m);
}
buildTerrain();

// ocean (flat-shaded low poly, CPU waves)
const oceanGeo = new THREE.PlaneGeometry(1800, 1100, 72, 40);
oceanGeo.rotateX(-Math.PI / 2);
oceanGeo.translate(0, 0, -90 - 550);
const oceanBase = Float32Array.from(oceanGeo.attributes.position.array);
const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshPhongMaterial({ color: 0x2aa3a8, flatShading: true, shininess: 60, specular: 0x88ccdd, transparent: true, opacity: 0.88 }));
scene.add(ocean);
const foam = new THREE.Mesh(new THREE.PlaneGeometry(760, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.08, -101);
scene.add(foam);
function updateOcean(t) {
  const p = oceanGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = oceanBase[i * 3], z = oceanBase[i * 3 + 2];
    p.array[i * 3 + 1] = Math.sin(x * 0.045 + t * 0.9) * 0.35 + Math.sin(z * 0.07 - t * 1.4) * 0.3;
  }
  p.needsUpdate = true;
  foam.material.opacity = 0.35 + Math.sin(t * 1.3) * 0.2;
  foam.position.z = -101 + Math.sin(t * 1.3) * 2.5;
}

const M = buildModels(THREE);

// props: hedgehogs, wire, seawall, sandbags, ships, clouds
function buildProps() {
  const dummy = new THREE.Object3D();
  const placeInstanced = (geo, mat, list) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => { dummy.position.set(t[0], t[1], t[2]); dummy.rotation.set(0, t[3] || 0, 0); dummy.scale.setScalar(t[4] || 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    scene.add(im); return im;
  };
  const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const hh = [];
  for (let i = 0; i < 46; i++) { const x = rand(-170, 170), d = rand(38, 85); hh.push([x, groundH(x, d) + 0.6, -d, rand(0, 3), rand(0.9, 1.2)]); }
  placeInstanced(M.hedgehog, vmat, hh);
  // wire posts and wire lines
  const posts = [], pts = [];
  for (let x = -170; x <= 170; x += 4) {
    const d = 20 + Math.sin(x * 0.2) * 1.0, y = groundH(x, d);
    posts.push([x, y, -d, 0, 1]);
    for (const hy of [0.35, 0.8]) {
      const nx = x + 4, nd = 20 + Math.sin(nx * 0.2) * 1.0, ny = groundH(nx, nd);
      pts.push(x, y + hy, -d, nx, ny + hy + 0.15 * Math.sin(x), -nd);
    }
  }
  placeInstanced(M.post, vmat, posts);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x3a3a34 })));
  // seawall with lane gaps
  const wall = [];
  for (let x = -200; x <= 200; x += 6) { if (Math.abs(x - LANES.L) < 8 || Math.abs(x - LANES.R) < 8 || Math.abs(x) < 7) continue; wall.push([x, groundH(x, 32) - 0.2, -32, 0, 1]); }
  placeInstanced(M.wall, vmat, wall);
  // sandbags around the emplacement (arc in front of the gun)
  const bags = [];
  for (let a = -110; a <= 110; a += 7.5) for (let row = 0; row < 3; row++) {
    const r = 3.4 + (row === 2 ? 0.05 : 0), ang = a * DEG + (row % 2 ? 3.75 * DEG : 0);
    bags.push([Math.sin(ang) * r, 21.12 + row * 0.33, -Math.cos(ang) * r, -ang, 1]);
  }
  placeInstanced(M.sandbag, vmat, bags);
  const crate = new THREE.Mesh(M.ammoCrate, vmat); crate.position.set(-1.6, 20.98, 1.0); crate.rotation.y = 0.4; scene.add(crate);
  const crate2 = crate.clone(); crate2.position.set(1.7, 20.98, 0.6); crate2.rotation.y = -0.3; scene.add(crate2);
  // distant ships and clouds
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(M.ship, vmat); s.position.set(rand(-600, 600), -0.5, -rand(650, 950)); s.rotation.y = rand(-0.4, 0.4) + (Math.random() < 0.5 ? Math.PI : 0); s.scale.setScalar(rand(1, 1.6)); scene.add(s); }
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x99aabb, flatShading: true, fog: false });
  for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(M.cloud, cloudMat); c.position.set(rand(-900, 900), rand(200, 330), -rand(300, 1100)); c.scale.set(rand(2, 4), rand(1, 1.6), rand(2, 3)); scene.add(c); }
}
buildProps();

// craters (pooled decals)
const craterMat = new THREE.MeshBasicMaterial({ color: 0x4a3a28, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const craters = []; let craterIdx = 0;
for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 10), craterMat); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); craters.push(m); }
function addCrater(p, r) { if (p.y < 0.2) return; const m = craters[craterIdx++ % craters.length]; m.visible = true; m.position.set(p.x, groundH(p.x, -p.z) + 0.06, p.z); m.scale.setScalar(r); }

const fx = new Particles(THREE, scene, camera, renderer);

// ------------------------------------------------------------------ guns (first person)
const gunRig = new THREE.Group(); camera.add(gunRig);
const gunModels = [M.gunMG(), M.gunCannon(), M.gunFlak()];
gunModels.forEach((g, i) => { g.visible = i === 0; gunRig.add(g); });
gunRig.position.set(0, -0.46, -0.2);
const flashTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.3, '#ffcf5a'); gr.addColorStop(1, 'rgba(255,120,20,0)');
  x.fillStyle = gr; x.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 12 : 32; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  x.fill(); return new THREE.CanvasTexture(c);
})();
const muzzleFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
muzzleFlash.visible = false; scene.add(muzzleFlash);

// tracers (pool)
const tracerGeo = new THREE.BoxGeometry(0.09, 0.09, 1); tracerGeo.translate(0, 0, -0.5);
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false });
const tracers = [];
for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(tracerGeo, tracerMat); m.visible = false; scene.add(m); tracers.push({ m, life: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(), dist: 0, t: 0, speed: 700, len: 7 }); }
function spawnTracer(from, to, len = 7, speed = 700) {
  const t = tracers.find(t => t.life <= 0); if (!t) return;
  t.from.copy(from); t.dir.subVectors(to, from); t.dist = t.dir.length(); t.dir.normalize(); t.t = 0; t.life = 1; t.len = len; t.speed = speed;
  t.m.visible = true; t.m.scale.set(1, 1, len); t.m.lookAt(t.m.position.copy(from).add(t.dir)); t.m.position.copy(from);
}
function updateTracers(dt) {
  for (const t of tracers) {
    if (t.life <= 0) continue;
    t.t += t.speed * dt;
    if (t.t - t.len > t.dist) { t.life = 0; t.m.visible = false; continue; }
    const head = Math.min(t.t, t.dist);
    t.m.position.copy(t.from).addScaledVector(t.dir, head);
    t.m.lookAt(t.m.position.x + t.dir.x, t.m.position.y + t.dir.y, t.m.position.z + t.dir.z);
    t.m.rotateY(Math.PI); // geometry extends along -Z, so the tail trails behind the head
    t.m.scale.z = Math.max(0.1, Math.min(t.len, head - Math.max(0, t.t - t.len)));
  }
}

// ------------------------------------------------------------------ game state
const settings = Object.assign({ sens: 1, stick: 1, vol: 0.7, invert: false, mode: 'auto' }, JSON.parse(localStorage.getItem('tg_settings') || '{}'));
// control mode: auto (by device), touch (on-screen controls), desktop (mouse + keyboard)
const touchMode = () => settings.mode === 'touch' || (settings.mode === 'auto' && isTouch);
function applyMode() { document.body.classList.toggle('touch', touchMode()); }
applyMode();
let medals = parseInt(localStorage.getItem('tg_medals') || '0', 10);
const audio = new Audio(settings.vol);

const S = {
  state: 'menu', // menu | wave | inter | end
  paused: false,
  wave: 0, maxWave: 11,
  hp: 100, scrap: 0, kills: 0, shots: 0, hits: 0, medalsRun: 0,
  upgrades: [], mods: [],
  weapon: 0, switchT: 0, switchTo: -1,
  ammo: [Infinity, 12, 60], belt: 100, reloadT: 0, cool: [0, 0, 0], mgCount: 0,
  strikeCd: 0,
  yaw: 0, pitch: -6 * DEG, recoil: 0, recoilYaw: 0, trauma: 0, zoom: false,
  firing: false, time: 0,
  schedule: [], waveT: 0, waveTotal: 1, modifier: null,
  repairCost: 25, rerollCost: 20, offers: [], picked: false,
  heartbeatT: 0,
};

// ---- stats (StatBlock: (base + flat) * prod(1 + pct))
const BASE_STATS = { dmg: 1, fireRate: 1, spread: 1, maxHp: 100, heal: 0, pierce: 0, burn: 0, explosive: 0, mortar: 0, lastStand: 0, wildfire: 0, belt: 100, shells: 12, flak: 60, switchTime: 0.4, scrapMul: 1, splash: 1 };
function stat(name) {
  let flat = 0, mul = 1;
  for (const id of S.upgrades) { const u = UPGRADES[id]; const m = u.mods[name]; if (!m) continue; if (m.flat) flat += m.flat; if (m.pct) mul *= 1 + m.pct; }
  return (BASE_STATS[name] + flat) * mul;
}
const has = id => S.upgrades.includes(id);

// ------------------------------------------------------------------ enemies
const enemies = [];
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3();

function spawnEnemy(type, opts = {}) {
  const def = ENEMIES[type];
  const obj = M.make(type);
  scene.add(obj.root);
  const e = { type, def, root: obj.root, parts: obj, mat: obj.mat, hp: def.hp * (opts.hpMul || 1), maxHp: def.hp * (opts.hpMul || 1),
    pos: obj.root.position, vel: new THREE.Vector3(), yaw: 0, state: 'adv', t: 0, atkT: rand(0.5, 1.5), dead: false, deadT: 0,
    burnT: 0, flashT: 0, lane: opts.lane || 'C', slotX: rand(-22, 22), slotD: rand(14, 19), stopD: def.stopD ? def.stopD + rand(-8, 8) : 0,
    telegraphT: 0, cargo: opts.cargo || 0, dropped: 0, hoverT: 0, attacks: 0, target: new THREE.Vector3(), counted: true, phase: Math.random() * 10 };
  const lx = LANES[e.lane] !== undefined ? LANES[e.lane] : rand(-60, 60);
  if (def.domain === 'ground') {
    const d = opts.d !== undefined ? opts.d : rand(104, 116);
    const x = opts.x !== undefined ? opts.x : lx + rand(-12, 12);
    e.pos.set(x, groundH(x, d), -d); e.laneX = opts.x !== undefined ? opts.x : lx;
  } else if (type === 'craft') {
    const x = lx + rand(-10, 10); e.pos.set(x, 0, -rand(300, 340)); e.landD = rand(118, 126);
  } else if (type === 'transport') {
    const side = Math.random() < 0.5 ? -1 : 1; e.dir = -side;
    e.pos.set(side * 340, rand(80, 96), -rand(50, 95)); e.dropX0 = rand(-90, -30); e.dropX1 = rand(30, 90);
    e.root.rotation.y = e.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  } else if (type === 'heli') {
    e.pos.set(rand(-120, 120), rand(20, 30), -rand(260, 300)); newHover(e); e.state = 'move';
  } else if (type === 'bomber') {
    e.pos.set(rand(-50, 50), rand(62, 75), -rand(380, 420)); e.state = 'run';
  } else if (type === 'para') {
    e.pos.copy(opts.at); e.state = 'fall';
  } else if (type === 'crate') {
    e.pos.set(rand(-40, 40), 62, -rand(30, 70)); e.state = 'fall';
  }
  enemies.push(e);
  return e;
}
function newHover(e) { e.target.set(rand(-70, 70), rand(26, 44), -rand(35, 80)); e.hoverT = rand(7, 10); e.attacks = 0; }

// world position of a hit sphere
function sphereCenter(e, s, out) {
  const c = Math.cos(e.root.rotation.y), sn = Math.sin(e.root.rotation.y);
  return out.set(e.pos.x + s[0] * c + s[2] * sn, e.pos.y + s[1], e.pos.z - s[0] * sn + s[2] * c);
}

function damagePlayer(n, from) {
  if (S.state !== 'wave' || GOD) return;
  S.hp = Math.max(0, S.hp - n);
  S.trauma = Math.min(1, S.trauma + 0.25 + n * 0.02);
  flashVignette(Math.min(1, 0.4 + n / 25));
  audio.hurt();
  if (S.hp <= 0) endRun(false);
}

function enemyDamage(e, amount, weaponIdx, hitMult = 1, burn = false) {
  if (e.dead) return 0;
  const cls = e.def.cls;
  const w = WEAPONS[weaponIdx];
  let dmg = amount * (w ? (w.vs[cls] ?? 1) : 1) * hitMult * stat('dmg');
  if (has('laststand') && S.hp < stat('maxHp') * 0.25) dmg *= 1.5;
  e.hp -= dmg; e.flashT = 0.07;
  if (burn && has('incendiary') && cls !== 'crate') e.burnT = 3;
  if (e.hp <= 0) killEnemy(e, true);
  return dmg;
}

function killEnemy(e, byPlayer) {
  if (e.dead) return;
  e.dead = true; e.deadT = 0;
  const def = e.def;
  if (e.type === 'crate') {
    if (byPlayer) { S.ammo[1] += 4; S.ammo[2] += 20; S.hp = Math.min(stat('maxHp'), S.hp + 10); banner('SUPPLIES', '+4 shells  +20 flak  +10 HP'); audio.pickup(); }
    fx.burst(e.pos, 'spark', 14); e.removeNow = true; return;
  }
  if (byPlayer) {
    S.kills++; S.scrap += Math.round(def.scrap * stat('scrapMul') * (S.modifier ? 1.5 : 1));
    hitMarker(true);
    if (e.burnT > 0 && has('wildfire')) for (const o of enemies) if (!o.dead && o !== e && o.def.cls === 'soft' && o.pos.distanceTo(e.pos) < 7) o.burnT = 3;
  }
  if (def.cls === 'soft') { fx.burst(tmpV.copy(e.pos).setY(e.pos.y + 1.4), 'dust', 8); e.mat.transparent = true; if (e.parts.chute) e.parts.chute.visible = false; }
  else { explode(tmpV.copy(e.pos).setY(e.pos.y + 1.5), def.cls === 'air' ? 5 : 6, 0, false); e.mat.color.setRGB(0.35, 0.33, 0.3); e.mat.transparent = true; }
  if (def.domain === 'air' && e.type !== 'para') { e.vel.set(e.vel.x * 0.6, -2, e.vel.z * 0.6); e.spin = rand(-2, 2); }
}

// ------------------------------------------------------------------ explosions and projectiles
function explode(p, radius, damage, playerOwned = true, weaponIdx = 1) {
  const water = p.y < 0.3 && -p.z > 95;
  fx.burst(p, water ? 'splash' : 'fire', Math.round(10 + radius * 2));
  fx.burst(p, 'smoke', Math.round(6 + radius));
  if (!water) fx.burst(p, 'dust', 6); else fx.burst(p, 'splash', 10);
  boomLight.position.copy(p).setY(p.y + 3); boomLight.intensity = 60 + radius * 25; boomLight.distance = radius * 8;
  const dist = p.distanceTo(camera.position);
  audio.boom(dist, radius);
  S.trauma = Math.min(1, S.trauma + clamp(radius * 3 / Math.max(10, dist), 0, 0.35));
  if (damage > 0) {
    for (const e of enemies) {
      if (e.dead) continue;
      let best = 1e9;
      for (const s of e.def.spheres) { const dd = sphereCenter(e, s, tmpV2).distanceTo(p) - s[3]; if (dd < best) best = dd; }
      if (best < radius) { enemyDamage(e, damage * (1 - 0.6 * Math.max(0, best) / radius), weaponIdx, 1, playerOwned); if (playerOwned) hitMarker(false); }
    }
  }
}

const shells = []; // cannon shells and flak rounds
const shellGeo = new THREE.SphereGeometry(0.22, 6, 4);
const shellMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false });
function fireShell(kind, from, dir) {
  const w = WEAPONS[kind === 'cannon' ? 1 : 2];
  const m = new THREE.Mesh(shellGeo, shellMat); m.position.copy(from); scene.add(m);
  if (kind === 'flak') m.scale.setScalar(0.7);
  shells.push({ kind, m, pos: m.position, vel: dir.clone().multiplyScalar(w.speed), life: kind === 'flak' ? 2.2 : 6, w, armed: 0 });
}
const prevP = new THREE.Vector3();
function updateShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    prevP.copy(s.pos);
    if (s.kind === 'cannon') s.vel.y -= 9.8 * dt;
    s.pos.addScaledVector(s.vel, dt); s.life -= dt; s.armed += dt;
    let burst = s.life <= 0, hitE = null;
    const segLen = prevP.distanceTo(s.pos);
    // enemy contact
    for (const e of enemies) {
      if (e.dead || burst) continue;
      if (s.kind === 'flak') {
        if (e.def.domain !== 'air' && e.type !== 'crate') continue;
        const fuse = 9 * stat('splash');
        if (segPointDist(prevP, s.pos, sphereCenter(e, e.def.spheres[0], tmpV)) < fuse + e.def.spheres[0][3] * 0.5) { burst = true; hitE = e; }
      } else {
        for (const sp of e.def.spheres) {
          if (segPointDist(prevP, s.pos, sphereCenter(e, sp, tmpV)) < sp[3] + 0.3) { burst = true; hitE = e; s.hitMult = sp[4] || 1; break; }
        }
      }
    }
    // ground / water
    const gh = groundH(s.pos.x, -s.pos.z);
    if (!burst && (s.pos.y <= gh || (s.pos.y <= 0 && -s.pos.z > 92))) burst = true;
    if (s.pos.y < -20 || segLen > 1e4) burst = true;
    if (burst) {
      if (s.kind === 'cannon') {
        if (hitE) { S.hits++; enemyDamage(hitE, s.w.damage, 1, s.hitMult || 1, true); hitMarker(false); }
        const r = s.w.splash * stat('splash');
        explode(s.pos, r, s.w.splashDmg, true, 1);
        addCrater(s.pos, r * 0.5);
      } else {
        if (hitE) S.hits++;
        flakBurst(s.pos, s.w);
      }
      scene.remove(s.m); shells.splice(i, 1);
    }
  }
}
function flakBurst(p, w) {
  const r = w.splash * stat('splash');
  fx.burst(p, 'flak', 14); fx.burst(p, 'smoke', 5);
  audio.flakPop(p.distanceTo(camera.position));
  for (const e of enemies) {
    if (e.dead) continue;
    const d = sphereCenter(e, e.def.spheres[0], tmpV2).distanceTo(p) - e.def.spheres[0][3];
    if (d < r) { enemyDamage(e, w.damage * (1 - 0.5 * Math.max(0, d) / r), 2, 1, true); hitMarker(false); }
  }
}
function segPointDist(a, b, p) {
  tmpV3.subVectors(b, a); const l2 = tmpV3.lengthSq();
  let t = l2 > 0 ? ((p.x - a.x) * tmpV3.x + (p.y - a.y) * tmpV3.y + (p.z - a.z) * tmpV3.z) / l2 : 0; t = clamp(t, 0, 1);
  const x = a.x + tmpV3.x * t - p.x, y = a.y + tmpV3.y * t - p.y, z = a.z + tmpV3.z * t - p.z;
  return Math.sqrt(x * x + y * y + z * z);
}

// enemy rockets / shells aimed at the player (visual, damage on arrival)
const incoming = [];
function launchAt(from, dmg, speed, kind) {
  const m = new THREE.Mesh(shellGeo, new THREE.MeshBasicMaterial({ color: kind === 'rocket' ? 0xffaa55 : 0xffffff, fog: false }));
  m.position.copy(from); scene.add(m);
  const target = new THREE.Vector3(rand(-2, 2), CAM_Y - rand(1, 3), rand(-3, -1.5));
  incoming.push({ m, from: from.clone(), target, t: 0, dur: from.distanceTo(target) / speed, dmg, kind });
}
function updateIncoming(dt) {
  for (let i = incoming.length - 1; i >= 0; i--) {
    const r = incoming[i]; r.t += dt;
    const k = Math.min(1, r.t / r.dur);
    r.m.position.lerpVectors(r.from, r.target, k); r.m.position.y += Math.sin(k * Math.PI) * (r.kind === 'shell' ? 8 : 1.5);
    if (r.kind === 'rocket' && Math.random() < 0.7) fx.emit(r.m.position, 'smoke', 1);
    if (k >= 1) { fx.burst(r.target, 'fire', 10); fx.burst(r.target, 'dust', 8); audio.boom(5, 3); damagePlayer(r.dmg); scene.remove(r.m); r.m.material.dispose(); incoming.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ ray casting (MG + crosshair)
const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc; if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc); return t > 0 ? t : -1;
}
function rayGround(o, d, maxT = 700) {
  let t = 0.5, prevAbove = true;
  while (t < maxT) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    const surf = Math.max(groundH(x, -z), -z > 92 ? 0 : -99);
    if (y < surf) {
      let a = t - Math.max(0.8, t * 0.02), b = t;
      for (let i = 0; i < 8; i++) { const m = (a + b) / 2; const yy = o.y + d.y * m, xx = o.x + d.x * m, zz = o.z + d.z * m; if (yy < Math.max(groundH(xx, -zz), -zz > 92 ? 0 : -99)) b = m; else a = m; }
      return b;
    }
    t += Math.max(0.8, t * 0.02);
  }
  return -1;
}
// returns sorted enemy hits before the ground
function castRay(o, d, wantAll = false) {
  const gT = rayGround(o, d);
  const hits = [];
  for (const e of enemies) {
    if (e.dead) continue;
    const bc = tmpV.copy(e.pos); bc.y += e.def.boundY;
    if (raySphere(o, d, bc, e.def.boundR) < 0) continue;
    let bestT = -1, mult = 1;
    for (const s of e.def.spheres) { const t = raySphere(o, d, sphereCenter(e, s, tmpV2), s[3]); if (t > 0 && (bestT < 0 || t < bestT)) { bestT = t; mult = s[4] || 1; } }
    if (bestT > 0 && (gT < 0 || bestT < gT)) hits.push({ e, t: bestT, mult });
  }
  hits.sort((a, b) => a.t - b.t);
  return { hits: wantAll ? hits : hits.slice(0, 1), groundT: gT };
}
function aimDir(out, spreadRad = 0) {
  out.set(0, 0, -1);
  if (spreadRad > 0) { out.x += (Math.random() - 0.5) * 2 * Math.tan(spreadRad); out.y += (Math.random() - 0.5) * 2 * Math.tan(spreadRad); out.normalize(); }
  return out.applyQuaternion(camera.quaternion);
}

// ------------------------------------------------------------------ firing
const muzzleW = new THREE.Vector3();
function fireWeapon(dt) {
  const wi = S.weapon, w = WEAPONS[wi];
  S.cool[wi] -= dt;
  if (S.switchT > 0) return;
  if (wi === 0 && S.reloadT > 0) return;
  if (!S.firing || S.cool[wi] > 0) return;
  if (wi > 0 && S.ammo[wi] <= 0) { if (S.cool[wi] <= -0.4) { audio.click(); S.cool[wi] = 0.3; } return; }
  S.cool[wi] = 1 / (w.rate * stat('fireRate'));
  gunModels[wi].userData.muzzle.getWorldPosition(muzzleW);
  showFlash(muzzleW, wi);
  const kick = w.recoil * (2 - Math.min(1.7, stat('spread')));
  S.recoil += kick * stat('spread'); S.recoilYaw += (Math.random() - 0.5) * kick * stat('spread');
  gunModels[wi].userData.kick = 1;
  S.trauma = Math.min(1, S.trauma + w.shake);
  S.shots++;
  const dir = aimDir(new THREE.Vector3(), w.spread * DEG * stat('spread'));
  if (wi === 0) {
    S.belt--; S.mgCount++;
    audio.mg();
    const { hits, groundT } = castRay(camera.position, dir, true);
    const pierce = 1 + Math.round(stat('pierce'));
    let endT = groundT > 0 ? groundT : 600;
    if (hits.length) {
      S.hits++;
      for (let i = 0; i < Math.min(pierce, hits.length); i++) {
        const h = hits[i];
        enemyDamage(h.e, w.damage, 0, h.mult, true);
        fx.burst(tmpV.copy(camera.position).addScaledVector(dir, h.t), h.e.def.cls === 'soft' ? 'dust' : 'spark', 3);
        if (i === Math.min(pierce, hits.length) - 1) endT = h.t;
      }
      hitMarker(false);
    }
    const end = tmpV.copy(camera.position).addScaledVector(dir, endT);
    if (!hits.length && groundT > 0) { const water = end.y < 0.25 && -end.z > 92; fx.burst(end, water ? 'splash' : 'dust', water ? 4 : 3); }
    if (has('explosive') && S.mgCount % 5 === 0 && (hits.length || groundT > 0)) explode(end.clone(), 3.5, 25, true, 0);
    if (S.mgCount % 2 === 0) spawnTracer(muzzleW, end);
    if (S.belt <= 0) { S.reloadT = 2; audio.reload(); }
  } else {
    S.ammo[wi]--;
    if (wi === 1) audio.cannon(); else audio.flak();
    // shells start at the muzzle, aimed so they converge on the crosshair line
    const from = muzzleW.clone();
    const aimPoint = tmpV.copy(camera.position).addScaledVector(dir, 60);
    const d2 = aimPoint.sub(from).normalize();
    fireShell(wi === 1 ? 'cannon' : 'flak', from, d2);
  }
}
let flashT = 0;
function showFlash(p, wi) {
  muzzleFlash.position.copy(p); muzzleFlash.quaternion.copy(camera.quaternion); muzzleFlash.rotateZ(Math.random() * 6);
  muzzleFlash.scale.setScalar(wi === 1 ? 2.2 : wi === 2 ? 1.2 : 1); muzzleFlash.visible = true; flashT = 0.045;
}

function switchWeapon(i) {
  if (S.state !== 'wave' || i === S.weapon || S.switchTo === i) return;
  S.switchTo = i; S.switchT = stat('switchTime'); audio.click();
  document.querySelectorAll('.wbtn[data-w]').forEach(b => b.classList.toggle('sel', +b.dataset.w === i));
}

function callStrike() {
  if (S.state !== 'wave' || !has('mortar') || S.strikeCd > 0) return;
  const dir = aimDir(new THREE.Vector3());
  const t = rayGround(camera.position, dir);
  if (t < 0) return;
  const p = camera.position.clone().addScaledVector(dir, t);
  if (-p.z < 20) return;
  S.strikeCd = 25; audio.whistle();
  for (let k = 0; k < 3; k++) setTimeout(() => { if (S.state !== 'wave') return; const q = p.clone().add(new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6))); q.y = Math.max(0, groundH(q.x, -q.z)); explode(q, 8, 200, true, 1); addCrater(q, 3); }, 1100 + k * 450);
}

// ------------------------------------------------------------------ enemy AI
function updateEnemies(dt) {
  let alive = 0;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.removeNow) { scene.remove(e.root); e.mat.dispose(); enemies.splice(i, 1); continue; }
    e.t += dt;
    // hit flash
    if (e.flashT > 0) { e.flashT -= dt; e.mat.emissive.setRGB(0.8, 0.8, 0.8); } else if (e.burnT > 0) { e.mat.emissive.setRGB(0.6, 0.2, 0); } else e.mat.emissive.setRGB(0, 0, 0);
    if (e.parts.light) e.parts.light.visible = (e.t * 4 % 1) < 0.5;
    if (e.dead) { if (updateDead(e, dt)) { scene.remove(e.root); e.mat.dispose(); enemies.splice(i, 1); } continue; }
    if (e.type !== 'crate' && e.counted) alive++;
    if (e.burnT > 0) { e.burnT -= dt; enemyDamage(e, 6 * dt, -1); if (Math.random() < dt * 8) fx.emit(tmpV.copy(e.pos).setY(e.pos.y + 1.6), 'fire', 1); if (e.dead) continue; }
    const fn = AI[e.def.ai]; fn(e, dt);
  }
  return alive;
}

function walkTo(e, dt, speedMul = 1) {
  const d = -e.pos.z;
  const k = clamp((105 - d) / (105 - e.slotD), 0, 1);
  const tx = lerp(e.laneX, e.slotX, k * k);
  let sp = e.def.speed * speedMul;
  const gy = groundH(e.pos.x, d);
  if (gy < -0.2) sp *= 0.5;            // shallow water
  else if (d < 21.5 && d > 18) sp *= 0.5; // wire
  else if (d > 6 && d < 26) sp *= 0.65;  // bluff climb
  else if (d > 31 && d < 33.5) sp *= 0.5; // seawall
  const dx = clamp(tx - e.pos.x, -sp * 0.7, sp * 0.7);
  const dz = sp;
  e.pos.x += dx * dt; e.pos.z += dz * dt;
  e.pos.y = groundH(e.pos.x, -e.pos.z);
  e.root.rotation.y = Math.atan2(dx, dz);
  return sp;
}
function animLegs(e, sp, dt) {
  if (!e.parts.legL) return;
  e.phase += dt * sp * 2.2;
  const a = Math.sin(e.phase) * 0.6 * Math.min(1, sp);
  e.parts.legL.rotation.x = a; e.parts.legR.rotation.x = -a;
  e.parts.body.position.y = Math.abs(Math.cos(e.phase)) * 0.08;
}
function faceCam(e) { e.root.rotation.y = Math.atan2(camera.position.x - e.pos.x, camera.position.z - e.pos.z); }
function rifleFlash(e) { fx.emit(tmpV.copy(e.pos).setY(e.pos.y + 2.5).addScaledVector(tmpV2.set(Math.sin(e.root.rotation.y), 0, Math.cos(e.root.rotation.y)), 1), 'muzzle', 1); }

const AI = {
  infantry(e, dt) {
    const d = -e.pos.z, def = e.def;
    if (e.state === 'adv') {
      const sp = walkTo(e, dt); animLegs(e, sp, dt);
      if (def.rangedDmg && d < def.range) {
        e.atkT -= dt;
        if (e.atkT <= 0) { e.atkT = def.interval + rand(-0.3, 0.5); rifleFlash(e); audio.rifle(e.pos.distanceTo(camera.position)); damagePlayer(def.rangedDmg); }
      }
      if (d <= e.slotD) { e.state = 'atk'; e.atkT = 0.6; }
    } else {
      faceCam(e); animLegs(e, 0.3, dt);
      e.atkT -= dt;
      if (e.type === 'sapper') { explode(tmpV.copy(e.pos).setY(e.pos.y + 1), 4, 0, false); damagePlayer(def.meleeDmg); e.counted = false; killEnemy(e, false); e.removeNow = true; return; }
      if (e.atkT <= 0) { e.atkT = def.meleeInterval; e.parts.body.rotation.x = -0.5; damagePlayer(def.meleeDmg); audio.thud(); }
      e.parts.body.rotation.x *= 0.85;
    }
  },
  vehicle(e, dt) {
    const d = -e.pos.z, def = e.def;
    if (e.state === 'adv') {
      walkTo(e, dt);
      if (d <= e.stopD) { e.state = 'atk'; e.atkT = rand(1, 2); }
    } else {
      // turret tracks the player
      if (e.parts.turret) e.parts.turret.rotation.y = lerp(e.parts.turret.rotation.y, Math.atan2(camera.position.x - e.pos.x, camera.position.z - e.pos.z) - e.root.rotation.y, 0.05);
      e.atkT -= dt;
      if (e.type === 'boss') { e.pos.z += def.speed * 0.5 * dt * (d > 34 ? 1 : 0); e.pos.y = groundH(e.pos.x, -e.pos.z); if (d < 55) { e.mgT = (e.mgT || 0) - dt; if (e.mgT <= 0) { e.mgT = 1; rifleFlash(e); damagePlayer(3); } } }
      if (def.telegraph && e.telegraphT <= 0 && e.atkT <= def.telegraph) { e.telegraphT = def.telegraph; audio.whistle(); fx.emit(tmpV.copy(e.pos).setY(e.pos.y + 2.4), 'glow', 1); }
      if (e.telegraphT > 0) e.telegraphT -= dt;
      if (e.atkT <= 0) {
        e.atkT = def.interval + rand(-0.2, 0.4); e.telegraphT = 0;
        const mp = tmpV.copy(e.pos).setY(e.pos.y + 2.2);
        fx.burst(mp, 'fire', 6); fx.burst(mp, 'smoke', 4);
        audio.boom(e.pos.distanceTo(camera.position), 1.5);
        if (def.dmg >= 10) launchAt(mp, def.dmg, 90, 'shell'); else { rifleFlash(e); damagePlayer(def.dmg); }
      }
    }
    e.root.position.y = groundH(e.pos.x, -e.pos.z) + Math.sin(e.t * 9) * 0.03;
  },
  craft(e, dt) {
    const d = -e.pos.z;
    e.pos.y = Math.sin(e.t * 1.7) * 0.25 - 0.3; e.root.rotation.z = Math.sin(e.t * 1.3) * 0.03;
    if (e.state === 'adv') { e.pos.z += 9 * dt; if (d <= e.landD) { e.state = 'unload'; e.t = 0; } }
    else if (e.state === 'unload') {
      e.parts.ramp.rotation.x = Math.min(1, e.t / 1.2) * 1.3;
      if (e.t > 1.2 && e.dropped < e.cargo && e.t > 1.2 + e.dropped * 0.35) {
        e.dropped++;
        const r = spawnEnemy('rifleman', { x: e.pos.x + rand(-2, 2), d: d - 5, lane: e.lane });
        r.laneX = e.pos.x;
      }
      if (e.dropped >= e.cargo && e.t > 6) { e.state = 'leave'; }
    } else { e.parts.ramp.rotation.x *= 0.95; e.pos.z -= 7 * dt; if (d > 320) { e.removeNow = true; e.counted = false; } }
  },
  transport(e, dt) {
    e.vel.set(e.dir * e.def.speed, 0, 0);
    e.pos.addScaledVector(e.vel, dt);
    e.root.rotation.z = Math.sin(e.t * 0.8) * 0.04;
    if (e.parts.props) e.parts.props.forEach(p => p.rotation.z += dt * 40);
    if (e.dropped < e.cargo) {
      const x0 = e.dir > 0 ? e.dropX0 : e.dropX1, x1 = e.dir > 0 ? e.dropX1 : e.dropX0;
      const prog = (e.pos.x - x0) / (x1 - x0);
      if (prog >= e.dropped / e.cargo && prog <= 1.2) { e.dropped++; spawnEnemy('para', { at: tmpV.copy(e.pos).setY(e.pos.y - 3) }); }
    }
    if (Math.abs(e.pos.x) > 360) { e.removeNow = true; e.counted = false; }
  },
  para(e, dt) {
    if (e.state === 'fall') {
      e.pos.y -= e.def.speed * dt; e.pos.x += Math.sin(e.t * 0.9 + e.phase) * 1.2 * dt;
      e.root.rotation.z = Math.sin(e.t * 0.9 + e.phase) * 0.12;
      const g = groundH(e.pos.x, -e.pos.z);
      if (e.pos.y <= g) {
        // landed: becomes a rifleman
        e.pos.y = g; e.root.rotation.z = 0; e.state = 'adv'; e.parts.chute.visible = false;
        e.def = ENEMIES.rifleman_para; e.laneX = e.pos.x;
      }
    }
  },
  heli(e, dt) {
    if (e.parts.rotor) e.parts.rotor.rotation.y += dt * 30;
    const to = tmpV.subVectors(e.target, e.pos); const dist = to.length();
    if (e.state === 'move') {
      const sp = e.def.speed; e.pos.addScaledVector(to.normalize(), Math.min(dist, sp * dt));
      e.root.rotation.y = lerp(e.root.rotation.y, Math.atan2(to.x, to.z), 0.05); e.root.rotation.x = 0.15;
      if (dist < 2) { e.state = 'hover'; e.atkT = 1.5; }
    } else {
      e.root.rotation.x *= 0.95; e.pos.y += Math.sin(e.t * 2) * 0.02;
      const want = Math.atan2(camera.position.x - e.pos.x, camera.position.z - e.pos.z); e.root.rotation.y = lerp(e.root.rotation.y, want, 0.05);
      e.atkT -= dt; e.hoverT -= dt;
      if (e.atkT <= e.def.telegraph && !e.tele) { e.tele = true; fx.burst(tmpV.copy(e.pos).setY(e.pos.y - 0.5), 'smoke', 6); }
      if (e.atkT <= 0) {
        e.tele = false; e.atkT = e.def.interval; e.attacks++;
        audio.rocket(e.pos.distanceTo(camera.position));
        launchAt(tmpV.copy(e.pos).setY(e.pos.y - 0.8), e.def.dmg, 70, 'rocket');
      }
      if (e.hoverT <= 0 || e.attacks >= 2) { newHover(e); e.state = 'move'; }
    }
  },
  bomber(e, dt) {
    e.vel.set(0, 0, e.def.speed); e.pos.addScaledVector(e.vel, dt);
    if (e.parts.props) e.parts.props.forEach(p => p.rotation.z += dt * 40);
    if (!e.bombed && -e.pos.z < 10) { e.bombed = true; for (let k = 0; k < 4; k++) setTimeout(() => { fx.burst(new THREE.Vector3(rand(-15, 15), 20, rand(-12, 6)), 'fire', 18); audio.boom(15, 6); }, k * 150); damagePlayer(e.def.dmg); S.trauma = 1; }
    if (-e.pos.z < -200) { e.removeNow = true; e.counted = false; }
  },
  crate(e, dt) {
    if (e.state === 'fall') { e.pos.y -= 4 * dt; e.root.rotation.z = Math.sin(e.t) * 0.1; const g = groundH(e.pos.x, -e.pos.z); if (e.pos.y <= g) { e.pos.y = g; e.state = 'land'; e.t = 0; e.parts.chute.visible = false; } }
    else if (e.t > 8) { e.removeNow = true; }
  },
};

function updateDead(e, dt) {
  e.deadT += dt;
  if (e.def.cls === 'soft') {
    if (e.state === 'fall' && e.type === 'para') { e.pos.y -= 12 * dt; const g = groundH(e.pos.x, -e.pos.z); if (e.pos.y > g) return false; e.pos.y = g; e.state = 'down'; e.deadT = 0.35; }
    e.root.rotation.x = -Math.min(1, e.deadT / 0.35) * 1.45;
    if (e.deadT > 0.6) e.mat.opacity = Math.max(0, 1 - (e.deadT - 0.6) / 0.9);
    return e.deadT > 1.5;
  }
  if (e.def.domain === 'air') {
    e.vel.y -= 14 * dt; e.pos.addScaledVector(e.vel, dt); e.root.rotation.z += (e.spin || 1) * dt; e.root.rotation.x += 0.3 * dt;
    if (Math.random() < 0.8) fx.emit(e.pos, 'smoke', 2);
    if (Math.random() < 0.3) fx.emit(e.pos, 'fire', 1);
    const g = Math.max(groundH(e.pos.x, -e.pos.z), -e.pos.z > 92 ? 0 : -99);
    if (e.pos.y <= g) { explode(e.pos.clone(), 7, 0, false); return true; }
    return e.deadT > 12;
  }
  if (Math.random() < 0.4) fx.emit(tmpV.copy(e.pos).setY(e.pos.y + 2), 'smoke', 1);
  if (e.type === 'craft') e.pos.y -= dt * 0.8;
  if (e.deadT > 2.5) e.mat.opacity = Math.max(0, 1 - (e.deadT - 2.5) / 1.5);
  return e.deadT > 4;
}

// ------------------------------------------------------------------ waves
const WAVES = buildWaves();
function startWave(n) {
  S.wave = n; S.state = 'wave'; S.waveT = 0;
  const w = WAVES[n - 1];
  S.modifier = null;
  if (n >= 4 && n <= 10 && Math.random() < 0.3) S.modifier = pick(MODIFIERS);
  const groups = S.modifier ? S.modifier.apply(w.groups.map(g => ({ ...g }))) : w.groups;
  S.schedule = [];
  let total = 0;
  for (const g of groups) for (let k = 0; k < g.count; k++) {
    const cargo = g.type === 'craft' ? 6 : g.type === 'transport' ? 6 + ((Math.random() * 5) | 0) : 0;
    S.schedule.push({ at: g.start + k * g.interval + rand(0, 0.4), type: g.type, lane: g.lane === '*' ? pick(['L', 'C', 'R']) : g.lane, cargo });
    total += g.type === 'transport' || g.type === 'craft' ? cargo + 1 : 1;
  }
  for (let k = 0; k < (n === 11 ? 3 : 1 + (n > 5)); k++) S.schedule.push({ at: rand(8, 28) + k * 12, type: 'crate', lane: 'C' });
  S.schedule.sort((a, b) => a.at - b.at);
  S.waveTotal = total;
  S.ammo[1] = Math.round(stat('shells')) + (n === 11 ? 10 : 0); S.ammo[2] = Math.round(stat('flak'));
  S.belt = Math.round(stat('belt')); S.reloadT = 0;
  applyAtmosphere(S.modifier && S.modifier.id);
  document.getElementById('wavetext').textContent = n === 11 ? 'BOSS WAVE' : `WAVE ${n} / 10`;
  document.getElementById('modtext').textContent = S.modifier ? S.modifier.name.toUpperCase() : '';
  banner(n === 11 ? 'BOSS WAVE' : `WAVE ${n}`, S.modifier ? S.modifier.name + ': ' + S.modifier.desc : (n === 1 ? 'Hold the beach' : ''));
  audio.horn();
}
function pendingCount() { let c = 0; for (const s of S.schedule) c += s.type === 'crate' ? 0 : (s.cargo ? s.cargo + 1 : 1); return c; }
function updateWave(dt) {
  S.waveT += dt;
  while (S.schedule.length && S.schedule[0].at <= S.waveT) {
    const s = S.schedule.shift();
    spawnEnemy(s.type, { lane: s.lane, cargo: s.cargo, hpMul: 1 + Math.max(0, S.wave - 5) * 0.06 });
  }
  let alive = 0, pendingCargo = 0;
  for (const e of enemies) if (!e.dead && e.counted && e.type !== 'crate') { alive++; if (e.cargo) pendingCargo += e.cargo - e.dropped; }
  const remaining = alive + pendingCargo + pendingCount();
  setBar('enemyfill', remaining / Math.max(1, S.waveTotal));
  if (remaining === 0 && S.schedule.length === 0) waveCleared();
}

function waveCleared() {
  S.state = 'inter'; S.firing = false;
  const bonus = 20 + S.wave * 5;
  S.scrap += bonus;
  S.medalsRun += 1;
  const heal = stat('heal');
  if (heal) S.hp = Math.min(stat('maxHp'), S.hp + heal);
  if (S.wave >= 11) { S.medalsRun += 5; return endRun(true); }
  S.rerollCost = 20; S.picked = false;
  rollOffers();
  setTimeout(() => { if (S.state === 'inter') showInter(bonus, heal); }, 900);
  banner('WAVE CLEARED', `+${bonus} scrap`);
  if (document.pointerLockElement) document.exitPointerLock();
}

function rollOffers() {
  const pool = Object.keys(UPGRADES).filter(id => {
    const u = UPGRADES[id];
    if (u.unique && has(id)) return false;
    if (u.requires && !has(u.requires)) return false;
    if (u.rarity === 'legendary' && S.wave < 5) return false;
    return true;
  });
  const offers = [];
  for (let k = 0; k < 3 && pool.length; k++) {
    const r = Math.random() * 100; let rar = r < 60 ? 'common' : r < 90 ? 'rare' : r < 99 ? 'epic' : 'legendary';
    let cand = pool.filter(id => UPGRADES[id].rarity === rar && !offers.includes(id));
    if (!cand.length) cand = pool.filter(id => !offers.includes(id));
    if (!cand.length) break;
    offers.push(pick(cand));
  }
  S.offers = offers;
}

// ------------------------------------------------------------------ UI
const $ = id => document.getElementById(id);
function show(id, on) { $(id).classList.toggle('hidden', !on); }
function setBar(id, f) { $(id).style.width = (clamp(f, 0, 1) * 100).toFixed(1) + '%'; }
let bannerTimer = 0;
function banner(title, sub = '') { const b = $('banner'); b.innerHTML = title + (sub ? `<small>${sub}</small>` : ''); b.style.opacity = 1; clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.style.opacity = 0, 2200); }
let hmT = 0;
function hitMarker(kill) { const h = $('hitmarker'); h.classList.toggle('kill', !!kill || h.classList.contains('kill') && hmT > 0); hmT = kill ? 0.25 : 0.12; h.style.opacity = 1; if (kill) audio.kill(); else audio.tick(); }
let vigT = 0;
function flashVignette(a) { vigT = Math.max(vigT, a); }

function showInter(bonus, heal) {
  show('inter', true); show('hud', false);
  $('intertitle').textContent = `WAVE ${S.wave} CLEARED`;
  $('intersub').innerHTML = `+${bonus} scrap${heal ? `, +${heal} HP from Field dressing` : ''} &middot; HP ${Math.ceil(S.hp)}/${stat('maxHp')} &middot; <b>${S.scrap} scrap</b> &middot; Pick one upgrade`;
  renderCards();
}
function renderCards() {
  const c = $('cards'); c.innerHTML = '';
  S.offers.forEach(id => {
    const u = UPGRADES[id];
    const b = document.createElement('button');
    b.className = `card ${u.rarity}` + (S.picked ? (S.picked === id ? ' picked' : ' dim') : '');
    b.innerHTML = `<span class="r">${u.rarity.toUpperCase()} &middot; ${u.cat}</span><span class="n">${u.name}</span><span class="d">${u.desc}</span>`;
    b.disabled = !!S.picked;
    b.onclick = () => { if (S.picked) return; S.picked = id; S.upgrades.push(id); if (id === 'sandbag') S.hp += 25; audio.pickup(); renderCards(); };
    c.appendChild(b);
  });
  $('rerollbtn').textContent = `REROLL (${S.rerollCost})`;
  $('rerollbtn').disabled = !!S.picked || S.scrap < S.rerollCost;
  const missing = stat('maxHp') - S.hp;
  $('repairbtn').textContent = `REPAIR +25 HP (${S.repairCost})`;
  $('repairbtn').disabled = S.scrap < S.repairCost || missing < 1;
  $('nextbtn').textContent = S.wave === 10 ? 'START BOSS WAVE' : `START WAVE ${S.wave + 1}`;
  $('nextbtn').disabled = !S.picked && S.offers.length > 0;
  $('intersub').innerHTML = $('intersub').innerHTML.replace(/<b>\d+ scrap<\/b>/, `<b>${S.scrap} scrap</b>`).replace(/HP \d+\/\d+/, `HP ${Math.ceil(S.hp)}/${stat('maxHp')}`);
}
$('rerollbtn').onclick = () => { if (S.scrap < S.rerollCost || S.picked) return; S.scrap -= S.rerollCost; S.rerollCost += 10; rollOffers(); audio.click(); renderCards(); };
$('repairbtn').onclick = () => { if (S.scrap < S.repairCost) return; S.scrap -= S.repairCost; S.repairCost += 10; S.hp = Math.min(stat('maxHp'), S.hp + 25); audio.pickup(); renderCards(); };
$('nextbtn').onclick = () => { show('inter', false); show('hud', true); resetGunState(); startWave(S.wave + 1); lockPointer(); };

function endRun(victory) {
  S.state = 'end'; S.firing = false;
  medals += S.medalsRun; localStorage.setItem('tg_medals', medals);
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(() => {
    show('hud', false); show('end', true);
    $('endtitle').textContent = victory ? 'BEACH HELD' : 'EMPLACEMENT LOST';
    const acc = S.shots ? Math.round(S.hits / S.shots * 100) : 0;
    const cleared = victory ? 11 : S.wave - 1;
    $('endstats').innerHTML = `Waves cleared <b>${cleared === 11 ? '10 + boss' : cleared}</b><br>Kills <b>${S.kills}</b> &middot; Accuracy <b>${acc}%</b><br>Upgrades <b>${S.upgrades.length}</b><br>Medals earned <b>${S.medalsRun}</b> (total ${medals})`;
  }, victory ? 1500 : 1200);
  if (!victory) { S.trauma = 1; for (let k = 0; k < 6; k++) setTimeout(() => { fx.burst(new THREE.Vector3(rand(-6, 6), 22, rand(-6, 0)), 'fire', 20); audio.boom(4, 6); }, k * 120); }
}

function resetGunState() {
  S.weapon = S.switchTo >= 0 ? S.switchTo : S.weapon; S.switchTo = -1; S.switchT = 0; S.cool = [0, 0, 0];
  gunModels.forEach((g, i) => g.visible = i === S.weapon);
}

function newRun() {
  for (const e of enemies) scene.remove(e.root); enemies.length = 0;
  for (const s of shells) scene.remove(s.m); shells.length = 0;
  for (const r of incoming) scene.remove(r.m); incoming.length = 0;
  Object.assign(S, { hp: 100, scrap: 0, kills: 0, shots: 0, hits: 0, medalsRun: 0, upgrades: [], weapon: 0, switchTo: -1, switchT: 0, yaw: 0, pitch: -6 * DEG, trauma: 0, strikeCd: 0, repairCost: 25, zoom: false });
  document.querySelectorAll('.wbtn[data-w]').forEach(b => b.classList.toggle('sel', +b.dataset.w === 0));
  resetGunState();
  show('menu', false); show('end', false); show('hud', true);
  const start = DEBUG_WAVE > 0 ? Math.min(11, DEBUG_WAVE) : 1;
  startWave(start);
  lockPointer();
}

function applyAtmosphere(mod) {
  const night = mod === 'night', fog = mod === 'fog';
  const P = night ? SKY.night : SKY.day;
  skyMat.uniforms.top.value.set(P.top); skyMat.uniforms.horizon.value.set(fog ? 0xb8c4c8 : P.horizon);
  scene.fog.color.set(fog ? 0xb8c4c8 : P.fog); scene.fog.near = fog ? 25 : 160; scene.fog.far = fog ? 210 : 900;
  hemi.intensity = P.hemi; sun.intensity = P.sun;
  S.night = night;
}

// ------------------------------------------------------------------ input
const canvas = renderer.domElement;
function lockPointer() { if (!touchMode() && canvas.requestPointerLock && S.state === 'wave') { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } }
function aimBy(dx, dy, scale) {
  const fovK = camera.fov / 60;
  S.yaw = clamp(S.yaw - dx * scale * settings.sens * fovK, -YAW_LIM, YAW_LIM);
  S.pitch = clamp(S.pitch - dy * scale * settings.sens * fovK * (settings.invert ? -1 : 1), PITCH_MIN, PITCH_MAX);
}
let mouseDrag = false;
document.addEventListener('mousemove', e => {
  if (S.state !== 'wave' || S.paused) return;
  if (document.pointerLockElement === canvas) aimBy(e.movementX, e.movementY, 0.0022);
  else if (mouseDrag) aimBy(e.movementX, e.movementY, 0.004);
});
canvas.addEventListener('mousedown', e => {
  if (touchMode() || S.state !== 'wave' || S.paused) return;
  if (document.pointerLockElement !== canvas) { lockPointer(); mouseDrag = true; }
  if (e.button === 0) S.firing = true;
  if (e.button === 2) callStrike();
});
document.addEventListener('mouseup', e => { if (e.button === 0) S.firing = false; mouseDrag = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('wheel', e => { if (S.state === 'wave') switchWeapon(((S.switchTo >= 0 ? S.switchTo : S.weapon) + (e.deltaY > 0 ? 1 : 2)) % 3); }, { passive: true });
document.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.key === '1' || e.key === '2' || e.key === '3') switchWeapon(+e.key - 1);
  if (e.key === 'r' || e.key === 'R') callStrike();
  if (e.key === 'Shift') S.zoom = true;
  if (e.key === 'Escape' && S.state === 'wave' && !document.pointerLockElement) togglePause();
  if (e.key === 'p' || e.key === 'P') togglePause();
});
document.addEventListener('keyup', e => { if (e.key === 'Shift') S.zoom = false; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && S.state === 'wave' && !S.paused && !touchMode()) { S.firing = false; togglePause(true); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && S.state === 'wave' && !S.paused) togglePause(true); });

// touch: drag anywhere to aim, hold FIRE to shoot (FIRE can also be dragged to aim)
const touches = new Map();
const fireBtn = $('firebtn');
const stickEl = $('stick'), knobEl = $('stickknob');
const stick = { id: null, cx: 0, cy: 0, nx: 0, ny: 0 };
const STICK_R = 50;
function resetStick() { stick.id = null; stick.nx = stick.ny = 0; stickEl.style.left = stickEl.style.top = ''; stickEl.style.bottom = ''; stickEl.classList.remove('active'); knobEl.style.transform = ''; }
function onTouchStart(ev) {
  if (S.state !== 'wave' || S.paused) return;
  let handled = false;
  for (const t of ev.changedTouches) {
    const el = document.elementFromPoint(t.clientX, t.clientY);
    if (el && el.closest('button')) continue; // let buttons get their normal tap
    handled = true;
    if (el && el.closest('#stickzone') && stick.id === null) {
      // floating stick: it centers where the thumb lands inside the bottom-left zone
      stick.id = t.identifier; stick.cx = t.clientX; stick.cy = t.clientY;
      const r = stickEl.offsetWidth / 2, zr = $('stickzone').getBoundingClientRect();
      stickEl.style.left = (t.clientX - zr.left - r) + 'px'; stickEl.style.top = (t.clientY - zr.top - r) + 'px'; stickEl.style.bottom = 'auto';
      stickEl.classList.add('active');
      continue;
    }
    const isFire = el && el.closest('#firebtn');
    touches.set(t.identifier, { x: t.clientX, y: t.clientY, fire: !!isFire });
    if (isFire) { S.firing = true; fireBtn.classList.add('on'); }
  }
  if (handled) ev.preventDefault();
}
function onTouchMove(ev) {
  for (const t of ev.changedTouches) {
    if (t.identifier === stick.id) {
      let dx = t.clientX - stick.cx, dy = t.clientY - stick.cy;
      const len = Math.hypot(dx, dy); if (len > STICK_R) { dx *= STICK_R / len; dy *= STICK_R / len; }
      stick.nx = dx / STICK_R; stick.ny = dy / STICK_R;
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      continue;
    }
    const s = touches.get(t.identifier); if (!s) continue;
    const dx = t.clientX - s.x, dy = t.clientY - s.y; s.x = t.clientX; s.y = t.clientY;
    if (S.state === 'wave' && !S.paused) aimBy(dx, dy, (camera.fov * DEG) / innerHeight * 1.15);
  }
  ev.preventDefault();
}
function onTouchEnd(ev) {
  for (const t of ev.changedTouches) {
    if (t.identifier === stick.id) { resetStick(); continue; } const s = touches.get(t.identifier); if (s && s.fire) { S.firing = false; fireBtn.classList.remove('on'); } touches.delete(t.identifier); }
  if (![...touches.values()].some(s => s.fire)) { S.firing = false; fireBtn.classList.remove('on'); }
}
for (const el of [canvas, $('hud')]) {
  el.addEventListener('touchstart', onTouchStart, { passive: false });
}
document.addEventListener('touchmove', onTouchMove, { passive: false });
document.addEventListener('touchend', onTouchEnd); document.addEventListener('touchcancel', onTouchEnd);

document.querySelectorAll('.wbtn[data-w]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); switchWeapon(+b.dataset.w); }));
$('strikebtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); callStrike(); });
$('zoombtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); S.zoom = !S.zoom; $('zoombtn').classList.toggle('on', S.zoom); });
$('pausebtn').addEventListener('click', () => togglePause());
$('pausebtn').addEventListener('touchend', e => { e.preventDefault(); togglePause(); });

function togglePause(force) {
  if (S.state !== 'wave') return;
  S.paused = force === true ? true : !S.paused;
  S.firing = false; fireBtn.classList.remove('on'); touches.clear(); resetStick();
  if (S.paused && document.pointerLockElement) document.exitPointerLock();
  show('pause', S.paused);
  if (!S.paused) lockPointer();
}
$('resumebtn').onclick = () => { S.paused = false; show('pause', false); lockPointer(); };
$('restartbtn').onclick = () => { S.paused = false; show('pause', false); audio.unlock(); newRun(); };
$('quitbtn').onclick = () => { S.paused = false; show('pause', false); S.state = 'menu'; show('hud', false); show('menu', true); refreshMenu(); for (const e of enemies) scene.remove(e.root); enemies.length = 0; };
$('playbtn').onclick = () => { audio.unlock(); goFullscreen(); newRun(); };
$('againbtn').onclick = () => { audio.unlock(); newRun(); };
function goFullscreen() { if (touchMode() && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {}); }

// settings
function bindSetting(ids, key, parse) {
  ids.forEach(id => { const el = $(id); if (el.type === 'checkbox') el.checked = settings[key]; else el.value = settings[key];
    el.addEventListener('input', () => { settings[key] = el.type === 'checkbox' ? el.checked : parse(el.value); ids.forEach(o => { if (o !== id) { if ($(o).type === 'checkbox') $(o).checked = settings[key]; else $(o).value = settings[key]; } }); localStorage.setItem('tg_settings', JSON.stringify(settings)); if (key === 'vol') audio.setVolume(settings.vol); }); });
}
bindSetting(['sens', 'sens2'], 'sens', parseFloat);
bindSetting(['vol', 'vol2'], 'vol', parseFloat);
bindSetting(['invert', 'invert2'], 'invert', v => v);
bindSetting(['stick2'], 'stick', parseFloat);
bindSetting(['mode', 'mode2'], 'mode', v => v);
['mode', 'mode2'].forEach(id => $(id).addEventListener('change', () => { settings.mode = $(id).value; $('mode').value = $('mode2').value = settings.mode; localStorage.setItem('tg_settings', JSON.stringify(settings)); applyMode(); }));
function refreshMenu() { $('medaltext').textContent = medals ? `Medals earned so far: ${medals} (HQ unlocks come later)` : ''; }
refreshMenu();

// ------------------------------------------------------------------ resize
function resize() {
  const w = innerWidth, h = innerHeight, aspect = w / h;
  renderer.setSize(w, h);
  camera.aspect = aspect;
  S.baseFov = clamp(2 * Math.atan(Math.tan(40 * DEG) / aspect) / DEG, 42, 75);
  camera.updateProjectionMatrix();
  fx.resize();
}
addEventListener('resize', resize); resize();

// ------------------------------------------------------------------ HUD
const arrowEls = [];
for (let i = 0; i < 8; i++) { const a = document.createElement('div'); a.className = 'arr'; a.style.display = 'none'; $('arrows').appendChild(a); arrowEls.push(a); }
const proj = new THREE.Vector3();
let hudCache = {};
function setText(id, t) { if (hudCache[id] !== t) { hudCache[id] = t; $(id).textContent = t; } }
function updateHUD(dt) {
  const maxHp = stat('maxHp');
  setText('hptext', `${Math.ceil(S.hp)} / ${maxHp}`); setBar('hpfill', S.hp / maxHp);
  $('hpfill').classList.toggle('low', S.hp < maxHp * 0.25);
  setText('scraptext', `${S.scrap} scrap`);
  const wi = S.switchTo >= 0 ? S.switchTo : S.weapon;
  setText('ammoname', WEAPONS[wi].name.toUpperCase());
  const at = $('ammotext');
  if (wi === 0 && S.reloadT > 0) { setText('ammotext', 'RELOADING'); at.classList.add('reload'); }
  else { setText('ammotext', wi === 0 ? `${S.belt}` : `${S.ammo[wi]}`); at.classList.toggle('reload', wi > 0 && S.ammo[wi] === 0); }
  // strike
  const sb = $('strikebtn'); sb.classList.toggle('hidden', !has('mortar'));
  if (has('mortar')) $('strikecd').style.width = (S.strikeCd > 0 ? (1 - S.strikeCd / 25) * 100 : 100) + '%';
  // crosshair tint
  const { hits } = castRay(camera.position, aimDir(tmpV3.set(0, 0, 0)));
  const ch = $('crosshair');
  let cls = '';
  if (hits.length) { const e = hits[0].e; cls = e.def.best === wi ? 'good' : (WEAPONS[wi].vs[e.def.cls] ?? 1) < 0.5 ? 'weak' : ''; }
  if (ch.className !== cls) ch.className = cls;
  // hit marker / vignette
  if (hmT > 0) { hmT -= dt; if (hmT <= 0) { $('hitmarker').style.opacity = 0; $('hitmarker').classList.remove('kill'); } }
  vigT = Math.max(0, vigT - dt * 1.8);
  const low = S.hp < maxHp * 0.25 && S.state === 'wave' ? 0.25 + Math.sin(S.time * 6) * 0.12 : 0;
  $('vignette').style.opacity = Math.max(vigT, low).toFixed(2);
  // off-screen arrows for aircraft and close threats
  let k = 0;
  const w = innerWidth, h = innerHeight;
  for (const e of enemies) {
    if (k >= arrowEls.length) break;
    if (e.dead || e.type === 'crate' || e.type === 'craft') continue;
    const air = e.def.domain === 'air' && e.type !== 'para';
    if (!air && !(e.state === 'atk' || e.type === 'sapper')) continue;
    proj.copy(e.pos); proj.y += e.def.boundY; proj.project(camera);
    const behind = proj.z > 1;
    if (!behind && Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1) continue;
    let ax = proj.x, ay = proj.y; if (behind) { ax = -ax; ay = -ay; }
    const ang = Math.atan2(ay, ax);
    const rx = w / 2 - 34, ry = h / 2 - 50;
    const m = Math.min(rx / Math.abs(Math.cos(ang) || 1e-6), ry / Math.abs(Math.sin(ang) || 1e-6));
    const el = arrowEls[k++]; el.style.display = 'block'; el.className = 'arr' + (air ? ' air' : '');
    el.style.left = (w / 2 + Math.cos(ang) * m) + 'px'; el.style.top = (h / 2 - Math.sin(ang) * m) + 'px';
    el.style.transform = `rotate(${(-ang + Math.PI / 2)}rad)`;
  }
  for (; k < arrowEls.length; k++) arrowEls[k].style.display = 'none';
}

// ------------------------------------------------------------------ main loop
let last = performance.now();
const clock = { t: 0 };
let idleYaw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  clock.t += dt;
  updateOcean(clock.t);
  if (S.state === 'menu') { idleYaw += dt * 0.05; S.yaw = Math.sin(idleYaw) * 0.5; S.pitch = -4 * DEG; }
  const running = (S.state === 'wave' || S.state === 'end' || S.state === 'inter') && !S.paused;
  if (running) {
    S.time += dt;
    if (S.state === 'wave') {
      updateWave(dt);
      // weapon switching
      if (S.switchT > 0) {
        const half = stat('switchTime') / 2;
        S.switchT -= dt;
        if (S.switchT <= half && S.switchTo >= 0) { S.weapon = S.switchTo; S.switchTo = -1; gunModels.forEach((g, i) => g.visible = i === S.weapon); }
      }
      if (S.reloadT > 0) { S.reloadT -= dt; if (S.reloadT <= 0) S.belt = Math.round(stat('belt')); }
      if (S.strikeCd > 0) S.strikeCd -= dt;
      if (stick.id !== null) {
        // rate control: holding the stick at the edge keeps the turret turning
        const mag = Math.hypot(stick.nx, stick.ny);
        if (mag > 0.08) {
          const k = Math.pow((mag - 0.08) / 0.92, 1.6) / mag;
          const rate = 1.9 * settings.stick * (camera.fov / 60);
          S.yaw = clamp(S.yaw - stick.nx * k * rate * dt, -YAW_LIM, YAW_LIM);
          S.pitch = clamp(S.pitch - stick.ny * k * rate * 0.75 * dt * (settings.invert ? -1 : 1), PITCH_MIN, PITCH_MAX);
        }
      }
      fireWeapon(dt);
      // heartbeat
      if (S.hp < stat('maxHp') * 0.25) { S.heartbeatT -= dt; if (S.heartbeatT <= 0) { S.heartbeatT = 0.9; audio.heartbeat(); } }
    }
    updateEnemies(dt);
    updateShells(dt);
    updateIncoming(dt);
  }
  if (!S.paused) { updateTracers(dt); fx.update(dt); }
  // camera
  S.recoil *= Math.exp(-dt * 10); S.recoilYaw *= Math.exp(-dt * 10);
  S.trauma = Math.max(0, S.trauma - dt * 1.4);
  const sh = S.trauma * S.trauma * 0.03;
  const n = clock.t * 40;
  camera.rotation.y = S.yaw + S.recoilYaw + sh * Math.sin(n * 1.3);
  camera.rotation.x = clamp(S.pitch + S.recoil, PITCH_MIN, PITCH_MAX + 0.1) + sh * Math.sin(n * 1.7 + 1);
  camera.rotation.z = sh * 0.5 * Math.sin(n * 0.9 + 2);
  const targetFov = S.baseFov * (S.zoom ? 0.55 : 1);
  if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 12)); camera.updateProjectionMatrix(); }
  // gun animation: lag behind aim, kick, lower on switch
  const g = gunModels[S.weapon];
  if (g.userData.kick) g.userData.kick = Math.max(0, g.userData.kick - dt * 12);
  let lower = 0;
  if (S.switchT > 0) { const half = stat('switchTime') / 2; lower = S.switchTo >= 0 ? 1 - (S.switchT - half) / half : S.switchT / half; }
  if (S.reloadT > 0 && S.weapon === 0) lower = Math.max(lower, 0.35 * Math.sin(Math.min(1, (2 - S.reloadT) / 2) * Math.PI));
  gunRig.position.set(0, -0.46 - lower * 0.5, -0.2 + (g.userData.kick || 0) * 0.08);
  gunRig.rotation.x = -lower * 0.6;
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) muzzleFlash.visible = false; }
  boomLight.intensity *= Math.exp(-dt * 10);
  if (S.state === 'wave' && !S.paused) updateHUD(dt);
  renderer.render(scene, camera);
}
show('loading', false);
requestAnimationFrame(frame);
window.__tg = { S, enemies, camera, startWave, spawnEnemy };
