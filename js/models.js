// Procedural 3D models of electronic parts, built in millimetres (scale them for the world)
import { THREE, mat, canvasTex } from './core.js';

const B = (w, h, d, c, o) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c, o) : c);
const C = (rt, rb, h, c, seg = 24, o) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? mat(c, o) : c);
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
function labelTex(text, bg, fg = '#fff', w = 512, h = 256, extra) {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (extra) extra(g, w, h); g.fillStyle = fg; g.font = `700 ${h * .28}px Fredoka`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2); }, 'lbl' + text + bg + fg + w + h);
}
function pcb(w, d, color, text) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: labelTex(text || '', color, 'rgba(255,255,255,.85)', 512, Math.round(512 * d / w), (g, W, H) => { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(Math.random() * W, Math.random() * H); g.lineTo(Math.random() * W, Math.random() * H); g.stroke(); } }), roughness: .6 });
  const mats = [mat(color), mat(color), m, mat(color), mat(color), mat(color)];
  return new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, d), mats);
}
function header(n, x, z, horiz = true, color = '#151515') {
  const g = new THREE.Group(); const p = 2.54; const strip = horiz ? B(n * p, 8.5, 2.5, color) : B(2.5, 8.5, n * p, color);
  strip.position.y = 4.25; g.add(strip); g.position.set(x, .8, z); return g;
}
function pins(n, x, z, horiz = true) { const g = new THREE.Group(); const pm = mat('#d8b24a', { metalness: .8, roughness: .3 }); for (let i = 0; i < n; i++) { const p = B(.6, 6, .6, pm); p.position.set(horiz ? i * 2.54 - (n - 1) * 1.27 : 0, 3, horiz ? 0 : i * 2.54 - (n - 1) * 1.27); g.add(p); } g.position.set(x, 1, z); return g; }
function legs(g, xs, len = 18, metal = '#c9ccd3') { const m = mat(metal, { metalness: .8, roughness: .3 }); for (const x of xs) { const l = C(.3, .3, len, m, 6); l.position.set(x, -len / 2, 0); g.add(l); } }

export const MODELS = {
  uno() { const g = new THREE.Group(); g.add(pcb(68.6, 53.3, '#00838f', 'UNO')); g.add(at(B(16, 11, 12, '#c0c4cc', { metalness: .9, roughness: .3 }), -30, 6.3, -12)); g.add(at(B(14, 11, 9, '#111'), -31, 6.3, 16));
    g.add(at(B(35, 4, 8, '#1a1a1a'), 10, 2.8, 14)); g.add(header(10, 3, -24)); g.add(header(8, 24, -24)); g.add(header(8, -3, 24.5)); g.add(header(6, 22, 24.5));
    g.add(at(B(5, 2, 5, '#ddd'), -25, 1.8, -20)); const led = at(B(2, 1.2, 1.2, '#7cff6b', { emissive: '#3c3' }), 0, 1.4, -18); g.add(led); return g; },
  nano() { const g = new THREE.Group(); g.add(pcb(45, 18, '#0d47a1', 'NANO')); g.add(pins(15, 0, -7.6)); g.add(pins(15, 0, 7.6)); g.add(at(B(8, 4, 7, '#c0c4cc', { metalness: .9 }), -21, 2.8, 0)); g.add(at(B(9, 1.5, 9, '#111'), 4, 1.6, 0)); return g; },
  esp32() { const g = new THREE.Group(); g.add(pcb(51, 28, '#1b1b1b', 'ESP32')); g.add(at(B(18, 3, 16, '#c8ccd4', { metalness: .9, roughness: .25 }), 12, 2.3, 0)); g.add(pins(15, -4, -12.6)); g.add(pins(15, -4, 12.6)); g.add(at(B(7, 3.5, 8, '#bbb', { metalness: .9 }), -24, 2.5, 0)); return g; },
  breadboard() { const g = new THREE.Group(); const t = canvasTex(820, 550, (x, W, H) => { x.fillStyle = '#f7f7f2'; x.fillRect(0, 0, W, H); x.fillStyle = '#e33'; x.fillRect(20, 30, W - 40, 4); x.fillRect(20, H - 34, W - 40, 4); x.fillStyle = '#36c'; x.fillRect(20, 100, W - 40, 4); x.fillRect(20, H - 104, W - 40, 4); x.fillStyle = '#ddd'; x.fillRect(0, H / 2 - 12, W, 24); x.fillStyle = '#333'; for (let c = 0; c < 30; c++)for (let r = 0; r < 14; r++) { const yy = [50, 80, 140, 165, 190, 215, 240, 310, 335, 360, 385, 410, 470, 500][r]; x.fillRect(30 + c * 26.5, yy, 8, 8); } }, 'bbtex');
    const m = [mat('#eee'), mat('#eee'), new THREE.MeshStandardMaterial({ map: t }), mat('#eee'), mat('#eee'), mat('#eee')]; const b = new THREE.Mesh(new THREE.BoxGeometry(82, 9, 55), m); b.position.y = 4.5; g.add(b); return g; },
  led(color = '#ff3030') { const g = new THREE.Group(); const lm = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .6, transparent: true, opacity: .85, roughness: .2 });
    const body = C(2.5, 2.5, 5, lm); body.position.y = 2.5; g.add(body); const dome = new THREE.Mesh(new THREE.SphereGeometry(2.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), lm); dome.position.y = 5; g.add(dome);
    const rim = C(2.9, 2.9, 1, lm); rim.position.y = .5; g.add(rim); legs(g, [-1.27, 1.27], 16); g.userData.glow = lm; return g; },
  rgbled() { const g = MODELS.led('#ffffff'); g.children[0].material = new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: .55, emissive: '#88f', emissiveIntensity: .4 }); return g; },
  resistor() { const g = new THREE.Group(); const body = C(1.2, 1.2, 6.5, '#e9d3a6', 16); body.rotation.z = Math.PI / 2; g.add(body);
    ['#a52a2a', '#111', '#a52a2a', '#d4af37'].forEach((c, i) => { const r = C(1.28, 1.28, .6, c, 16); r.rotation.z = Math.PI / 2; r.position.x = -2 + i * 1.3; g.add(r); });
    const lm = mat('#c9ccd3', { metalness: .8 }); for (const s of [-1, 1]) { const l = C(.3, .3, 6, lm, 6); l.rotation.z = Math.PI / 2; l.position.x = s * 6; g.add(l); } g.position.y = 1.2; return g; },
  button() { const g = new THREE.Group(); g.add(at(B(12, 3.5, 12, '#222'), 0, 1.75, 0)); g.add(at(C(3.5, 3.5, 3, '#e33'), 0, 5, 0)); g.add(at(B(12.5, .6, 12.5, '#c9ccd3', { metalness: .8 }), 0, 3.6, 0)); return g; },
  servo() { const g = new THREE.Group(); g.add(at(B(23, 22, 12, '#1e63d6'), 0, 11, 0)); g.add(at(B(32, 2.5, 12, '#1e63d6'), 0, 16, 0)); g.add(at(C(5.5, 5.5, 4, '#1e63d6'), 5.5, 24, 0)); const horn = at(B(20, 1.6, 4.5, '#f4f4f4'), 5.5, 26.5, 0); g.add(horn); g.add(at(C(1.6, 1.6, 1, '#ddd'), 5.5, 27.5, 0)); g.userData.horn = horn; return g; },
  ultrasonic() { const g = new THREE.Group(); const p = pcb(45, 20, '#1565c0', 'HC-SR04'); p.rotation.x = -Math.PI / 2; p.position.y = 10; g.add(p);
    for (const s of [-1, 1]) { const e = C(8, 8, 12, '#c9ccd3', 28, { metalness: .9, roughness: .3 }); e.rotation.x = Math.PI / 2; e.position.set(s * 13, 10, 6.8); g.add(e); const m = C(6.5, 6.5, 12.2, '#333', 28); m.rotation.x = Math.PI / 2; m.position.set(s * 13, 10, 6.9); g.add(m); }
    g.add(pins(4, 0, -1.2)); return g; },
  pot() { const g = new THREE.Group(); g.add(at(B(10, 7, 11, '#1e4fb8'), 0, 3.5, 0)); g.add(at(C(3.5, 3.5, 8, '#c9ccd3', 20, { metalness: .9 }), 0, 11, 0)); g.add(at(C(6, 6, 9, '#222', 24), 0, 13, 0)); legs(g, [-2.54, 0, 2.54], 8); return g; },
  buzzer() { const g = new THREE.Group(); g.add(at(C(6, 6, 9, '#111', 32), 0, 4.5, 0)); g.add(at(C(1.2, 1.2, 9.2, '#333', 12), 0, 4.6, 0)); legs(g, [-3.8, 3.8], 8); return g; },
  battery9v() { const g = new THREE.Group(); g.add(at(B(26, 48, 17, '#1d1d1d'), 0, 24, 0)); g.add(at(B(26.2, 18, 17.2, '#ff8a1f'), 0, 38, 0)); g.add(at(C(3, 3, 4, '#c9ccd3', 16, { metalness: .9 }), -6, 50, 0)); g.add(at(C(3.5, 3.5, 4, '#c9ccd3', 6, { metalness: .9 }), 6, 50, 0)); return g; },
  motor() { const g = new THREE.Group(); const b = C(12, 12, 25, '#c0c4cc', 28, { metalness: .8, roughness: .35 }); b.rotation.z = Math.PI / 2; b.position.y = 12; g.add(b); const s = C(1, 1, 10, '#ddd', 8, { metalness: .9 }); s.rotation.z = Math.PI / 2; s.position.set(17, 12, 0); g.add(s); const w = C(6, 6, 2, '#ffbf1f', 16); w.rotation.z = Math.PI / 2; w.position.set(21, 12, 0); g.add(w); g.userData.spin = w; return g; },
  lcd() { const g = new THREE.Group(); g.add(pcb(80, 36, '#0b7a3b', '')); g.add(at(B(71, 7, 26, '#151515'), 0, 4.3, 0)); const scr = new THREE.MeshStandardMaterial({ color: '#9be36b', emissive: '#4a8f20', emissiveIntensity: .5, map: labelTex('HELLO MAKER!', '#8fd65a', '#1e3a10', 512, 160) });
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(64, .5, 16), [mat('#8fd65a'), mat('#8fd65a'), scr, mat('#8fd65a'), mat('#8fd65a'), mat('#8fd65a')]), 0, 8, 0)); return g; },
  pir() { const g = new THREE.Group(); g.add(pcb(32, 24, '#0b7a3b', '')); const d = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f2f2f2', { roughness: .4 })); d.position.y = 1; g.add(d); return g; },
  ring() { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(18, 4, 8, 32), mat('#151515')); r.rotation.x = Math.PI / 2; g.add(r); const leds = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const lm = new THREE.MeshStandardMaterial({ color: '#fff', emissive: new THREE.Color().setHSL(i / 12, 1, .5), emissiveIntensity: 1 }); const l = at(B(5, 2, 5, lm), Math.cos(a) * 18, 3, Math.sin(a) * 18); g.add(l); leds.push(lm); } g.userData.leds = leds; return g; },
  relay() { const g = new THREE.Group(); g.add(pcb(50, 26, '#1d4fa8', '')); g.add(at(B(19, 15, 15, '#2a6fd6'), -5, 8, 0)); g.add(at(B(10, 10, 15, '#1a5dc2'), 18, 5.8, 0)); return g; },
  seg7() { const g = new THREE.Group(); g.add(at(B(12.6, 8, 19, '#1d1d1d'), 0, 4, 0)); const t = labelTex('8', '#1d1d1d', '#ff3b2f', 128, 192); const top = new THREE.MeshStandardMaterial({ map: t, emissive: '#ff2200', emissiveIntensity: .3, emissiveMap: t }); g.add(at(new THREE.Mesh(new THREE.BoxGeometry(12, .2, 18), [mat('#111'), mat('#111'), top, mat('#111'), mat('#111'), mat('#111')]), 0, 8.1, 0)); return g; },
  generic(label = 'SENSOR', color = '#0b7a3b', w = 32, d = 20) { const g = new THREE.Group(); g.add(pcb(w, d, color, label)); g.add(pins(3, 0, d / 2 - 2)); g.add(at(B(6, 3, 6, '#111'), -w / 4, 2.3, -2)); return g; },
};
export const MODEL_LIST = [
  ['uno', 'Arduino Uno'], ['nano', 'Arduino Nano'], ['esp32', 'ESP32'], ['breadboard', 'Breadboard'], ['led', 'LED'], ['rgbled', 'RGB LED'], ['resistor', 'Resistor'], ['button', 'Push button'],
  ['servo', 'Servo'], ['ultrasonic', 'Ultrasonic sensor'], ['pot', 'Potentiometer'], ['buzzer', 'Buzzer'], ['battery9v', '9V battery'], ['motor', 'DC motor'], ['lcd', 'LCD 16×2'], ['pir', 'PIR sensor'],
  ['ring', 'NeoPixel ring'], ['relay', 'Relay'], ['seg7', '7-segment'], ['generic', 'Sensor module'],
];
export function buildModel(kind, ...a) { const f = MODELS[kind] || MODELS.generic; const g = f(...a); g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); g.userData.kind = kind; return g; }
