// Physics Lab: cannon-es sandbox with hundreds of spawnable things, machines, robots, ragdolls and games
import * as CANNON from 'cannon-es';
import { THREE, mat, patTex, textMesh, textSprite, toast, sfx, beep, noise, openOverlay, closeOverlay, el, esc, clamp, rand, pick, popIn, css } from './core.js';

const MATS = [
  ['Wood', '#c98a4b', 'wood', .6, .5, .25], ['Steel', '#9aa3ad', 'metal', 7.8, .35, .15], ['Rubber', '#e8452c', 'rubber', 1.1, .9, .82], ['Ice', '#bfe9ff', 'plain', .9, .02, .08],
  ['Bouncy', '#ff4fa3', 'polka', .3, .5, .95], ['Glass', '#9fe0ff', 'plain', 2.5, .3, .2], ['Gold', '#ffcf33', 'metal', 8, .4, .1], ['Brick', '#c4553a', 'brick', 1.9, .7, .08],
  ['Stone', '#9a9a9a', 'marble', 2.6, .8, .08], ['Foam', '#fff27a', 'plain', .05, .7, .3], ['Neon', '#7cff6b', 'plain', .5, .4, .5], ['Toy', '#2ea7ff', 'checker', .4, .5, .5],
];
const SHAPES = ['Cube', 'Ball', 'Cylinder', 'Plank', 'Capsule', 'Cone'];
const SIZES = [['small', .5], ['medium', 1], ['large', 1.8]];

export async function init(W) {
  const Z = W.zone('phys'), scene = W.scene;
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world); world.allowSleep = true; world.solver.iterations = 10;
  world.defaultContactMaterial.friction = .4; world.defaultContactMaterial.restitution = .2;
  const pm = {}; const ground = new CANNON.Material('ground');
  MATS.forEach(m => { pm[m[0]] = new CANNON.Material(m[0]); world.addContactMaterial(new CANNON.ContactMaterial(ground, pm[m[0]], { friction: m[4], restitution: m[5] })); });
  MATS.forEach((a, i) => MATS.forEach((b, j) => { if (j >= i) world.addContactMaterial(new CANNON.ContactMaterial(pm[a[0]], pm[b[0]], { friction: Math.sqrt(a[4] * b[4]), restitution: Math.max(a[5], b[5]) * .9 })); }));
  const bouncyStatic = new CANNON.Material('tramp'); MATS.forEach(m => world.addContactMaterial(new CANNON.ContactMaterial(bouncyStatic, pm[m[0]], { friction: .5, restitution: .97 })));
  const gnd = new CANNON.Body({ mass: 0, material: ground }); gnd.addShape(new CANNON.Plane()); gnd.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(gnd);
  const roofB = new CANNON.Body({ mass: 0 }); roofB.addShape(new CANNON.Plane()); roofB.quaternion.setFromEuler(Math.PI / 2, 0, 0); roofB.position.y = 15.5; world.addBody(roofB);
  const staticBox = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, material = ground) => { const b = new CANNON.Body({ mass: 0, material }); b.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2))); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, rz); world.addBody(b); return b; };
  // invisible containment walls
  staticBox((Z.x0 + Z.x1) / 2, 5, Z.z0 - .3, Z.x1 - Z.x0, 10, .6); staticBox((Z.x0 + Z.x1) / 2, 5, Z.z1 + .3, Z.x1 - Z.x0, 10, .6); staticBox(Z.x0 - .3, 5, (Z.z0 + Z.z1) / 2, .6, 10, Z.z1 - Z.z0); staticBox(Z.x1 + .3, 5, (Z.z0 + Z.z1) / 2, .6, 10, Z.z1 - Z.z0);

  const items = []; // {body, mesh, spawned, onStep}
  const sync = (body, mesh, spawned = true, extra = {}) => { const it = { body, mesh, spawned, ...extra }; items.push(it); world.addBody(body); scene.add(mesh); mesh.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.item = it; } }); return it; };
  const staticMesh = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0, m) => { const me = new THREE.Mesh(geo, m || mat(color)); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.castShadow = me.receiveShadow = true; scene.add(me); return me; };
  const sbox = (x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0, material, m) => { staticBox(x, y, z, w, h, d, ry, rx, rz, material); return staticMesh(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz, m); };
  const mmat = (M) => { const [name, col, pat] = M; const o = { map: patTex(pat, col, [1, 1]), roughness: name === 'Steel' || name === 'Gold' ? .25 : .6, metalness: name === 'Steel' || name === 'Gold' ? .8 : 0 };
    if (name === 'Glass' || name === 'Ice') Object.assign(o, { transparent: true, opacity: .55 }); if (name === 'Neon') Object.assign(o, { emissive: col, emissiveIntensity: .9 }); return new THREE.MeshStandardMaterial(o); };
  const matCache = {}; const mm = name => matCache[name] || (matCache[name] = mmat(MATS.find(m => m[0] === name)));
  const dens = name => MATS.find(m => m[0] === name)[3];

  function makeShape(shape, mname, s, pos, quat) {
    let geo, sh, vol, body = new CANNON.Body({ material: pm[mname] });
    if (shape === 'Cube') { geo = new THREE.BoxGeometry(s, s, s); sh = new CANNON.Box(new CANNON.Vec3(s / 2, s / 2, s / 2)); vol = s * s * s; }
    else if (shape === 'Ball') { geo = new THREE.SphereGeometry(s / 2, 24, 16); sh = new CANNON.Sphere(s / 2); vol = .52 * s ** 3; }
    else if (shape === 'Cylinder') { geo = new THREE.CylinderGeometry(s / 2, s / 2, s, 20); sh = new CANNON.Cylinder(s / 2, s / 2, s, 12); vol = .78 * s ** 3; }
    else if (shape === 'Cone') { geo = new THREE.CylinderGeometry(s * .08, s / 2, s, 20); sh = new CANNON.Cylinder(s * .08, s / 2, s, 12); vol = .3 * s ** 3; }
    else if (shape === 'Plank') { geo = new THREE.BoxGeometry(s * 2.4, s * .16, s * .6); sh = new CANNON.Box(new CANNON.Vec3(s * 1.2, s * .08, s * .3)); vol = 2.4 * .16 * .6 * s ** 3; }
    else { geo = new THREE.CapsuleGeometry(s * .3, s * .7, 6, 14); body.addShape(new CANNON.Sphere(s * .3), new CANNON.Vec3(0, s * .35, 0)); body.addShape(new CANNON.Sphere(s * .3), new CANNON.Vec3(0, -s * .35, 0)); sh = new CANNON.Cylinder(s * .3, s * .3, s * .7, 10); vol = .4 * s ** 3; }
    body.addShape(sh); body.mass = Math.max(.05, vol * dens(mname) * 300); body.updateMassProperties();
    body.position.set(pos.x, pos.y, pos.z); if (quat) body.quaternion.copy(quat); body.linearDamping = .05; body.angularDamping = .08;
    return sync(body, new THREE.Mesh(geo, mm(mname)));
  }
  const ballOf = (r, color, mname, pos, massK = 1, pattern) => { const b = new CANNON.Body({ mass: Math.max(.05, 4 * r ** 3 * dens(mname) * 300 * massK), material: pm[mname], shape: new CANNON.Sphere(r) }); b.position.set(pos.x, pos.y, pos.z); b.linearDamping = .05; b.angularDamping = .1; const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), pattern ? new THREE.MeshStandardMaterial({ map: patTex(pattern, color), roughness: .5 }) : mat(color, { roughness: .4 })); return sync(b, m); };
  const boxOf = (w, h, d, color, mname, pos, mass, m) => { const b = new CANNON.Body({ mass: mass ?? Math.max(.05, w * h * d * dens(mname) * 300), material: pm[mname], shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) }); b.position.set(pos.x, pos.y, pos.z); return sync(b, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || mat(color))); };
  const cylOf = (rt, rb, h, color, mname, pos, mass) => { const b = new CANNON.Body({ mass, material: pm[mname], shape: new CANNON.Cylinder(rt, rb, h, 12) }); b.position.set(pos.x, pos.y, pos.z); return sync(b, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 18), mat(color))); };
  const V = (x, y, z) => new CANNON.Vec3(x, y, z);

  // ---------- contraptions ----------
  const forces = []; // {fn(body)}
  const conveyors = []; const targets = []; const robots = []; const bombs = []; const cannons = []; const kin = [];
  function dominoRun(x, z, n = 40, style = 'line', ry = 0) {
    const cols = ['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3', '#8b5cf6'];
    for (let i = 0; i < n; i++) { let px, pz, a;
      if (style === 'spiral') { const t = i * .32 + 2, r = .55 * t; px = x + Math.cos(t) * r; pz = z + Math.sin(t) * r; a = -t; }
      else if (style === 'wave') { px = x + i * .55; pz = z + Math.sin(i * .25) * 2; a = -Math.atan(Math.cos(i * .25) * .5) + Math.PI / 2; }
      else { const c = Math.cos(ry), s = Math.sin(ry); px = x + c * i * .55; pz = z - s * i * .55; a = ry + Math.PI / 2; }
      const q = new CANNON.Quaternion(); q.setFromEuler(0, a, 0); const it = boxOf(.12, 1, .5, cols[i % 6], 'Wood', { x: px, y: .5, z: pz }, .4); it.body.quaternion.copy(q); it.body.sleep(); }
    toast('Domino run placed — give the first one a push!', '#ff5a3c');
  }
  function newtonsCradle(x, z) { sbox(x, 3.2, z, 4, .2, .2, '#555'); sbox(x - 2, 1.6, z, .2, 3.2, .2, '#555'); sbox(x + 2, 1.6, z, .2, 3.2, .2, '#555');
    for (let i = 0; i < 5; i++) { const px = x - .8 + i * .4; const it = ballOf(.2, '#cfd6de', 'Steel', { x: px + (i === 0 ? -1.2 : 0), y: i === 0 ? 2 : 1.2, z }, 1); it.body.linearDamping = 0; it.body.angularDamping = 0; const anchor = new CANNON.Body({ mass: 0 }); anchor.position.set(px, 3.1, z); world.addBody(anchor); world.addConstraint(new CANNON.DistanceConstraint(anchor, it.body, 1.9)); lines.push([anchor, it.body]); } }
  const lines = []; const lineBuf = new Float32Array(400 * 6); const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(lineBuf, 3)); const lineMesh = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: '#333' })); lineMesh.frustumCulled = false; scene.add(lineMesh);
  function pendulum(x, z) { sbox(x, 4, z, .3, .3, .3, '#555'); const anchor = new CANNON.Body({ mass: 0 }); anchor.position.set(x, 4, z); world.addBody(anchor); const it = ballOf(.4, '#ffbf1f', 'Steel', { x: x + 2.5, y: 4, z }); world.addConstraint(new CANNON.DistanceConstraint(anchor, it.body, 2.5)); lines.push([anchor, it.body]); }
  function seesaw(x, z) { sbox(x, .5, z, .4, 1, 1.2, '#555'); const it = boxOf(6, .15, 1, '#ffbf1f', 'Wood', { x, y: 1.1, z }, 8); const piv = new CANNON.Body({ mass: 0 }); piv.position.set(x, 1, z); world.addBody(piv); world.addConstraint(new CANNON.HingeConstraint(piv, it.body, { pivotA: V(0, 0, 0), axisA: V(0, 0, 1), pivotB: V(0, -.1, 0), axisB: V(0, 0, 1) })); }
  function motorSpinner(x, z, speed = 3) { sbox(x, 1, z, .6, 2, .6, '#2b3040'); const arm = boxOf(7, .3, .6, '#ff5a3c', 'Steel', { x, y: 2.3, z }, 30); const piv = new CANNON.Body({ mass: 0 }); piv.position.set(x, 2.3, z); world.addBody(piv); const h = new CANNON.HingeConstraint(piv, arm.body, { pivotA: V(0, 0, 0), axisA: V(0, 1, 0), pivotB: V(0, 0, 0), axisB: V(0, 1, 0) }); h.enableMotor(); h.setMotorSpeed(speed); h.motorEquation.maxForce = 400; world.addConstraint(h); arm.body.allowSleep = false; }
  function conveyor(x, z, len = 14, dir = 1, speed = 3) { const m = sbox(x, .45, z, len, .3, 2, '#333', 0, 0, 0, ground, new THREE.MeshStandardMaterial({ map: patTex('hazard', '#ffcc00', [len / 2, 1]) })); sbox(x, .7, z - 1.1, len, .3, .1, '#ffbf1f'); sbox(x, .7, z + 1.1, len, .3, .1, '#ffbf1f');
    const c = { x0: x - len / 2, x1: x + len / 2, z0: z - 1, z1: z + 1, y: .6, dir, speed, tex: m.material.map }; conveyors.push(c); return c; }
  function bin(x, z) { sbox(x, .6, z - 1.5, 3, 1.2, .15, '#2ea7ff'); sbox(x, .6, z + 1.5, 3, 1.2, .15, '#2ea7ff'); sbox(x + 1.5, .6, z, .15, 1.2, 3, '#2ea7ff'); }
  function dropper(x, z, every = 2.2) { const d = { x, z, t: 0, every }; kin.push(dt => { d.t += dt; if (d.t > d.every && W.player.pos.z < -20 && countSpawned() < 360) { d.t = 0; const it = makeShape(pick(['Cube', 'Cylinder', 'Ball']), pick(['Wood', 'Toy', 'Rubber', 'Foam']), .55, V(x, 2.5, z)); it.spawned = 'drop'; it.life = 25; } }); staticMesh(new THREE.CylinderGeometry(.6, .4, 1, 16), '#8b5cf6', x, 3.2, z); }
  function trampoline(x, z, r = 2.5) { sbox(x, .3, z, r * 2, .4, r * 2, '#1b1d26', 0, 0, 0, bouncyStatic); staticMesh(new THREE.BoxGeometry(r * 2 - .3, .42, r * 2 - .3), '#ff4fa3', x, .31, z); }
  function ragdoll(x, y, z, shirt = pick(['#ff5a3c', '#2ea7ff', '#1fc497', '#ffbf1f', '#8b5cf6'])) {
    const skin = pick(['#f1c7a4', '#c68857', '#8d5a3b', '#e0a77a']); const parts = {};
    const P = (k, w, h, d, px, py, c, mass) => { parts[k] = boxOf(w, h, d, c, 'Rubber', { x: x + px, y: y + py, z }, mass); parts[k].body.angularDamping = .5; return parts[k].body; };
    const torso = P('torso', .5, .65, .28, 0, 1.15, shirt, 6), head = ballOf(.17, skin, 'Rubber', { x, y: y + 1.68, z }).body;
    const aL = P('aL', .14, .6, .14, -.36, 1.15, shirt, 1.2), aR = P('aR', .14, .6, .14, .36, 1.15, shirt, 1.2), lL = P('lL', .18, .82, .18, -.13, .42, '#2b3a55', 2), lR = P('lR', .18, .82, .18, .13, .42, '#2b3a55', 2);
    const j = (a, b, pa, pb) => world.addConstraint(new CANNON.PointToPointConstraint(a, V(...pa), b, V(...pb)));
    j(torso, head, [0, .33, 0], [0, -.2, 0]); j(torso, aL, [-.3, .28, 0], [0, .3, 0]); j(torso, aR, [.3, .28, 0], [0, .3, 0]); j(torso, lL, [-.13, -.33, 0], [0, .42, 0]); j(torso, lR, [.13, -.33, 0], [0, .42, 0]);
  }
  function robot(x, z, color = pick(['#2ea7ff', '#ff5a3c', '#1fc497', '#ffbf1f'])) {
    const ch = new CANNON.Body({ mass: 6, material: pm.Toy }); ch.addShape(new CANNON.Box(V(.5, .25, .6))); ch.position.set(x, .7, z); ch.angularDamping = .6; ch.allowSleep = false;
    const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1, .5, 1.2), mat(color)); g.add(b); const head = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .5), mat('#e9edf5')); head.position.set(0, .45, .2); g.add(head);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#0ff', emissive: '#0ff' })); e.position.set(s * .14, .5, .46); g.add(e); }
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .5), mat('#333')); ant.position.set(0, .85, .2); const tip = new THREE.Mesh(new THREE.SphereGeometry(.07), new THREE.MeshStandardMaterial({ color: '#f33', emissive: '#f33' })); tip.position.set(0, 1.1, .2); g.add(ant, tip);
    const R = sync(ch, g); const wheels = [];
    for (const s of [-1, 1]) { const w = new CANNON.Body({ mass: 1.2, material: pm.Rubber, shape: new CANNON.Sphere(.3) }); w.position.set(x + s * .7, .35, z); w.allowSleep = false; const wm = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .2, 16), mat('#222')); wm.geometry.rotateZ(Math.PI / 2); sync(w, wm);
      const h = new CANNON.HingeConstraint(ch, w, { pivotA: V(s * .7, -.3, 0), axisA: V(1, 0, 0), pivotB: V(0, 0, 0), axisB: V(1, 0, 0) }); h.enableMotor(); h.motorEquation.maxForce = 30; world.addConstraint(h); wheels.push(h); }
    const cast = new CANNON.Body({ mass: .3, material: pm.Ice, shape: new CANNON.Sphere(.15) }); cast.position.set(x, .2, z - .55); sync(cast, new THREE.Mesh(new THREE.SphereGeometry(.15), mat('#999'))); world.addConstraint(new CANNON.PointToPointConstraint(ch, V(0, -.35, -.55), cast, V(0, .1, 0)));
    robots.push({ ch, wheels, t: rand(0, 3), mode: 0, l: 4, r: 4, tip }); R.robot = true;
  }
  function jenga(x, z, layers = 16) { for (let l = 0; l < layers; l++) for (let i = 0; i < 3; i++) { const rot = l % 2; const it = boxOf(rot ? .5 : 1.5, .3, rot ? 1.5 : .5, pick(['#e8c48c', '#d9b077', '#f0d3a0']), 'Wood', { x: x + (rot ? (i - 1) * .5 : 0), y: .15 + l * .3, z: z + (rot ? 0 : (i - 1) * .5) }, .6); it.mesh.material = mm('Wood'); it.body.sleep(); } }
  function brickWall(x, z, w = 10, h = 7) { for (let r = 0; r < h; r++) for (let i = 0; i < w; i++) { const it = boxOf(1, .5, .5, '#c4553a', 'Brick', { x: x - w / 2 + i + (r % 2) * .5, y: .25 + r * .5, z }, 3); it.mesh.material = mm('Brick'); it.body.sleep(); } }
  function pyramidCans(x, z, n = 5) { for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const it = cylOf(.25, .25, .6, pick(['#ff5a3c', '#2ea7ff', '#1fc497', '#ffbf1f']), 'Steel', { x: x - (n - r) * .27 + i * .54 + .27, y: .3 + r * .6, z }, .5); it.body.sleep(); } }
  function bowling(x, z) { sbox(x, .05, z - 14, 3, .1, 30, '#e8c48c', 0, 0, 0, ground, new THREE.MeshStandardMaterial({ map: patTex('wood', '#e8c48c', [1, 8]) })); sbox(x - 1.6, .2, z - 14, .2, .4, 30, '#555'); sbox(x + 1.6, .2, z - 14, .2, .4, 30, '#555');
    const rows = [[0], [-.35, .35], [-.7, 0, .7], [-1.05, -.35, .35, 1.05]]; rows.forEach((r, ri) => r.forEach(px => { const it = cylOf(.12, .18, .9, '#ffffff', 'Wood', { x: x + px, y: .5, z: z - 26 - ri * .6 }, 1.5); it.body.sleep(); it.pin = true; }));
    ballOf(.35, '#1b1d26', 'Steel', { x, y: .5, z: z - 1 }, .6); const s = textMesh('Bowling lane: grab the ball (click) and throw (F)', .5, { bg: '#2b3040', size: 40 }); s.position.set(x, 2.2, z + 1); s.rotation.y = Math.PI; scene.add(s); }
  function target(x, y, z, ry = 0) { const tex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); ['#fff', '#ff5a3c', '#fff', '#ff5a3c', '#fff', '#ffbf1f'].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(128, 128, 128 - i * 21, 0, 7); g.fill(); }); return c; })());
    const m = sbox(x, y, z, 2.4, 2.4, .2, '#fff', ry, 0, 0, ground, [mat('#ddd'), mat('#ddd'), mat('#ddd'), mat('#ddd'), new THREE.MeshStandardMaterial({ map: tex }), new THREE.MeshStandardMaterial({ map: tex })]);
    const t = { x, y, z, ry, m, hits: 0 }; targets.push(t); sbox(x, y / 2 - .6, z, .2, y - 1.2, .2, '#555', ry); }
  function hoop(x, z) { sbox(x, 3.6, z, .2, 1.6, 2.2, '#fff', 0); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; staticBox(x - .55 + Math.cos(a) * .45, 3.1, z + Math.sin(a) * .45, .06, .06, .26, -a); } staticMesh(new THREE.TorusGeometry(.45, .04, 8, 24), '#ff5a3c', x - .55, 3.1, z, Math.PI / 2); sbox(x + .2, 1.5, z, .25, 3, .25, '#555');
    targets.push({ hoop: true, x: x - .55, y: 3.1, z, hits: 0 }); for (let i = 0; i < 3; i++) ballOf(.24, '#ff8a1f', 'Rubber', { x: x - 4 - i * .6, y: .4, z }, .5, 'rubber'); }
  function cannonGun(x, z, ry = 0, every = 5) { const g = new THREE.Group(); const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, 2.2, 18), mat('#2b3040', { metalness: .7 })); barrel.rotation.x = Math.PI / 2 - .25; barrel.position.y = 1.2; const wh = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .2, 18), mat('#8b4b20')); wh.rotation.z = Math.PI / 2; wh.position.set(.5, .6, 0); const wh2 = wh.clone(); wh2.position.x = -.5; g.add(barrel, wh, wh2); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); staticBox(x, .8, z, 1.2, 1.6, 1.4);
    cannons.push({ x, z, ry, t: 0, every }); }
  function bridge(x0, x1, z) { sbox(x0, 1.5, z, 1, 3, 2.2, '#8b5cf6'); sbox(x1, 1.5, z, 1, 3, 2.2, '#8b5cf6'); const n = Math.round((x1 - x0 - 1) / .62); let prev = null; const anchorL = new CANNON.Body({ mass: 0 }); anchorL.position.set(x0 + .5, 2.95, z); world.addBody(anchorL);
    for (let i = 0; i < n; i++) { const it = boxOf(.56, .12, 2, '#c98a4b', 'Wood', { x: x0 + .8 + i * .62, y: 2.95, z }, .8); it.mesh.material = mm('Wood'); const b = it.body; const a = prev || anchorL; world.addConstraint(new CANNON.PointToPointConstraint(a, V(prev ? .31 : 0, 0, .9), b, V(-.31, 0, .9))); world.addConstraint(new CANNON.PointToPointConstraint(a, V(prev ? .31 : 0, 0, -.9), b, V(-.31, 0, -.9))); prev = b; }
    const anchorR = new CANNON.Body({ mass: 0 }); anchorR.position.set(x1 - .5, 2.95, z); world.addBody(anchorR); world.addConstraint(new CANNON.PointToPointConstraint(prev, V(.31, 0, .9), anchorR, V(0, 0, .9))); world.addConstraint(new CANNON.PointToPointConstraint(prev, V(.31, 0, -.9), anchorR, V(0, 0, -.9))); }
  function carousel(x, z) { const b = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: pm.Rubber }); b.addShape(new CANNON.Cylinder(3, 3, .3, 24)); b.position.set(x, .3, z); b.angularVelocity.set(0, 1.2, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, .3, 32), new THREE.MeshStandardMaterial({ map: patTex('stripes', '#ff4fa3') })); sync(b, m, false); for (let i = 0; i < 6; i++) makeShape(pick(SHAPES), pick(['Toy', 'Rubber', 'Foam']), .5, V(x + Math.cos(i) * 2, 1, z + Math.sin(i) * 2)); }
  function elevator(x, z) { const b = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC }); b.addShape(new CANNON.Box(V(1.5, .15, 1.5))); b.position.set(x, .2, z); const m = new THREE.Mesh(new THREE.BoxGeometry(3, .3, 3), new THREE.MeshStandardMaterial({ map: patTex('hazard', '#ffcc00') })); sync(b, m, false); let t = 0; kin.push(dt => { t += dt; const y = 3.2 - Math.cos(t * .6) * 3; b.velocity.y = (y - b.position.y) / Math.max(dt, .001); }); }
  function marbleRun(x, z) { for (let i = 0; i < 5; i++) { const dir = i % 2 ? 1 : -1; sbox(x, 6 - i * 1.2, z, 6, .15, 1, pick(['#2ea7ff', '#1fc497', '#ffbf1f', '#ff4fa3', '#8b5cf6']), 0, 0, dir * .18); sbox(x, 6.25 - i * 1.2, z - .55, 6, .5, .08, '#fff', 0, 0, dir * .18); sbox(x, 6.25 - i * 1.2, z + .55, 6, .5, .08, '#fff', 0, 0, dir * .18); } sbox(x - 3.3, 3.3, z, .15, 6.6, 1.2, '#2b3040'); sbox(x + 3.3, 3.3, z, .15, 6.6, 1.2, '#2b3040');
    kin.push((() => { let t = 0; return dt => { t += dt; if (t > 1.6 && W.player.pos.z < -20 && countSpawned() < 360) { t = 0; const it = ballOf(.2, pick(['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3']), 'Steel', { x: x + 2.4, y: 7, z }, .3); it.spawned = 'drop'; it.life = 22; } }; })()); }
  function fanBlower(x, z, ry = 0) { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, .12, 8, 24), mat('#2ea7ff')); const bl = new THREE.Mesh(new THREE.BoxGeometry(2.2, .3, .05), mat('#ddd')); const bl2 = bl.clone(); bl2.rotation.z = Math.PI / 2; const hub = new THREE.Group(); hub.add(bl, bl2); g.add(ring, hub); g.position.set(x, 1.5, z); g.rotation.y = ry; scene.add(g); W.updaters.push((dt, t) => hub.rotation.z = t * 15);
    const dir = new CANNON.Vec3(Math.sin(ry), 0, Math.cos(ry)); forces.push(b => { const dx = b.position.x - x, dz = b.position.z - z, along = dx * dir.x + dz * dir.z; if (along > 0 && along < 12) { const perp = Math.hypot(dx - dir.x * along, dz - dir.z * along); if (perp < 1.8 && b.position.y < 4) { b.applyForce(dir.scale(Math.min(60, b.mass * 30) * (1 - along / 12)), b.position); b.wakeUp(); } } }); }
  function blackHole(x, y, z, life = 12) { const m = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 16), new THREE.MeshBasicMaterial({ color: '#000' })); const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .1, 8, 32), new THREE.MeshBasicMaterial({ color: '#8b5cf6' })); m.add(ring); m.position.set(x, y, z); scene.add(m); popIn(m);
    const f = b => { const dx = x - b.position.x, dy = y - b.position.y, dz = z - b.position.z, d = Math.hypot(dx, dy, dz); if (d < 14 && d > .3) { const k = b.mass * 60 / (d * d + 1); b.applyForce(V(dx / d * k, dy / d * k + b.mass * 9.82 * .5, dz / d * k), b.position); b.wakeUp(); } }; forces.push(f);
    let t = 0; const u = (dt) => { t += dt; ring.rotation.x += dt * 3; ring.rotation.y += dt * 2; if (t > life) { scene.remove(m); forces.splice(forces.indexOf(f), 1); W.updaters.splice(W.updaters.indexOf(u), 1); } }; W.updaters.push(u); toast('Black hole! It vanishes in ' + life + 's', '#8b5cf6'); }
  function balloon(pos) { const c = pick(['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3']); const it = ballOf(.45, c, 'Foam', pos, 1); it.mesh.scale.y = 1.15; it.body.linearDamping = .5; forces.push(b => { if (b === it.body) b.applyForce(V(0, b.mass * 9.82 * 1.4, 0), b.position); }); }
  function bomb(pos) { const it = ballOf(.35, '#1b1d26', 'Steel', pos, .3); const fuse = new THREE.Mesh(new THREE.SphereGeometry(.08), new THREE.MeshBasicMaterial({ color: '#ffbf1f' })); fuse.position.y = .38; it.mesh.add(fuse); bombs.push({ it, t: 3, fuse }); }
  function explode(at, power = 60, radius = 7) { sfx.boom(); for (const it of items) { const b = it.body; if (b.mass === 0) continue; const d = b.position.vsub(at), l = d.length(); if (l < radius && l > .01) { d.normalize(); b.applyImpulse(d.scale(power * b.mass * (1 - l / radius) / Math.max(1, b.mass * .2) + 2).vadd(V(0, power * .2, 0)), b.position); b.wakeUp(); } }
    const fl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffbf1f', transparent: true, opacity: .9 })); fl.position.copy(at); scene.add(fl); let k = 0; const u = dt => { k += dt; fl.scale.setScalar(1 + k * 12); fl.material.opacity = .9 - k * 2; if (k > .45) { scene.remove(fl); W.updaters.splice(W.updaters.indexOf(u), 1); } }; W.updaters.push(u); }
  function launchPad(x, z) { sbox(x, .1, z, 2.4, .2, 2.4, '#ffbf1f'); const pad = { x, z, cd: 0 }; forces.push(b => { if (Math.abs(b.position.x - x) < 1.2 && Math.abs(b.position.z - z) < 1.2 && b.position.y < 1.2 && b.velocity.y < 1) { b.velocity.y = 14; b.velocity.x += (Math.random() - .5) * 2; beep(500, .1, 'square', .1, 800); } }); W.bouncePads.push({ x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2 }); }
  function car(pos) { const ch = new CANNON.Body({ mass: 15, material: pm.Toy }); ch.addShape(new CANNON.Box(V(1, .3, .55))); ch.position.copy(pos); ch.position.y = 1; const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(2, .6, 1.1), mat(pick(['#ff5a3c', '#2ea7ff', '#ffbf1f']))); const cab = new THREE.Mesh(new THREE.BoxGeometry(1, .45, 1), mat('#bfe9ff', { transparent: true, opacity: .7 })); cab.position.set(-.2, .5, 0); g.add(b, cab); sync(ch, g);
    const hs = []; for (const [sx, sz] of [[-.7, -.7], [-.7, .7], [.7, -.7], [.7, .7]]) { const w = new CANNON.Body({ mass: 1.5, material: pm.Rubber, shape: new CANNON.Sphere(.35) }); w.position.set(ch.position.x + sx, .35, ch.position.z + sz); const wm = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .25, 16), mat('#222')); wm.geometry.rotateX(Math.PI / 2); sync(w, wm); const h = new CANNON.HingeConstraint(ch, w, { pivotA: V(sx, -.3, sz), axisA: V(0, 0, 1), pivotB: V(0, 0, 0), axisB: V(0, 0, 1) }); world.addConstraint(h); if (sx < 0) { h.enableMotor(); h.setMotorSpeed(-8); h.motorEquation.maxForce = 40; } hs.push(h); w.allowSleep = false; } ch.allowSleep = false; }
  function chain(pos, n = 10) { const anchor = new CANNON.Body({ mass: 0 }); anchor.position.set(pos.x, 6, pos.z); world.addBody(anchor); let prev = anchor; for (let i = 0; i < n; i++) { const it = ballOf(.15, '#9aa3ad', 'Steel', { x: pos.x, y: 5.6 - i * .4, z: pos.z }, .3); world.addConstraint(new CANNON.DistanceConstraint(prev, it.body, .4)); lines.push([prev, it.body]); prev = it.body; } const w = boxOf(.8, .8, .8, '#ff5a3c', 'Rubber', { x: pos.x, y: 5.6 - n * .4 - .3, z: pos.z }, 4); world.addConstraint(new CANNON.DistanceConstraint(prev, w.body, .5)); lines.push([prev, w.body]); }

  // ---------- catalog (hundreds of entries) ----------
  const CAT = [];
  for (const sh of SHAPES) for (const M of MATS) for (const [sz, s] of SIZES) CAT.push({ cat: 'Shapes', name: `${M[0]} ${sh.toLowerCase()} · ${sz}`, color: M[1], tag: M[2], make: p => makeShape(sh, M[0], s, p) });
  const sports = [['Soccer ball', .22, '#ffffff', 'Rubber', 'polka'], ['Basketball', .24, '#ff8a1f', 'Rubber', 'rubber'], ['Bowling ball', .35, '#1b1d26', 'Steel'], ['Beach ball', .45, '#ff4fa3', 'Foam', 'stripes'], ['Tennis ball', .1, '#c8f03c', 'Bouncy'], ['Golf ball', .06, '#ffffff', 'Rubber'], ['Ping-pong ball', .05, '#ff8a1f', 'Foam'], ['Medicine ball', .3, '#6b4f3a', 'Stone'], ['Cannonball', .25, '#333', 'Steel'], ['Marble', .08, '#2ea7ff', 'Glass'], ['Bouncy ball', .15, '#8b5cf6', 'Bouncy', 'polka'], ['Giant boulder', 1.1, '#8d8d8d', 'Stone', 'marble']];
  for (const [n, r, c, m, pat] of sports) CAT.push({ cat: 'Sports', name: n, color: c, make: p => ballOf(r, c, m, p, 1, pat) });
  CAT.push({ cat: 'Sports', name: 'Bowling pin', color: '#fff', make: p => cylOf(.12, .18, .9, '#fff', 'Wood', p, 1.5) }, { cat: 'Sports', name: 'Hockey puck', color: '#111', make: p => cylOf(.2, .2, .08, '#111', 'Rubber', p, .5) }, { cat: 'Sports', name: 'Basketball hoop', color: '#ff5a3c', make: p => hoop(p.x, p.z) }, { cat: 'Sports', name: 'Archery target', color: '#ff5a3c', make: p => target(p.x, 2.2, p.z, W.player.yaw) }, { cat: 'Sports', name: 'Bowling lane', color: '#e8c48c', make: p => bowling(p.x, p.z + 3) });
  const mach = [['Domino line (30)', () => dominoRun(W.player.pos.x - Math.sin(W.player.yaw) * 3, W.player.pos.z - Math.cos(W.player.yaw) * 3, 30, 'line', W.player.yaw + Math.PI / 2)], ['Domino line (80)', p => dominoRun(p.x, p.z, 80, 'line', W.player.yaw + Math.PI / 2)], ['Domino spiral', p => dominoRun(p.x, p.z, 70, 'spiral')], ['Domino wave', p => dominoRun(p.x, p.z, 50, 'wave')],
    ["Newton's cradle", p => newtonsCradle(p.x, p.z)], ['Pendulum', p => pendulum(p.x, p.z)], ['Seesaw', p => seesaw(p.x, p.z)], ['Motor spinner', p => motorSpinner(p.x, p.z, 3)], ['Turbo spinner', p => motorSpinner(p.x, p.z, 9)], ['Conveyor belt', p => conveyor(p.x, p.z, 10)], ['Box dropper', p => dropper(p.x, p.z)], ['Trampoline', p => trampoline(p.x, p.z)], ['Launch pad', p => launchPad(p.x, p.z)],
    ['Cannon', p => cannonGun(p.x, p.z, W.player.yaw + Math.PI, 4)], ['Fan blower', p => fanBlower(p.x, p.z, W.player.yaw + Math.PI)], ['Spinning carousel', p => carousel(p.x, p.z)], ['Elevator platform', p => elevator(p.x, p.z)], ['Marble run', p => marbleRun(p.x, p.z)], ['Rope bridge', p => bridge(p.x - 5, p.x + 5, p.z)], ['Hanging chain', p => chain(p)]];
  for (const [n, f] of mach) CAT.push({ cat: 'Machines', name: n, color: '#ff8a1f', make: f });
  for (const c of ['#2ea7ff', '#ff5a3c', '#1fc497', '#ffbf1f']) CAT.push({ cat: 'Robots & cars', name: 'Rover robot', color: c, make: p => robot(p.x, p.z, c) });
  CAT.push({ cat: 'Robots & cars', name: 'Robot squad (4)', color: '#8b5cf6', make: p => { for (let i = 0; i < 4; i++) robot(p.x + i * 1.6 - 2.4, p.z); } }, { cat: 'Robots & cars', name: 'Toy car', color: '#ff5a3c', make: p => car(p) }, { cat: 'Robots & cars', name: 'Monster race (3 cars)', color: '#ffbf1f', make: p => { for (let i = 0; i < 3; i++) car(new CANNON.Vec3(p.x, 1, p.z + i * 1.6 - 1.6)); } });
  for (const c of ['#ff5a3c', '#2ea7ff', '#1fc497', '#ffbf1f', '#8b5cf6']) CAT.push({ cat: 'People', name: 'Ragdoll human', color: c, make: p => ragdoll(p.x, 1.5, p.z, c) });
  CAT.push({ cat: 'People', name: 'Crowd of 6 ragdolls', color: '#ff4fa3', make: p => { for (let i = 0; i < 6; i++) ragdoll(p.x + (i % 3) * 1.2 - 1.2, 1.5 + Math.floor(i / 3) * 2.2, p.z); } }, { cat: 'People', name: 'Crash-test dummy', color: '#ffbf1f', make: p => ragdoll(p.x, 1.5, p.z, '#ffcc00') });
  const struct = [['Jenga tower', p => jenga(p.x, p.z, 16)], ['Tall jenga (24)', p => jenga(p.x, p.z, 24)], ['Brick wall', p => brickWall(p.x, p.z, 8, 6)], ['Big brick wall', p => brickWall(p.x, p.z, 12, 9)], ['Can pyramid', p => pyramidCans(p.x, p.z, 5)], ['Crate stack', p => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) { const it = makeShape('Cube', 'Wood', .9, V(p.x + j * .95 + i * .47 - 1.4, .45 + i * .92, p.z)); it.body.sleep(); } }], ['Block tower', p => { for (let i = 0; i < 10; i++) makeShape('Cube', 'Toy', .7, V(p.x, .35 + i * .71, p.z)).body.sleep(); }], ['Plank house', p => { for (let i = 0; i < 6; i++) { makeShape('Plank', 'Wood', 1, V(p.x - 1, .6 + i * 1.2, p.z)).body.quaternion.setFromEuler(0, 0, Math.PI / 2); makeShape('Plank', 'Wood', 1, V(p.x + 1, .6 + i * 1.2, p.z)).body.quaternion.setFromEuler(0, 0, Math.PI / 2); makeShape('Plank', 'Wood', 1, V(p.x, 1.3 + i * 1.2, p.z)); } }]];
  for (const [n, f] of struct) CAT.push({ cat: 'Structures', name: n, color: '#c4553a', make: f });
  CAT.push({ cat: 'Forces & fun', name: 'Bomb (3 s fuse)', color: '#1b1d26', make: p => bomb(p) }, { cat: 'Forces & fun', name: 'Black hole', color: '#000', make: p => blackHole(p.x, 2.5, p.z) }, { cat: 'Forces & fun', name: 'Balloon', color: '#ff4fa3', make: p => balloon(p) }, { cat: 'Forces & fun', name: 'Balloon bunch (8)', color: '#ffbf1f', make: p => { for (let i = 0; i < 8; i++) balloon(V(p.x + rand(-1, 1), p.y + rand(0, 2), p.z + rand(-1, 1))); } }, { cat: 'Forces & fun', name: 'Ball rain (40)', color: '#2ea7ff', make: p => { for (let i = 0; i < 40; i++) ballOf(rand(.1, .3), pick(['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3']), pick(['Rubber', 'Bouncy', 'Toy']), { x: p.x + rand(-3, 3), y: 6 + rand(0, 6), z: p.z + rand(-3, 3) }); } }, { cat: 'Forces & fun', name: 'Shape storm (30)', color: '#8b5cf6', make: p => { for (let i = 0; i < 30; i++) makeShape(pick(SHAPES), pick(MATS)[0], rand(.3, .8), V(p.x + rand(-3, 3), 5 + rand(0, 6), p.z + rand(-3, 3))); } });
  W.physCatalogSize = CAT.length;

  // ---------- prebuilt demo playground ----------
  const sign = (t, x, z, ry = 0, h = .55) => { const s = textMesh(t, h, { bg: '#2b3040', size: 40, pad: 14 }); s.position.set(x, 2.6, z); s.rotation.y = ry; scene.add(s); };
  dominoRun(-40, -68, 70, 'spiral'); sign('Domino spiral — push one!', -40, -60);
  newtonsCradle(-25, -40); sign("Newton's cradle", -25, -38.6);
  conveyor(-38, -48, 16, 1, 3); dropper(-45, -48); bin(-28.5, -48); sign('Conveyor factory', -38, -45.6);
  bowling(12, -46); trampoline(-10, -45, 3); ragdoll(-10, 3, -45); ragdoll(-9, 5, -45.5); sign('Ragdoll trampoline', -10, -41.8);
  motorSpinner(0, -60, 2.5); for (let i = 0; i < 8; i++) makeShape('Cube', 'Toy', .6, V(rand(-3, 3), 4 + i, -60 + rand(-2, 2))); sign('Motor spinner', 0, -56.2);
  seesaw(-20, -60); sign('Seesaw', -20, -58.6); jenga(-5, -72, 16); sign('Jenga', -5, -69.8);
  brickWall(26, -74, 10, 7); cannonGun(26, -60, Math.PI, 6); sign('Cannon vs brick wall', 26, -57.4);
  target(44, 2.2, -78.6, 0); target(38, 2.2, -78.6, 0); target(50, 2.2, -78.6, 0); for (let i = 0; i < 12; i++) ballOf(.2, '#ff5a3c', 'Rubber', { x: 44 + rand(-2, 2), y: .3, z: -64 + rand(-1, 1) }); sign('Target range — grab, aim, F to throw', 44, -62);
  { const cx = 36, cz = -44; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; sbox(cx + Math.cos(a) * 7, .35, cz + Math.sin(a) * 7, .4, .7, 1.9, i % 2 ? '#ffbf1f' : '#1b1d26', -a); } for (let i = 0; i < 4; i++) robot(cx + rand(-3, 3), cz + rand(-3, 3)); sign('Robot arena', 36, -36.4); }
  bridge(-50, -38, -33); sign('Rope bridge', -44, -31); carousel(18, -36); sign('Carousel', 18, -32.6); elevator(-52, -58); marbleRun(48, -34); hoop(52, -60); pyramidCans(6, -76, 5); launchPad(-30, -34); fanBlower(0, -42, Math.PI / 2);
  W.addStation({ x: 0, z: -32, name: 'Spawn anything (B)', color: '#ff5a3c', action: () => openSpawn() });
  W.addStation({ x: -6, z: -32, name: 'Physics controls', color: '#ffbf1f', action: () => openControls() });

  // ---------- step, grab & throw ----------
  let timeScale = 1, frozen = false, held = null, holdDist = 3, score = 0;
  const hand = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC }); hand.collisionResponse = false; world.addBody(hand);
  const pb = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(.45) }); world.addBody(pb);
  const inZone = () => { const p = W.player.pos; return p.x > Z.x0 - 4 && p.x < Z.x1 + 4 && p.z > Z.z0 - 4 && p.z < Z.z1 + 8; };
  const countSpawned = () => items.reduce((n, i) => n + (i.spawned ? 1 : 0), 0);
  function removeItem(it) { world.removeBody(it.body); scene.remove(it.mesh); items.splice(items.indexOf(it), 1); }
  function trim() { let extra = countSpawned() - 420; for (let i = 0; i < items.length && extra > 0;) { if (items[i].spawned === 'drop' || items[i].spawned === true && extra > 60) { removeItem(items[i]); extra--; } else i++; } }
  function grab() {
    if (held) { release(); return; } const rc = W.lookRay(); rc.far = 9;
    const hits = rc.intersectObjects(items.filter(i => i.body.mass > 0).map(i => i.mesh), true); if (!hits.length) return;
    const it = hits[0].object.userData.item || hits[0].object.parent?.userData?.item; if (!it || it.body.mass === 0 || it.body.mass > 400) { if (it) toast('Too heavy to lift!', '#ff5a3c'); return; }
    holdDist = Math.max(1.6, hits[0].distance); const p = hits[0].point; const local = it.body.pointToLocalFrame(new CANNON.Vec3(p.x, p.y, p.z));
    hand.position.set(p.x, p.y, p.z); const c = new CANNON.PointToPointConstraint(it.body, local, hand, V(0, 0, 0), Math.min(400, it.body.mass * 60 + 20)); world.addConstraint(c); held = { it, c }; it.body.wakeUp(); it.body.angularDamping = .6; sfx.pop();
  }
  function release(throwIt) { if (!held) return; world.removeConstraint(held.c); const b = held.it.body; b.angularDamping = .08; if (throwIt) { const f = new THREE.Vector3(); W.camera.getWorldDirection(f); const sp = 22 / Math.sqrt(Math.max(1, b.mass * .25)); b.velocity.set(f.x * sp, f.y * sp + 2, f.z * sp); sfx.whoosh(); } held = null; }
  W.on('down', e => { if (!inZone()) return; if (e.button === 2) { if (held) release(true); else throwNew(); } else grab(); });
  W.on('key', e => { if (!inZone()) return; if (e.code === 'KeyF') { if (held) release(true); else throwNew(); } if (e.code === 'KeyB') openSpawn(); if (e.code === 'KeyX' && held) { const it = held.it; release(); if (it.spawned) removeItem(it); } });
  addEventListener('wheel', e => { if (held) holdDist = clamp(holdDist - e.deltaY * .004, 1.4, 8); }, { passive: true });
  function throwNew() { const f = new THREE.Vector3(); W.camera.getWorldDirection(f); const p = W.camera.position.clone().addScaledVector(f, 1); const it = ballOf(.18, pick(['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3']), 'Rubber', p, 1, 'rubber'); it.body.velocity.set(f.x * 24, f.y * 24 + 1.5, f.z * 24); it.life = 40; it.spawned = 'drop'; sfx.whoosh(); trim(); }
  W.on('zone', z => { if (z.id === 'phys') toast('Physics Lab: click to grab, F throws, B spawns. ' + CAT.length + ' things to try!', '#ff5a3c', 4200); });

  const tmpQ = new THREE.Quaternion(); let acc = 0;
  W.updaters.push((dt, t) => {
    if (!inZone()) { if (held) release(); return; }
    const pp = W.player.pos; pb.position.set(pp.x, pp.y + .9, pp.z); pb.velocity.set(W.player.vel.x, W.player.vel.y, W.player.vel.z);
    if (held) { const f = new THREE.Vector3(); W.camera.getWorldDirection(f); const tp = W.camera.position.clone().addScaledVector(f, holdDist); hand.position.set(tp.x, Math.max(.2, tp.y), tp.z); }
    if (!frozen) {
      for (const k of kin) k(dt * timeScale);
      for (const it of items) { const b = it.body; if (b.mass === 0 || b.sleepState === CANNON.Body.SLEEPING) continue; for (const f of forces) f(b);
        for (const c of conveyors) if (b.position.x > c.x0 && b.position.x < c.x1 && b.position.z > c.z0 && b.position.z < c.z1 && b.position.y < c.y + 1.2) { b.velocity.x += (c.speed * c.dir - b.velocity.x) * .15; } }
      for (const c of conveyors) c.tex.offset.x -= dt * timeScale * c.speed * c.dir / 2;
      for (const c of cannons) { c.t += dt * timeScale; if (c.t > c.every) { c.t = 0; const dx = Math.sin(c.ry), dz = Math.cos(c.ry); const it = ballOf(.3, '#222', 'Steel', { x: c.x + dx * 1.6, y: 1.6, z: c.z + dz * 1.6 }, .4); it.body.velocity.set(dx * 26, 4, dz * 26); it.spawned = 'drop'; it.life = 15; noise(.3, .35, 120); } }
      for (const bm of bombs.slice()) { bm.t -= dt * timeScale; bm.fuse.material.color.set(Math.sin(t * 30) > 0 ? '#ff5a3c' : '#ffbf1f'); if (bm.t <= 0) { bombs.splice(bombs.indexOf(bm), 1); explode(bm.it.body.position.clone()); removeItem(bm.it); } }
      for (const r of robots) { r.t -= dt; if (r.t < 0) { r.t = rand(1, 3); const m = Math.random(); [r.l, r.r] = m < .5 ? [5, 5] : m < .75 ? [5, -3] : [-3, 5]; if (Math.random() < .15) [r.l, r.r] = [-4, -4]; } r.wheels[0].setMotorSpeed(r.l); r.wheels[1].setMotorSpeed(r.r); r.tip.material.emissiveIntensity = (Math.sin(t * 8) + 1) / 2; }
      world.step(1 / 60, dt * timeScale, 4);
      for (const it of items) { if (it.life != null) { it.life -= dt; if (it.life < 0) { removeItem(it); continue; } } it.mesh.position.copy(it.body.position); it.mesh.quaternion.copy(it.body.quaternion); if (it.body.position.y < -20) it.body.position.set(0, 5, -50); }
      // targets
      for (const tg of targets) for (const it of items) { const b = it.body; if (b.mass === 0) continue; if (tg.hoop) { if (Math.hypot(b.position.x - tg.x, b.position.z - tg.z) < .35 && Math.abs(b.position.y - tg.y) < .15 && b.velocity.y < -1 && !it._hooped) { it._hooped = 2; score += 2; sfx.coin(); toast('SWISH! +2 · score ' + score, '#ff8a1f'); } if (it._hooped) it._hooped = Math.max(0, it._hooped - dt); continue; }
        const dx = b.position.x - tg.x, dy = b.position.y - tg.y, dz = b.position.z - tg.z; if (Math.abs(dz) < .5 && Math.hypot(dx, dy) < 1.2 && b.velocity.length() > 4 && !(it._hit > 0)) { it._hit = 1; const ring = Math.min(5, Math.floor(Math.hypot(dx, dy) / .21)); const pts = 10 - ring * 2; score += pts; sfx.coin(); toast(`Target hit! +${pts} · score ${score}`, '#ff5a3c'); } if (it._hit) it._hit = Math.max(0, it._hit - dt); }
    }
    const nL = Math.min(400, lines.length); for (let i = 0; i < nL; i++) { const [a, b] = lines[i]; lineBuf.set([a.position.x, a.position.y, a.position.z, b.position.x, b.position.y, b.position.z], i * 6); } lineGeo.setDrawRange(0, nL * 2); lineGeo.attributes.position.needsUpdate = true;
  });

  // ---------- spawn menu & controls ----------
  css('phys', `.spgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;padding:12px 16px 20px;overflow:auto;align-content:start}
  .spi{border:0;border-radius:14px;padding:10px;text-align:left;background:var(--panel2);cursor:pointer;display:flex;gap:9px;align-items:center;font-weight:700;font-size:13px;transition:transform .12s}
  .spi:hover{transform:translateY(-2px) scale(1.02)}.spi i{flex:none;width:26px;height:26px;border-radius:8px;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18)}
  .sptop{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px 0;align-items:center}`);
  let lastCat = 'Machines';
  function openSpawn() {
    const o = openOverlay({ title: `Spawn menu · ${CAT.length} things`, color: 'var(--coral)' }); const box = el('div'); box.style.cssText = 'display:flex;flex-direction:column;width:100%;min-height:0';
    const cats = ['All', ...new Set(CAT.map(c => c.cat))];
    box.innerHTML = `<div class="sptop"><input type="text" id="spq" placeholder="Search: rubber ball, robot, domino…" style="flex:1;min-width:180px">${cats.map(c => `<button class="chip ${c === lastCat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div><div class="spgrid" id="spg"></div>`;
    o.body.appendChild(box); const g = box.querySelector('#spg'), q = box.querySelector('#spq');
    const render = () => { const s = q.value.toLowerCase(); const list = CAT.map((c, i) => [c, i]).filter(([c]) => (lastCat === 'All' || c.cat === lastCat) && (!s || c.name.toLowerCase().includes(s))); g.innerHTML = list.map(([c, i]) => `<button class="spi" data-i="${i}"><i style="background:${c.color}"></i>${esc(c.name)}</button>`).join('') || '<p class="muted">Nothing matches that search.</p>'; };
    box.querySelector('.sptop').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; lastCat = b.dataset.c; box.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); render(); });
    q.oninput = () => { if (q.value) { lastCat = 'All'; box.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x.dataset.c === 'All')); } render(); };
    g.addEventListener('click', e => { const b = e.target.closest('.spi'); if (!b) return; const c = CAT[+b.dataset.i]; if (!e.shiftKey) closeOverlay(); spawnAt(c); }); render(); setTimeout(() => q.focus(), 50);
  }
  function spawnAt(c) { if (!inZone()) { W.teleport(0, -36, 0); } const f = new THREE.Vector3(); W.camera.getWorldDirection(f); f.y = 0; f.normalize(); const p = W.player.pos; let x = clamp(p.x + f.x * 4, Z.x0 + 2, Z.x1 - 2), z = clamp(p.z + f.z * 4, Z.z0 + 2, Z.z1 - 2);
    const before = items.length; c.make(new CANNON.Vec3(x, 2.2, z)); for (let i = before; i < items.length; i++) popIn(items[i].mesh, 350); sfx.pop(); trim(); }
  function openControls() {
    const o = openOverlay({ title: 'Physics controls', color: 'var(--sun)' }); const d = el('div', 'scrolly'); d.style.cssText = 'padding:22px;width:100%;max-width:760px;margin:0 auto;display:grid;gap:16px';
    d.innerHTML = `<label><b>Gravity</b> <span id="gv">${(-world.gravity.y).toFixed(1)}</span> m/s² <input type="range" id="gr" min="-5" max="25" step=".1" value="${-world.gravity.y}"></label>
    <div class="row"><button class="chip" data-g="9.82">Earth</button><button class="chip" data-g="1.62">Moon</button><button class="chip" data-g="3.71">Mars</button><button class="chip" data-g="24.8">Jupiter</button><button class="chip" data-g="0">Space</button><button class="chip" data-g="-2">Upside down</button></div>
    <label><b>Time speed</b> <span id="tv">${timeScale}</span>× <input type="range" id="ts" min=".1" max="2" step=".05" value="${timeScale}"></label>
    <div class="row"><button class="btn s" id="fz">${frozen ? 'Unfreeze time' : 'Freeze time'}</button><button class="btn c" id="ex">Explode everything near me</button><button class="btn" id="cl">Clear spawned things</button><button class="btn m" id="wk">Wake everything</button></div>
    <p class="muted">Score from targets and hoops: <b>${score}</b>. Bodies in the world: <b>${items.length}</b>.</p>`;
    o.body.appendChild(d);
    const setG = g => { world.gravity.set(0, -g, 0); d.querySelector('#gv').textContent = (+g).toFixed(1); d.querySelector('#gr').value = g; items.forEach(i => i.body.wakeUp()); };
    d.querySelector('#gr').oninput = e => setG(+e.target.value); d.querySelectorAll('[data-g]').forEach(b => b.onclick = () => setG(+b.dataset.g));
    d.querySelector('#ts').oninput = e => { timeScale = +e.target.value; d.querySelector('#tv').textContent = timeScale; };
    d.querySelector('#fz').onclick = e => { frozen = !frozen; e.target.textContent = frozen ? 'Unfreeze time' : 'Freeze time'; };
    d.querySelector('#ex').onclick = () => { closeOverlay(); const p = W.player.pos; explode(new CANNON.Vec3(p.x, 1, p.z - 3), 80, 12); };
    d.querySelector('#cl').onclick = () => { for (const it of items.slice()) if (it.spawned) removeItem(it); toast('Cleared!'); };
    d.querySelector('#wk').onclick = () => { items.forEach(i => i.body.wakeUp()); toast('Everything is awake'); };
  }
}
