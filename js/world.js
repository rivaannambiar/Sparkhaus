// Sparkhaus world: the walkable campus, player, kiosks, map, ducks, easter eggs, multiplayer
import { THREE, $, el, esc, toast, confetti, sfx, beep, load, save, clamp, rand, pick, patTex, textMesh, textSprite, makeHuman, animHuman, mat, openOverlay, closeOverlay, overlayOpen, setOverlayHooks, popIn, audio, ac, out } from './core.js';
import { buildModel } from './models.js';
import { FIZZ_URL, FIZZ_NAME, pack } from './fizzprefab.js';

const V3 = THREE.Vector3;
const W = { THREE, colliders: [], stations: [], updaters: [], bus: {}, zones: [], locked: false, paused: false, gravity: -18, speedMul: 1, ducks: load('ducks', []), name: load('name', ''), color: load('color', '#ff5a3c') };
window.SPARK = W;
W.on = (e, f) => (W.bus[e] = W.bus[e] || []).push(f);
W.emit = (e, ...a) => (W.bus[e] || []).forEach(f => { try { f(...a); } catch (er) { console.error(er); } });
const setLoad = (p, t) => { $('#loadbar i').style.width = p + '%'; if (t) $('#loadtxt').textContent = t; };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = load('shadows', true); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
$('#view').appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe8ff'); scene.fog = new THREE.Fog('#cfe8ff', 60, 190);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 400);
Object.assign(W, { renderer, scene, camera });
const hemi = new THREE.HemisphereLight('#ffffff', '#8a93a8', 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e0', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
scene.add(sun, sun.target); W.sun = sun; W.hemi = hemi;
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- zones ----------
const ZONES = [
  { id: 'atrium', name: 'Atrium', color: '#ffbf1f', x0: -30, x1: 30, z0: -18, z1: 18, floor: ['tiles', '#f3dfae', [14, 9]], open: true, desc: 'Start here: map board, Sparky and the fountain' },
  { id: 'elec', name: 'Circuit Lab', color: '#2ea7ff', x0: -120, x1: -62, z0: -80, z1: -32, floor: ['circuit', '#124a73', [7, 6]], doors: { E: [-56], S: [-91] }, desc: 'Arduino simulator, code, blocks, projects, 3D parts' },
  { id: 'phys', name: 'Physics Lab', color: '#ff5a3c', x0: -55, x1: 55, z0: -80, z1: -28, floor: ['grid', '#e8644a', [22, 10]], doors: { S: [-20, 20] }, wide: 10, desc: 'Hundreds of things to throw, stack, drive and topple' },
  { id: 'math', name: 'Math Lab', color: '#ffbf1f', x0: 62, x1: 120, z0: -80, z1: -32, floor: ['grid', '#3d4a8c', [12, 10]], doors: { W: [-56], S: [91] }, desc: 'Probability, calculus, trig, matrices, fractals' },
  { id: 'chem', name: 'Chemistry Lab', color: '#1fc497', x0: -120, x1: -62, z0: -25, z1: 25, floor: ['tiles', '#dff5ee', [14, 12]], doors: { E: [0] }, desc: 'Elements, reactions, glassware and the wash sink' },
  { id: 'kitchen', name: 'Kitchen', color: '#ff8a1f', x0: 62, x1: 120, z0: -25, z1: 25, floor: ['checker', '#ff8a1f', [10, 9]], doors: { W: [0] }, desc: 'Cooking simulator: chop, fry, boil and serve' },
  { id: 'comp', name: 'Computer Lab', color: '#8b5cf6', x0: -120, x1: -62, z0: 32, z1: 80, floor: ['grid', '#2a2347', [12, 10]], doors: { E: [56], N: [-91] }, desc: 'Build your own OS, install it on any PC' },
  { id: 'store', name: 'Market Hall', color: '#ff4fa3', x0: -55, x1: 55, z0: 30, z1: 80, floor: ['tiles', '#f7d6e6', [22, 10]], doors: { N: [-20, 20] }, wide: 10, desc: 'Store generator with cashiers and customers' },
  { id: 'fun', name: 'Fun Zone', color: '#8fd61f', x0: 62, x1: 120, z0: 32, z1: 80, floor: ['polka', '#6fb81a', [10, 10]], doors: { W: [56], N: [91] }, desc: 'Fizz portal, ball pit, disco, trampolines, arcade' },
];
W.zones = ZONES; W.zone = id => ZONES.find(z => z.id === id);
W.zoneAt = (x, z) => ZONES.find(o => x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) || { id: 'hall', name: 'Hallway', color: '#9aa3b5' };
W.addCollider = (x0, z0, x1, z1, tag) => { const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), tag }; W.colliders.push(c); return c; };
W.removeColliders = tag => { W.colliders = W.colliders.filter(c => c.tag !== tag); };

// floor + roof
const floorM = new THREE.MeshStandardMaterial({ map: patTex('marble', '#d9dde4', [24, 16]), roughness: .55 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(244, 164), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const roof = new THREE.Mesh(new THREE.PlaneGeometry(244, 164), mat('#eef1f6', { side: THREE.DoubleSide })); roof.rotation.x = Math.PI / 2; roof.position.y = 16; scene.add(roof);
{ // skylights + beams
  const sk = new THREE.InstancedMesh(new THREE.BoxGeometry(6, .2, 150), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 12);
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .8, 160), mat('#ffbf1f'), 24); const d = new THREE.Object3D();
  for (let i = 0; i < 12; i++) { d.position.set(-110 + i * 20, 15.9, 0); d.updateMatrix(); sk.setMatrixAt(i, d.matrix); }
  for (let i = 0; i < 24; i++) { d.position.set(-120 + i * 10.4, 15.4, 0); d.updateMatrix(); bm.setMatrixAt(i, d.matrix); }
  scene.add(sk, bm);
}
const wallM = new THREE.MeshStandardMaterial({ color: '#f7f8fb', roughness: .9 });
function wall(x0, z0, x1, z1, h, color, thick = .6) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz); if (len < .05) return;
  const m = new THREE.Mesh(new THREE.BoxGeometry(dz === 0 ? len : thick, h, dz === 0 ? thick : len), color ? mat(color) : wallM);
  m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  W.addCollider(x0 - (dz ? thick / 2 : 0), z0 - (dx ? thick / 2 : 0), x1 + (dz ? thick / 2 : 0), z1 + (dx ? thick / 2 : 0), 'wall');
  // coloured stripe at the bottom
  if (color !== null) { const s = new THREE.Mesh(new THREE.BoxGeometry(dz === 0 ? len : thick + .04, .9, dz === 0 ? thick + .04 : len), mat(W._stripe || '#ccc')); s.position.set(m.position.x, .45, m.position.z); scene.add(s); }
}
function sideWithDoors(a0, a1, fixed, horiz, doors = [], dw, h, color) {
  const cuts = doors.map(d => [d - dw / 2, d + dw / 2]).sort((a, b) => a[0] - b[0]); let s = a0;
  for (const [c0, c1] of cuts) { horiz ? wall(s, fixed, c0, fixed, h, color) : wall(fixed, s, fixed, c0, h, color); s = c1; }
  horiz ? wall(s, fixed, a1, fixed, h, color) : wall(fixed, s, fixed, a1, h, color);
}
// outer walls
W._stripe = '#2b3040'; wall(-122, -82, 122, -82, 16, null); wall(-122, 82, 122, 82, 16, null); wall(-122, -82, -122, 82, 16, null); wall(122, -82, 122, 82, 16, null);
for (const z of ZONES) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(z.x1 - z.x0, z.z1 - z.z0), new THREE.MeshStandardMaterial({ map: patTex(...z.floor), roughness: .7 }));
  f.rotation.x = -Math.PI / 2; f.position.set((z.x0 + z.x1) / 2, .01, (z.z0 + z.z1) / 2); f.receiveShadow = true; scene.add(f);
  if (z.open) continue;
  const d = z.doors || {}, dw = z.wide || 8, h = 6; W._stripe = z.color;
  sideWithDoors(z.x0, z.x1, z.z0, true, d.N, dw, h); sideWithDoors(z.x0, z.x1, z.z1, true, d.S, dw, h);
  sideWithDoors(z.z0, z.z1, z.x0, false, d.W, dw, h); sideWithDoors(z.z0, z.z1, z.x1, false, d.E, dw, h);
  // door signs (both faces)
  const sign = (x, zz, ry) => { const s = textMesh(z.name, 1.3, { bg: z.color, size: 72, pad: 26 }); s.position.set(x, 5.2, zz); s.rotation.y = ry; scene.add(s); };
  for (const x of d.N || []) sign(x, z.z0 - .4, Math.PI); for (const x of d.S || []) sign(x, z.z1 + .4, 0);
  for (const q of d.W || []) sign(z.x0 - .4, q, -Math.PI / 2); for (const q of d.E || []) sign(z.x1 + .4, q, Math.PI / 2);
  const ban = textMesh(z.name, 2.4, { bg: z.color, size: 90, pad: 30 }); ban.position.set((z.x0 + z.x1) / 2, 9, (z.z0 + z.z1) / 2); scene.add(ban);
  W.updaters.push((dt) => { ban.lookAt(camera.position.x, 9, camera.position.z); });
}

// ---------- kiosks / stations ----------
const kioskGeo = { base: new THREE.CylinderGeometry(.55, .7, 1, 20), scr: new THREE.BoxGeometry(1.2, .8, .08), ring: new THREE.TorusGeometry(.5, .06, 8, 32) };
W.kiosk = function (color, name) {
  const g = new THREE.Group(); const base = new THREE.Mesh(kioskGeo.base, mat('#2b3040')); base.position.y = .5; g.add(base);
  const scr = new THREE.Mesh(kioskGeo.scr, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .7 })); scr.position.set(0, 1.25, .1); scr.rotation.x = -.5; g.add(scr);
  const ring = new THREE.Mesh(kioskGeo.ring, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1 })); ring.position.y = 2.3; g.add(ring);
  const lbl = textSprite(name, .42, { bg: 'rgba(20,22,30,.82)', size: 46, pad: 16 }); lbl.position.y = 2.95; g.add(lbl);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  W.updaters.push((dt, t) => { ring.rotation.y = t * 2; ring.rotation.x = Math.sin(t) * .4; ring.position.y = 2.3 + Math.sin(t * 2) * .08; });
  return g;
};
W.addStation = function ({ x, z, name, color = '#2ea7ff', action, radius = 3, mesh, ry = 0, noKiosk }) {
  let m = mesh; if (!m && !noKiosk) { m = W.kiosk(color, name); m.position.set(x, 0, z); m.rotation.y = ry; scene.add(m); W.addCollider(x - .6, z - .6, x + .6, z + .6, 'kiosk'); }
  const s = { x, z, name, action, radius, mesh: m }; W.stations.push(s); return s;
};

// ---------- player ----------
const P = W.player = { pos: new V3(0, 0, 10), vel: new V3(), yaw: 0, pitch: 0, ground: true };
const keys = W.keys = {};
function collide(p, r = .35) {
  for (const c of W.colliders) {
    const nx = clamp(p.x, c.x0, c.x1), nz = clamp(p.z, c.z0, c.z1); const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) { if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = nx + dx / d * r; p.z = nz + dz / d * r; } else { const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r; } }
  }
  p.x = clamp(p.x, -121.5, 121.5); p.z = clamp(p.z, -81.5, 81.5);
}
W.groundAt = () => 0; W.bouncePads = [];
function updatePlayer(dt) {
  const f = new V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = new V3(-f.z, 0, f.x);
  const mv = new V3(); if (!W.paused) {
    if (keys.KeyW || keys.ArrowUp) mv.add(f); if (keys.KeyS || keys.ArrowDown) mv.sub(f); if (keys.KeyD || keys.ArrowRight) mv.add(r); if (keys.KeyA || keys.ArrowLeft) mv.sub(r);
    if (joy.active) { mv.addScaledVector(f, -joy.y); mv.addScaledVector(r, joy.x); }
  }
  const sp = (keys.ShiftLeft || keys.ShiftRight ? 12 : 6.5) * W.speedMul;
  if (mv.lengthSq() > 1) mv.normalize();
  P.vel.x = THREE.MathUtils.damp(P.vel.x, mv.x * sp, 12, dt); P.vel.z = THREE.MathUtils.damp(P.vel.z, mv.z * sp, 12, dt);
  P.vel.y += W.gravity * dt; P.pos.addScaledVector(P.vel, dt);
  const gy = W.groundAt(P.pos.x, P.pos.z);
  if (P.pos.y <= gy) { P.pos.y = gy; if (P.vel.y < -2 && W.bouncePads.some(b => P.pos.x > b.x0 && P.pos.x < b.x1 && P.pos.z > b.z0 && P.pos.z < b.z1)) { P.vel.y = Math.min(22, -P.vel.y * .95 + 4); beep(300, .15, 'sine', .2, 400); } else P.vel.y = 0; P.ground = true; } else P.ground = false;
  collide(P.pos); W.emit('afterMove', P);
  camera.position.set(P.pos.x, P.pos.y + 1.6, P.pos.z); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
  sun.position.set(P.pos.x + 25, 50, P.pos.z + 15); sun.target.position.set(P.pos.x, 0, P.pos.z);
}
W.teleport = (x, z, yaw) => { P.pos.set(x, 0, z); P.vel.set(0, 0, 0); if (yaw != null) P.yaw = yaw; sfx.whoosh(); };
W.lookRay = () => { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(0, 0), camera); return rc; };
W.forward = (d = 3) => { const f = new V3(); camera.getWorldDirection(f); return camera.position.clone().addScaledVector(f, d); };

// input
const cv = renderer.domElement; let drag = null;
function lock() { if (W.paused || overlayOpen() || document.pointerLockElement) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { } }
document.addEventListener('pointerlockchange', () => { W.locked = document.pointerLockElement === cv; });
cv.addEventListener('mousedown', e => { ac(); if (W.paused) return; if (W.locked) { W.emit('down', e); return; } if (e.button === 0) { drag = { x: e.clientX, y: e.clientY, moved: 0 }; } });
addEventListener('mouseup', e => { if (W.locked) W.emit('up', e); else if (drag && drag.moved < 4 && !touchMode) lock(); drag = null; });
addEventListener('mousemove', e => {
  const sens = load('sens', 1) * .0022;
  if (W.locked) { P.yaw -= e.movementX * sens; P.pitch = clamp(P.pitch - e.movementY * sens, -1.45, 1.45); }
  else if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); P.yaw -= dx * .005; P.pitch = clamp(P.pitch - dy * .005, -1.45, 1.45); drag.x = e.clientX; drag.y = e.clientY; }
});
cv.addEventListener('contextmenu', e => e.preventDefault());
const kon = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']; let konI = 0;
addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input,textarea,select,[contenteditable]')) return;
  if (overlayOpen()) return;
  keys[e.code] = true; konI = e.code === kon[konI] ? konI + 1 : (e.code === kon[0] ? 1 : 0); if (konI === kon.length) { konI = 0; partyMode(); }
  if (e.code === 'Space') { e.preventDefault(); if (P.ground) { P.vel.y = W.gravity > -10 ? 7 : 6.5; } }
  if (e.code === 'KeyE') useStation();
  if (e.code === 'KeyM') openMap();
  if (e.code === 'KeyT') { e.preventDefault(); openChat(); }
  W.emit('key', e);
});
addEventListener('keyup', e => { keys[e.code] = false; W.emit('keyup', e); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
setOverlayHooks(() => { W.paused = true; if (document.pointerLockElement) document.exitPointerLock(); for (const k in keys) keys[k] = false; }, () => { W.paused = false; });

// touch controls
let touchMode = matchMedia('(pointer:coarse)').matches; if (touchMode) document.body.classList.add('tc');
const joy = { active: false, x: 0, y: 0 };
{
  const J = $('#joy'), K = J.querySelector('i'); let id = null, cx = 0, cy = 0;
  J.addEventListener('pointerdown', e => { id = e.pointerId; J.setPointerCapture(id); const r = J.getBoundingClientRect(); cx = r.left + 60; cy = r.top + 60; joy.active = true; mv(e); });
  const mv = e => { if (e.pointerId !== id) return; let dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.x = dx; joy.y = dy; K.style.transform = `translate(${dx * 35}px,${dy * 35}px)`; };
  J.addEventListener('pointermove', mv); J.addEventListener('pointerup', () => { id = null; joy.active = false; joy.x = joy.y = 0; K.style.transform = ''; });
  let look = null; cv.addEventListener('touchstart', e => { const t = e.changedTouches[0]; look = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
  cv.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (look && t.identifier === look.id) { P.yaw -= (t.clientX - look.x) * .006; P.pitch = clamp(P.pitch - (t.clientY - look.y) * .006, -1.45, 1.45); look.x = t.clientX; look.y = t.clientY; } }, { passive: true });
  $('#tbE').addEventListener('click', () => useStation()); $('#tbJ').addEventListener('click', () => { if (P.ground) P.vel.y = 6.5; });
}

// ---------- station prompt ----------
let near = null;
function updatePrompt() {
  let best = null, bd = 1e9; for (const s of W.stations) { const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (d < s.radius && d < bd) { bd = d; best = s; } }
  if (best !== near) { near = best; $('#prompt').classList.toggle('on', !!best); if (best) $('#promptTxt').textContent = best.name; }
}
function useStation() { if (near && !W.paused) { try { near.action(); } catch (e) { console.error(e); toast('That kiosk hit a snag: ' + e.message, 'var(--coral)'); } } }
$('#prompt').addEventListener('click', useStation);
W.useStation = useStation;

// ---------- HUD: zone pill, minimap, map ----------
let curZone = null;
function updateZone() { const z = W.zoneAt(P.pos.x, P.pos.z); if (z.id !== curZone) { curZone = z.id; const p = $('#zonePill'); p.textContent = z.name; p.style.background = z.color; W.emit('zone', z); } }
const mini = $('#miniC').getContext('2d');
function drawMini() {
  const g = mini, sx = 400 / 244, sz = 268 / 164; g.clearRect(0, 0, 400, 268); g.fillStyle = '#e8ebf2'; g.fillRect(0, 0, 400, 268);
  for (const z of ZONES) { g.fillStyle = z.color; g.globalAlpha = z.id === curZone ? 1 : .7; g.beginPath(); g.roundRect((z.x0 + 122) * sx, (z.z0 + 82) * sz, (z.x1 - z.x0) * sx, (z.z1 - z.z0) * sz, 6); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = '700 15px Fredoka'; g.textAlign = 'center';
  for (const z of ZONES) g.fillText(z.name.split(' ')[0], ((z.x0 + z.x1) / 2 + 122) * sx, ((z.z0 + z.z1) / 2 + 82) * sz + 5);
  for (const p of peerList()) { g.fillStyle = p.c; g.beginPath(); g.arc((p.x + 122) * sx, (p.z + 82) * sz, 6, 0, 7); g.fill(); }
  const px = (P.pos.x + 122) * sx, pz = (P.pos.z + 82) * sz; g.save(); g.translate(px, pz); g.rotate(-P.yaw); g.fillStyle = '#111'; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 8); g.lineTo(0, 3); g.lineTo(-8, 8); g.fill(); g.restore();
}
$('#miniC').addEventListener('click', () => openMap());
function openMap() {
  const o = openOverlay({ title: 'Campus map · tap a hall to jump there', color: 'var(--ink)' });
  const gr = el('div'); gr.id = 'mapgrid';
  const list = [...ZONES]; if (W.ducks.length >= 12) list.push({ id: 'vault', name: 'Duck Vault', color: '#d4a017', desc: 'Secret room unlocked by all 12 ducks', tp: [0, 0, -300] });
  gr.innerHTML = list.map(z => `<button class="mz" data-z="${z.id}" style="background:${z.color}"><b>${esc(z.name)}</b><span>${esc(z.desc)}</span></button>`).join('');
  o.body.appendChild(gr);
  gr.addEventListener('click', e => { const b = e.target.closest('.mz'); if (!b) return; const z = list.find(q => q.id === b.dataset.z); closeOverlay(); if (z.id === 'vault') { enterVault(); return; } const cx = (z.x0 + z.x1) / 2, cz = (z.z0 + z.z1) / 2; const tz = z.id === 'atrium' ? 10 : cz + (cz < 0 ? 8 : -8); W.teleport(cx, tz, cz < -20 ? 0 : (cz > 20 ? Math.PI : (cx < 0 ? Math.PI / 2 : -Math.PI / 2))); toast('Welcome to the ' + z.name, z.color); });
}
W.openMap = openMap;
$('#bMap').addEventListener('click', openMap);
$('#bHelp').addEventListener('click', openHelp);
function openHelp() {
  const o = openOverlay({ title: 'Help & settings', color: 'var(--grape)' });
  const d = el('div', 'scrolly'); d.style.cssText = 'padding:20px;width:100%;max-width:900px;margin:0 auto';
  d.innerHTML = `<h3 style="font-size:24px;margin-bottom:8px">Getting around</h3>
  <p class="muted">Click the 3D view to look around with the mouse (Esc frees it again), or drag to look. <b>W A S D</b> walks, <b>Shift</b> runs, <b>Space</b> jumps. Glowing kiosks open labs with <b>E</b>. <b>M</b> opens the map for instant travel. <b>T</b> chats with anyone else here.</p>
  <p class="muted">In the Physics Lab: click to grab things, <b>F</b> to throw, <b>B</b> for the spawn menu with hundreds of objects.</p>
  <h3 style="font-size:24px;margin:18px 0 8px">Settings</h3>
  <div class="row" style="gap:18px"><label>Mouse speed <input type="range" id="sSens" min=".3" max="2.5" step=".1" value="${load('sens', 1)}" style="width:160px"></label>
  <label><input type="checkbox" id="sSh" ${renderer.shadowMap.enabled ? 'checked' : ''}> Shadows</label><label><input type="checkbox" id="sMute" ${audio.muted ? 'checked' : ''}> Mute sounds</label>
  <label>Name <input type="text" id="sName" value="${esc(W.name)}" maxlength="18"></label></div>
  <h3 style="font-size:24px;margin:18px 0 8px">Secrets</h3><p class="muted">Twelve rubber ducks are hidden around campus. Some say there are codes too… try typing <b>/help</b> in chat.</p>`;
  o.body.appendChild(d);
  d.querySelector('#sSens').oninput = e => save('sens', +e.target.value);
  d.querySelector('#sSh').onchange = e => { renderer.shadowMap.enabled = e.target.checked; save('shadows', e.target.checked); scene.traverse(m => { if (m.material) m.material.needsUpdate = true; }); };
  d.querySelector('#sMute').onchange = e => { audio.muted = e.target.checked; save('muted', audio.muted); };
  d.querySelector('#sName').onchange = e => { W.name = e.target.value.trim().slice(0, 18) || W.name; save('name', W.name); };
}

// ---------- atrium: fountain, Sparky, plants, benches, NPCs ----------
{
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, .8, 40), mat('#e9edf5')); pool.position.set(0, .4, -6); scene.add(pool);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, .1, 40), new THREE.MeshStandardMaterial({ color: '#4fc3ff', roughness: .1, metalness: .2, transparent: true, opacity: .85 })); water.position.set(0, .78, -6); scene.add(water);
  W.addCollider(-5, -11, 5, -1, 'fountain');
  // Sparky the mascot: a chunky lightning bolt with eyes
  const sh = new THREE.Shape(); [[0, 4], [1.6, 4], [.9, 2.2], [2.2, 2.2], [-.4, -1.4], [.3, 1], [-1, 1]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const bolt = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: true, bevelSize: .12, bevelThickness: .12 }), new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#ff9d00', emissiveIntensity: .35, roughness: .35 }));
  const sparky = new THREE.Group(); bolt.position.set(-.6, 0, -.35); sparky.add(bolt);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), mat('#fff')); e.position.set(.45 + s * .32, 2.6, .5); const p = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), mat('#111')); p.position.set(0, 0, .16); e.add(p); sparky.add(e); }
  sparky.position.set(0, 2.2, -6); sparky.scale.setScalar(1.3); sparky.traverse(m => m.castShadow = true); scene.add(sparky);
  let dance = 0, clicks = 0; W.sparkyDance = () => { dance = 6; confetti(60); };
  W.updaters.push((dt, t) => { dance = Math.max(0, dance - dt); sparky.rotation.y = t * .6 + (dance ? Math.sin(t * 14) * .6 : 0); sparky.position.y = 2.2 + Math.sin(t * 2) * .25 + (dance ? Math.abs(Math.sin(t * 9)) * 1.2 : 0); });
  W.addStation({ x: 0, z: -1, name: 'Pat Sparky', radius: 2.2, noKiosk: true, action: () => { clicks++; sfx.pop(); if (clicks % 10 === 0) { W.sparkyDance(); toast('Sparky does the happy dance!', '#ffbf1f'); } else toast(pick(['Bzzt! Hi friend!', 'Try the Physics Lab dominos!', 'Psst… ducks are hiding everywhere.', 'Current flows from + to −. Mostly.', 'I run on 5 volts and good vibes.', 'Have you washed your beakers?']), '#ffbf1f'); } });
  // water jets
  const dropG = new THREE.SphereGeometry(.08, 6, 4), dropM = new THREE.MeshStandardMaterial({ color: '#8fdcff', transparent: true, opacity: .8 });
  const drops = new THREE.InstancedMesh(dropG, dropM, 160); scene.add(drops); const dd = []; for (let i = 0; i < 160; i++) dd.push({ t: Math.random() * 1.4, a: Math.random() * 6.28 });
  const o3 = new THREE.Object3D();
  W.updaters.push((dt) => { for (let i = 0; i < 160; i++) { const d = dd[i]; d.t += dt; if (d.t > 1.4) { d.t = 0; d.a = Math.random() * 6.28; } const r = 1 + d.t * 2.2; o3.position.set(Math.cos(d.a) * r, .8 + d.t * 6 - d.t * d.t * 4.4, -6 + Math.sin(d.a) * r); o3.updateMatrix(); drops.setMatrixAt(i, o3.matrix); } drops.instanceMatrix.needsUpdate = true; });
  // plants & benches & lamps around the atrium and hallways
  const pot = new THREE.CylinderGeometry(.6, .45, .9, 14), leaf = new THREE.IcosahedronGeometry(1.1, 0);
  const spots = [[-26, -14], [26, -14], [-26, 14], [26, 14], [-12, 14], [12, 14], [-45, -20], [45, -20], [-45, 22], [45, 22], [-58, 0], [58, 0], [0, 26], [-35, 26], [35, 26]];
  for (const [x, z] of spots) { const p = new THREE.Mesh(pot, mat(pick(['#ff5a3c', '#2ea7ff', '#ffbf1f', '#ff4fa3']))); p.position.set(x, .45, z); const l = new THREE.Mesh(leaf, mat('#3fae5a', { flatShading: true })); l.position.set(x, 1.7, z); l.scale.y = 1.3; p.castShadow = l.castShadow = true; scene.add(p, l); W.addCollider(x - .6, z - .6, x + .6, z + .6, 'plant'); }
  for (const [x, z, r] of [[-14, -2, 0], [14, -2, 0], [-14, 6, 0], [14, 6, 0]]) { const b = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(3, .15, .7), mat('#c98a4b')); seat.position.y = .5; const back = new THREE.Mesh(new THREE.BoxGeometry(3, .7, .1), mat('#c98a4b')); back.position.set(0, .9, -.32); const l1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .5, .6), mat('#333')); l1.position.set(-1.3, .25, 0); const l2 = l1.clone(); l2.position.x = 1.3; b.add(seat, back, l1, l2); b.position.set(x, 0, z); b.rotation.y = r; b.traverse(m => m.castShadow = true); scene.add(b); W.addCollider(x - 1.5, z - .4, x + 1.5, z + .4, 'bench'); }
  // welcome board
  const board = textMesh('Welcome to Sparkhaus!\nPress M for the map · E at glowing kiosks', 2.2, { bg: '#1b1d26', size: 60, pad: 40, color: '#ffd21f' }); board.position.set(0, 4.5, 17.4); board.rotation.y = Math.PI; scene.add(board);
  W.addStation({ x: 8, z: 4, name: 'Campus map', color: '#ffbf1f', action: openMap });
  // signposts in hallways
  const post = (x, z, lines, ry) => { const s = textMesh(lines, 1.6, { bg: '#2b3040', size: 46, pad: 22, color: '#fff' }); s.position.set(x, 3.2, z); s.rotation.y = ry; scene.add(s); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3.2), mat('#2b3040')); pole.position.set(x, 1.6, z); scene.add(pole); };
  post(-40, 0, '← Chemistry Lab\n↖ Circuit Lab   ↙ Computer Lab', Math.PI / 2); post(40, 0, 'Kitchen →\nMath Lab ↗   Fun Zone ↘', -Math.PI / 2);
  // wandering visitors
  const npcs = []; for (let i = 0; i < 14; i++) { const h = makeHuman(); h.position.set(rand(-55, 55), 0, rand(-24, 26)); scene.add(h); npcs.push({ h, tx: h.position.x, tz: h.position.z, wait: rand(0, 3), sp: rand(1.2, 2) }); }
  W.updaters.push((dt, t) => { for (const n of npcs) { const dx = n.tx - n.h.position.x, dz = n.tz - n.h.position.z, d = Math.hypot(dx, dz); if (d < .3) { n.wait -= dt; animHuman(n.h, t, 0, false); if (n.wait <= 0) { n.tx = rand(-55, 55); n.tz = rand(-24, 26); if (Math.hypot(n.tx, n.tz + 6) < 7) n.tz = 12; n.wait = rand(1, 5); } } else { n.h.position.x += dx / d * n.sp * dt; n.h.position.z += dz / d * n.sp * dt; n.h.rotation.y = Math.atan2(dx, dz); animHuman(n.h, t + n.sp, 1); } } });
}

// ---------- Fun Zone: Fizz portal, ball pit, disco, trampolines, arcade ----------
W.FIZZ_URL = FIZZ_URL; W.FIZZ_NAME = FIZZ_NAME; W.fizzExports = {};
{
  const fz = W.zone('fun');
  // Fizz portal
  const portal = new THREE.Group(); const ringM = new THREE.MeshStandardMaterial({ color: '#ff4fa3', emissive: '#ff4fa3', emissiveIntensity: 1.2 });
  portal.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, .35, 16, 48), ringM));
  const swirlT = patTex('stars', '#5b2bd6', [1, 1]); const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshBasicMaterial({ map: swirlT, transparent: true, opacity: .9, side: THREE.DoubleSide })); portal.add(disc);
  const fl = textMesh('FIZZ', .9, { color: '#fff', bg: '#ff4fa3', size: 80, pad: 20 }); fl.position.y = 3.6; portal.add(fl);
  portal.position.set(110, 3.2, 40); portal.rotation.y = -Math.PI / 2; scene.add(portal);
  W.updaters.push((dt, t) => { disc.rotation.z = t * 1.5; ringM.emissiveIntensity = 1 + Math.sin(t * 3) * .4; });
  W.addStation({ x: 107, z: 40, name: 'Step into the Fizz Studio Pro portal', radius: 3.4, noKiosk: true, action: openFizzPortal });
  // ball pit
  const bx0 = 66, bx1 = 82, bz0 = 64, bz1 = 78; const rim = (x0, z0, x1, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) || .4, .9, Math.abs(z1 - z0) || .4), mat('#2ea7ff')); m.position.set((x0 + x1) / 2, .45, (z0 + z1) / 2); scene.add(m); };
  rim(bx0, bz0, bx1, bz0); rim(bx0, bz1, bx1, bz1); rim(bx0, bz0, bx0, bz1);
  const NB = 700, balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 10, 8), new THREE.MeshStandardMaterial({ roughness: .3 }), NB); const bd = []; const cols = ['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3', '#8b5cf6'].map(c => new THREE.Color(c));
  for (let i = 0; i < NB; i++) { bd.push({ x: rand(bx0 + .3, bx1 - .3), z: rand(bz0 + .3, bz1 - .3), y: rand(.2, .7), vx: 0, vz: 0, vy: 0 }); balls.setColorAt(i, pick(cols)); }
  scene.add(balls); const ob = new THREE.Object3D();
  W.updaters.push((dt) => {
    const px = P.pos.x, pz = P.pos.z, inPit = px > bx0 && px < bx1 && pz > bz0 && pz < bz1; if (!inPit && Math.hypot(px - 74, pz - 71) > 20) return;
    for (let i = 0; i < NB; i++) { const b = bd[i]; if (inPit) { const dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz); if (d < .8) { b.vx += dx / d * 6 * dt * 10; b.vz += dz / d * 6 * dt * 10; b.vy += 3 * dt * 10; } }
      b.vy -= 12 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vx *= .9; b.vz *= .9; if (b.y < .22) { b.y = .22; b.vy *= -.4; } b.x = clamp(b.x, bx0 + .25, bx1 - .25); b.z = clamp(b.z, bz0 + .25, bz1 - .25);
      ob.position.set(b.x, b.y, b.z); ob.updateMatrix(); balls.setMatrixAt(i, ob.matrix); }
    balls.instanceMatrix.needsUpdate = true;
  });
  // disco floor
  const tiles = []; const tg = new THREE.BoxGeometry(1.9, .1, 1.9);
  for (let i = 0; i < 8; i++)for (let j = 0; j < 8; j++) { const m = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#000', emissiveIntensity: 1 }); const t = new THREE.Mesh(tg, m); t.position.set(88 + i * 2, .05, 40 + j * 2); scene.add(t); tiles.push(m); }
  const discoBall = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: '#ddd', metalness: 1, roughness: .15, flatShading: true })); discoBall.position.set(95, 10, 47); scene.add(discoBall);
  let beatT = 0, onDisco = false; W.updaters.push((dt, t) => { discoBall.rotation.y = t; const on = P.pos.x > 87 && P.pos.x < 103 && P.pos.z > 39 && P.pos.z < 55; if (on !== onDisco) { onDisco = on; if (on) toast('Disco floor! Dance with Space', '#ff4fa3'); }
    const k = Math.floor(t * 2.2); if (k !== beatT) { beatT = k; tiles.forEach((m, i) => m.emissive.setHSL(((i * 7 + k * 3) % 12) / 12, 1, (i + k) % 3 ? .45 : .1)); if (on || W.party) { beep(k % 4 ? 110 : 55, .14, 'sine', .35); if (k % 2) beep(880, .03, 'square', .05); } } });
  // trampolines
  for (const [x, z] of [[70, 40], [76, 40], [70, 47], [76, 47]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, .5, 28), mat('#1b1d26')); t.position.set(x, .25, z); const s = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, .52, 28), mat(pick(['#ff5a3c', '#2ea7ff', '#ffbf1f', '#8b5cf6']))); s.position.set(x, .27, z); scene.add(t, s); W.bouncePads.push({ x0: x - 2.2, x1: x + 2.2, z0: z - 2.2, z1: z + 2.2 }); }
  const gtxt = textMesh('Trampolines: jump!', .8, { bg: '#8fd61f', size: 50 }); gtxt.position.set(73, 3, 37.5); scene.add(gtxt);
  // arcade cabinet with Snake
  const cab = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.2), mat('#8b5cf6')); body.position.y = 1.2; const scr = new THREE.Mesh(new THREE.PlaneGeometry(1, .8), new THREE.MeshBasicMaterial({ map: patTex('grid', '#103010') })); scr.position.set(0, 1.7, .61); cab.add(body, scr); cab.position.set(115, 0, 72); cab.rotation.y = -Math.PI / 2; scene.add(cab); W.addCollider(114.2, 71.2, 115.8, 72.8);
  W.addStation({ x: 113, z: 72, name: 'Play Snake (arcade)', noKiosk: true, action: openSnake });
  const ft = textMesh('FUN ZONE', 2, { bg: '#8fd61f', size: 90 }); ft.position.set(91, 7, 79.4); ft.rotation.y = Math.PI; scene.add(ft);
}
function openFizzPortal() {
  const o = openOverlay({ title: FIZZ_NAME + ' portal', color: 'var(--pink)' });
  const d = el('div', 'scrolly'); d.style.cssText = 'padding:24px;width:100%;max-width:760px;margin:0 auto';
  d.innerHTML = `<h3 style="font-size:30px">Jump to ${FIZZ_NAME}</h3><p class="muted">Your game engine lives on its own site. The portal opens it in a new tab.</p>
  <p><a class="big" style="display:inline-block;text-decoration:none" href="${FIZZ_URL}" target="_blank" rel="noopener">Open ${FIZZ_NAME} ↗</a></p><p class="muted" style="font-size:13px">${FIZZ_URL}</p>
  <h3 style="font-size:22px;margin-top:22px">Send Sparkhaus creations to ${FIZZ_NAME} as prefabs</h3>
  <p class="muted">You get a <b>.fizzpack.json</b> file. In ${FIZZ_NAME}, drag it onto the editor (or open the Backpack tab and press Import). The prefabs land in your Backpack; double-click one to drop it into any scene.</p>
  <div style="display:grid;gap:8px"><label><input type="checkbox" id="fzOs" checked> Computers running your OS designs</label><label><input type="checkbox" id="fzSt" checked> Your generated store, with cashiers and products</label><label><input type="checkbox" id="fzKi" checked> The kitchen, with chef, stoves, fridge and recipes</label></div>
  <div class="row" style="margin-top:12px"><button class="btn g" id="fzAll">Download prefab pack</button></div>`;
  o.body.appendChild(d);
  d.querySelector('#fzAll').onclick = async () => { const { saveFile } = await import('./core.js'); const X = W.fizzExports; const items = [];
    if (d.querySelector('#fzOs').checked && X.os) items.push(...X.os()); if (d.querySelector('#fzSt').checked && X.store) { const s = X.store(); if (s) items.push(s); else toast('Build a store in the Market Hall first to include it', 'var(--sun)'); } if (d.querySelector('#fzKi').checked && X.kitchen) items.push(X.kitchen());
    if (!items.length) { toast('Nothing to export yet', 'var(--coral)'); return; } saveFile('sparkhaus-prefabs.fizzpack.json', pack(items)); };
}
function openSnake() {
  const o = openOverlay({ title: 'Snake · arrow keys', color: 'var(--grape)' });
  const c = el('canvas'); c.width = 600; c.height = 600; c.style.cssText = 'margin:auto;max-width:100%;max-height:100%;aspect-ratio:1;border-radius:16px;background:#0e1a12'; o.body.style.alignItems = 'center'; o.body.appendChild(c);
  const g = c.getContext('2d'); let s = [[10, 10]], d = [1, 0], f = [5, 5], score = 0, dead = false, best = load('snakeBest', 0);
  const k = e => { const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code]; if (m && (m[0] !== -d[0] || m[1] !== -d[1])) { d = m; e.preventDefault(); } if (dead && e.code === 'Space') { s = [[10, 10]]; d = [1, 0]; score = 0; dead = false; } };
  addEventListener('keydown', k); let sx = 0, sy = 0; c.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; if (dead) { s = [[10, 10]]; d = [1, 0]; score = 0; dead = false; } }, { passive: true }); c.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; k({ code: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp'), preventDefault() { } }); });
  const iv = setInterval(() => { if (!dead) { const h = [(s[0][0] + d[0] + 20) % 20, (s[0][1] + d[1] + 20) % 20]; if (s.some(p => p[0] === h[0] && p[1] === h[1])) { dead = true; sfx.bad(); if (score > best) { best = score; save('snakeBest', best); } } else { s.unshift(h); if (h[0] === f[0] && h[1] === f[1]) { score++; sfx.coin(); f = [Math.floor(Math.random() * 20), Math.floor(Math.random() * 20)]; } else s.pop(); } }
    g.fillStyle = '#0e1a12'; g.fillRect(0, 0, 600, 600); g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(f[0] * 30 + 15, f[1] * 30 + 15, 12, 0, 7); g.fill(); s.forEach((p, i) => { g.fillStyle = `hsl(${120 + i * 6},80%,55%)`; g.fillRect(p[0] * 30 + 2, p[1] * 30 + 2, 26, 26); });
    g.fillStyle = '#fff'; g.font = '700 26px Fredoka'; g.fillText(`Score ${score} · Best ${best}`, 16, 34); if (dead) { g.font = '700 44px Fredoka'; g.textAlign = 'center'; g.fillText('Game over — Space to retry', 300, 300); g.textAlign = 'left'; } }, 110);
  o.onClose(() => { clearInterval(iv); removeEventListener('keydown', k); });
}

// ---------- ducks (easter egg) ----------
const DUCKS = [[-118, -78], [118, -78], [-118, 78], [118, 78], [0, -78.5], [-90, 0], [90, 20], [-70, 60], [40, 78], [-48, -30.5], [119, -10], [3, 16.8]];
const duckObjs = [];
{
  const body = new THREE.SphereGeometry(.35, 14, 10), head = new THREE.SphereGeometry(.22, 12, 8), beak = new THREE.ConeGeometry(.09, .22, 8);
  DUCKS.forEach(([x, z], i) => { if (W.ducks.includes(i)) return; const g = new THREE.Group(); const b = new THREE.Mesh(body, mat('#ffd21f')); b.scale.set(1.2, .8, 1); const h = new THREE.Mesh(head, mat('#ffd21f')); h.position.set(.25, .35, 0); const bk = new THREE.Mesh(beak, mat('#ff8a1f')); bk.rotation.z = -Math.PI / 2; bk.position.set(.5, .33, 0); g.add(b, h, bk); g.position.set(x, .3, z); g.traverse(m => m.castShadow = true); scene.add(g); duckObjs.push({ g, i }); });
  $('#duckN').textContent = W.ducks.length;
  W.updaters.push((dt, t) => { for (const d of duckObjs) { if (!d.g.parent) continue; d.g.rotation.y = t + d.i; d.g.position.y = .35 + Math.sin(t * 3 + d.i) * .1; if (Math.hypot(d.g.position.x - P.pos.x, d.g.position.z - P.pos.z) < 1.6) { scene.remove(d.g); W.ducks.push(d.i); save('ducks', W.ducks); $('#duckN').textContent = W.ducks.length; sfx.coin(); toast(`Rubber duck found! ${W.ducks.length}/12`, '#ffd21f'); if (W.ducks.length >= 12) { confetti(160); toast('ALL DUCKS! The Duck Vault is open on the map.', '#d4a017', 5000); } } } });
  $('#bDucks').addEventListener('click', () => toast(W.ducks.length >= 12 ? 'Every duck found — visit the Duck Vault from the map!' : `${12 - W.ducks.length} ducks still hiding. Try corners, walls and doorways.`, '#ffd21f'));
}
// Duck Vault: a secret golden room far below the map
let vaultBuilt = false;
function enterVault() {
  if (!vaultBuilt) { vaultBuilt = true; const g = new THREE.Group(); const fl = new THREE.Mesh(new THREE.BoxGeometry(30, .2, 30), mat('#d4a017', { metalness: .8, roughness: .3 })); g.add(fl);
    const duck = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(2.5, 24, 16), mat('#ffd700', { metalness: 1, roughness: .2 })); b.scale.set(1.2, .8, 1); const h = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), mat('#ffd700', { metalness: 1, roughness: .2 })); h.position.set(1.8, 2.4, 0); duck.add(b, h); duck.position.set(0, 2.5, -8); g.add(duck);
    const t = textMesh('THE DUCK VAULT\nYou found all 12. Legend.', 2, { bg: '#1b1d26', color: '#ffd700', size: 70 }); t.position.set(0, 7, -14); g.add(t); g.position.set(0, 0, -300); scene.add(g); W.updaters.push((dt, tt) => { duck.rotation.y = tt; }); }
  W.groundAt = (x, z) => (z < -280 ? 0 : 0); P.pos.set(0, 0, -295); P.yaw = 0; W.colliders.push({ x0: -15.5, x1: -15, z0: -315, z1: -285, tag: 'vault' }, { x0: 15, x1: 15.5, z0: -315, z1: -285, tag: 'vault' }, { x0: -15, x1: 15, z0: -315.5, z1: -315, tag: 'vault' }, { x0: -15, x1: 15, z0: -285, z1: -284.5, tag: 'vault' });
  confetti(120); toast('Welcome to the Duck Vault. Press M to leave.', '#d4a017', 4000);
}
// party mode (Konami code or /party)
function partyMode() { W.party = !W.party; toast(W.party ? 'PARTY MODE ON' : 'Party mode off', '#ff4fa3'); if (W.party) confetti(150); }
W.updaters.push((dt, t) => { if (W.party) hemi.color.setHSL((t * .2) % 1, .8, .6); else hemi.color.set('#ffffff'); });

// ---------- chat + multiplayer (room capability) ----------
const chatIn = $('#chatin');
function openChat() { chatIn.style.display = 'block'; chatIn.focus(); if (document.pointerLockElement) document.exitPointerLock(); }
function logChat(name, msg, color = '#fff') { const d = el('div'); const b = el('b'); b.textContent = name + ': '; b.style.color = color; d.append(b, document.createTextNode(msg)); $('#chatlog').appendChild(d); while ($('#chatlog').children.length > 7) $('#chatlog').firstChild.remove(); setTimeout(() => { d.style.transition = '1s'; d.style.opacity = '.35'; }, 15000); }
chatIn.addEventListener('keydown', e => {
  e.stopPropagation(); if (e.key === 'Escape') { chatIn.value = ''; chatIn.style.display = 'none'; return; }
  if (e.key !== 'Enter') return; const msg = chatIn.value.trim(); chatIn.value = ''; chatIn.style.display = 'none'; if (!msg) return;
  if (msg[0] === '/') { const c = msg.slice(1).toLowerCase();
    const cmds = { help: () => logChat('Sparky', 'Try /moon /earth /fast /party /dance /home /ducks'), moon: () => { W.gravity = -4; toast('Moon gravity!', '#8b5cf6'); }, earth: () => { W.gravity = -18; toast('Back to Earth', '#2ea7ff'); }, fast: () => { W.speedMul = W.speedMul > 1 ? 1 : 2.5; toast(W.speedMul > 1 ? 'Zoom zoom' : 'Normal speed'); }, party: partyMode, dance: () => W.sparkyDance(), home: () => W.teleport(0, 10, 0), ducks: () => toast(`${W.ducks.length}/12 ducks found`, '#ffd21f') };
    (cmds[c] || (() => logChat('Sparky', 'Unknown command. Try /help')))(); return; }
  logChat(W.name || 'You', msg, W.color); myMsg = { m: msg.slice(0, 140), mt: Date.now() }; pushPresence(true);
});
let room = null, myMsg = { m: '', mt: 0 }, lastSent = '', peers = new Map();
function peerList() { return [...peers.values()].filter(p => p.vis); }
function pushPresence(force) {
  if (!room) return; const st = { n: (W.name || 'Maker').slice(0, 18), c: W.color, x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), r: +P.yaw.toFixed(2), zn: curZone || '', ...myMsg };
  const s = JSON.stringify(st); if (!force && s === lastSent) return; lastSent = s; room.presence(st).catch(() => { });
}
async function initRoom() {
  try { room = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch { room = null; }
  if (!room) return;
  room.onPeers(ch => {
    const live = new Set();
    for (const p of ch.peers) { if (p.sameTab) continue; live.add(p.peer); const pr = p.presence || {}; if (typeof pr.x !== 'number') continue;
      let q = peers.get(p.peer); if (!q) { const h = makeHuman({ shirt: typeof pr.c === 'string' && /^#[0-9a-f]{6}$/i.test(pr.c) ? pr.c : '#2ea7ff' }); scene.add(h); popIn(h); q = { h, x: pr.x, z: pr.z, y: pr.y || 0, r: 0, name: '', tag: null, mt: 0, vis: true }; peers.set(p.peer, q); }
      Object.assign(q, { tx: pr.x, ty: pr.y || 0, tz: pr.z, tr: pr.r || 0, c: q.h.userData.parts.torso.material.color.getStyle(), vis: true });
      const nm = String(pr.n || 'Maker').slice(0, 18); if (nm !== q.name) { q.name = nm; if (q.tag) q.h.remove(q.tag); q.tag = textSprite(nm, .32, { bg: 'rgba(20,22,30,.8)', size: 40, pad: 12 }); q.tag.position.y = 2.25; q.h.add(q.tag); }
      if (pr.mt && pr.mt !== q.mt && pr.m) { const first = !q.mt; q.mt = pr.mt; if (!first || Date.now() - pr.mt < 8000) { logChat(nm, String(pr.m).slice(0, 140), q.c); if (q.bub) q.h.remove(q.bub); q.bub = textSprite(String(pr.m).slice(0, 60), .3, { bg: '#fff', color: '#1b1d26', size: 36, pad: 14 }); q.bub.position.y = 2.7; q.h.add(q.bub); const b = q.bub; setTimeout(() => q.h.remove(b), 6000); } }
    }
    for (const [k, q] of peers) if (!live.has(k)) { scene.remove(q.h); peers.delete(k); }
    $('#peerN').textContent = 1 + peers.size;
  });
  setInterval(() => pushPresence(false), 120); pushPresence(true);
}
W.updaters.push((dt, t) => { for (const q of peers.values()) { const px = q.h.position.x, pz = q.h.position.z; q.h.position.x += (q.tx - px) * Math.min(1, dt * 8); q.h.position.z += (q.tz - pz) * Math.min(1, dt * 8); q.h.position.y += (q.ty - q.h.position.y) * Math.min(1, dt * 8); q.h.rotation.y = q.tr + Math.PI; const sp = Math.hypot(q.tx - px, q.tz - pz) > .05 ? 1 : 0; animHuman(q.h, t, sp); q.x = q.h.position.x; q.z = q.h.position.z; } });
$('#bPeople').addEventListener('click', () => { const names = [...peers.values()].map(q => q.name); toast(room ? (names.length ? 'Here now: you, ' + names.join(', ') : 'Only you right now. Share the page and others appear here.') : 'Multiplayer appears when this page is opened from Claude.', '#2ea7ff', 4000); });

// ---------- labs (each module builds its hall and kiosks) ----------
const LABS = [['./elec.js', 'Circuit Lab'], ['./physics.js', 'Physics Lab'], ['./math.js', 'Math Lab'], ['./chem.js', 'Chemistry Lab'], ['./kitchen.js', 'Kitchen'], ['./os.js', 'Computer Lab'], ['./store.js', 'Market Hall']];
W.models = { buildModel };
async function loadLabs() {
  let n = 0; const res = await Promise.allSettled(LABS.map(async ([p, name]) => { const m = await import(p); await m.init(W); n++; setLoad(20 + n / LABS.length * 75, name + ' ready'); return name; }));
  res.forEach((r, i) => { if (r.status === 'rejected') { console.error(r.reason); setTimeout(() => toast(LABS[i][1] + ' could not load: ' + (r.reason && r.reason.message), 'var(--coral)', 6000), 1500); } });
}

// ---------- start screen ----------
{
  const cols = ['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3', '#8b5cf6', '#ff8a1f', '#8fd61f'];
  const ci = $('#colorIn'); ci.innerHTML = cols.map(c => `<button class="sw ${c === W.color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="colour ${c}"></button>`).join('');
  ci.addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; W.color = b.dataset.c; save('color', W.color); ci.querySelectorAll('.sw').forEach(s => s.classList.toggle('on', s === b)); });
  $('#nameIn').value = W.name;
}
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  updatePlayer(dt); updateZone(); updatePrompt();
  for (const f of W.updaters) { try { f(dt, T); } catch (e) { console.error(e); } }
  W.emit('frame', dt, T);
  renderer.render(scene, camera);
  if ((T * 10 | 0) % 2 === 0) drawMini();
  requestAnimationFrame(frame);
}
setLoad(15, 'Building the halls…');
requestAnimationFrame(frame);
loadLabs().then(() => {
  setLoad(100, 'All halls open!'); window.__ready = true; const go = $('#go'); go.disabled = false; go.textContent = 'Enter the campus';
  go.onclick = () => { W.name = ($('#nameIn').value.trim() || 'Maker' + Math.floor(Math.random() * 900 + 100)).slice(0, 18); save('name', W.name); $('#start').remove(); ac(); sfx.ok(); lock(); toast('Hi ' + W.name + '! Press M for the map.', W.color); initRoom(); };
});
