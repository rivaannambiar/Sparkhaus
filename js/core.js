// Shared helpers for Sparkhaus: UI, sound, storage, textures, humans, downloads
import * as THREE from 'three';
export { THREE };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function css(id, text) { if (document.getElementById('css-' + id)) return; const s = document.createElement('style'); s.id = 'css-' + id; s.textContent = text; document.head.appendChild(s); }
export function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

// ---------- storage ----------
export function load(k, d) { try { const v = localStorage.getItem('sparkhaus:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }
export function save(k, v) { try { localStorage.setItem('sparkhaus:' + k, JSON.stringify(v)); } catch { } }

// ---------- toasts & confetti ----------
export function toast(msg, color = 'var(--sun)', ms = 2600) {
  const t = el('div', 'toast'); t.textContent = msg; t.style.borderLeftColor = color;
  $('#toasts').appendChild(t); setTimeout(() => { t.style.transition = '.4s'; t.style.opacity = 0; t.style.transform = 'translateY(-10px)'; setTimeout(() => t.remove(), 400); }, ms);
}
export function confetti(n = 90) {
  const cols = ['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#ff4fa3', '#8b5cf6', '#8fd61f'];
  for (let i = 0; i < n; i++) {
    const d = el('div'); const s = 6 + Math.random() * 8;
    Object.assign(d.style, { position: 'fixed', left: (40 + Math.random() * 20) + 'vw', top: '40vh', width: s + 'px', height: s * 0.6 + 'px', background: pick(cols), zIndex: 99, borderRadius: '2px', pointerEvents: 'none' });
    document.body.appendChild(d);
    const dx = (Math.random() - .5) * 900, dy = -300 - Math.random() * 400, r = Math.random() * 720;
    d.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${dx * .6}px,${dy}px) rotate(${r / 2}deg)`, offset: .4 }, { transform: `translate(${dx}px,${dy + 900}px) rotate(${r}deg)`, opacity: 0 }], { duration: 1800 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => d.remove();
  }
}

// ---------- sound ----------
let AC = null, master = null;
export const audio = { muted: load('muted', false) };
export function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .35; master.connect(AC.destination); } catch { return null; } }
  if (AC.state === 'suspended') AC.resume().catch(() => { });
  return AC;
}
export function out() { ac(); return master; }
export function beep(f = 660, d = .12, type = 'sine', v = .3, slide = 0) {
  if (audio.muted) return; const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), a.currentTime + d);
  g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d);
  o.connect(g); g.connect(master); o.start(); o.stop(a.currentTime + d + .02);
}
export function noise(d = .3, v = .2, hp = 800) {
  if (audio.muted) return; const a = ac(); if (!a) return;
  const b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v;
  s.buffer = b; s.connect(f); f.connect(g); g.connect(master); s.start();
}
export const sfx = {
  click: () => beep(900, .05, 'square', .12),
  pop: () => beep(520, .12, 'sine', .3, 600),
  ok: () => { beep(660, .1, 'triangle', .25); setTimeout(() => beep(990, .15, 'triangle', .25), 90); },
  bad: () => beep(200, .25, 'sawtooth', .15, -80),
  coin: () => { beep(988, .08, 'square', .15); setTimeout(() => beep(1319, .2, 'square', .15), 70); },
  whoosh: () => noise(.35, .15, 1500),
  boom: () => { noise(.8, .5, 60); beep(80, .5, 'sine', .5, -40); },
  fizz: () => noise(1.2, .12, 3000),
  open: () => { beep(440, .08, 'sine', .2, 200); setTimeout(() => beep(700, .1, 'sine', .2, 300), 60); },
};

// ---------- overlay manager ----------
const ovState = { cur: null, onOpen: null, onClose: null };
export function setOverlayHooks(open, close) { ovState.onOpen = open; ovState.onClose = close; }
export function openOverlay({ title, color = 'var(--sky)', onClose } = {}) {
  closeOverlay();
  const ov = $('#ov'); ov.classList.add('on');
  $('#ovh').style.background = color; $('#ovt').textContent = title;
  const body = $('#ovb'); body.innerHTML = ''; const tools = $('#ovtools'); tools.innerHTML = '';
  const handle = { body, tools, closers: onClose ? [onClose] : [], close: closeOverlay, onClose(f) { this.closers.push(f); } };
  ovState.cur = handle; ovState.onOpen && ovState.onOpen(); sfx.open();
  return handle;
}
export function closeOverlay() {
  const h = ovState.cur; if (!h) return; ovState.cur = null;
  for (const f of h.closers) { try { f(); } catch (e) { console.error(e); } }
  $('#ov').classList.remove('on'); $('#ovb').innerHTML = ''; ovState.onClose && ovState.onClose();
}
export const overlayOpen = () => !!ovState.cur;
document.addEventListener('DOMContentLoaded', () => { });
$('#ovx').addEventListener('click', closeOverlay);
window.addEventListener('keydown', e => { if (e.key === 'Escape' && ovState.cur && !e.defaultPrevented) { const t = e.target; if (t && t.dataset && t.dataset.keepesc) return; closeOverlay(); } });

// ---------- downloads (needs the downloads capability; falls back to copy) ----------
let dlNs; const dlP = (async () => { try { dlNs = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch { dlNs = null; } })();
export async function saveFile(filename, data) {
  await Promise.race([dlP, new Promise(r => setTimeout(r, 800))]);
  if (dlNs) { try { await dlNs.save({ filename, data }); toast('Saved ' + filename, 'var(--mint)'); return true; } catch (e) { if (e && e.code === 'declined') return false; } }
  if (!window.claude) { try { const blob = data instanceof Blob ? data : new Blob([data]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Downloaded ' + filename, 'var(--mint)'); return true; } catch { } }
  if (typeof data === 'string') { try { await navigator.clipboard.writeText(data); toast('Download unavailable here — copied to clipboard instead', 'var(--sky)'); return true; } catch { } }
  toast('Saving files is not available in this view', 'var(--coral)'); return false;
}

// ---------- canvas textures ----------
const texCache = new Map();
export function canvasTex(w, h, draw, key, repeat) {
  if (key && texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  if (key) texCache.set(key, t); return t;
}
function shade(hex, amt) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, amt); return '#' + c.getHexString(); }
export const PATTERNS = {
  plain: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); },
  wood: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = shade(c, (Math.random() - .5) * .12); g.lineWidth = 1 + Math.random() * 3; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 40 + i) * 4); g.stroke(); } },
  metal: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .08})`; g.fillRect(0, Math.random() * h, w, 1); } },
  checker: (g, w, h, c) => { const s = w / 8; for (let y = 0; y < 8; y++)for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? c : shade(c, .3); g.fillRect(x * s, y * s, s, s); } },
  brick: (g, w, h, c) => { g.fillStyle = '#d9d2c5'; g.fillRect(0, 0, w, h); const bh = h / 8; for (let r = 0; r < 8; r++)for (let i = -1; i < 5; i++) { g.fillStyle = shade(c, (Math.random() - .5) * .1); g.fillRect(i * w / 4 + (r % 2) * w / 8 + 2, r * bh + 2, w / 4 - 4, bh - 4); } },
  stripes: (g, w, h, c) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c : '#ffffff'; g.fillRect(i * w / 8, 0, w / 8, h); } },
  polka: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let y = 0; y < 6; y++)for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(x * w / 6 + (y % 2) * w / 12 + 10, y * h / 6 + 10, w / 28, 0, 7); g.fill(); } },
  marble: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(80,80,90,${.1 + Math.random() * .2})`; g.lineWidth = Math.random() * 2; g.beginPath(); let x = Math.random() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (Math.random() - .5) * 30; y += 10; g.lineTo(x, y); } g.stroke(); } },
  grid: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); } },
  tiles: (g, w, h, c) => { const s = w / 4; for (let y = 0; y < 4; y++)for (let x = 0; x < 4; x++) { g.fillStyle = shade(c, (Math.random() - .5) * .06); g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4); } g.globalCompositeOperation = 'destination-over'; g.fillStyle = shade(c, -.2); g.fillRect(0, 0, w, h); },
  hazard: (g, w, h) => { g.fillStyle = '#ffcc00'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * w / 4, h); g.lineTo(i * w / 4 + w / 8, h); g.lineTo(i * w / 4 + w / 8 + h, 0); g.lineTo(i * w / 4 + h, 0); g.fill(); } },
  rubber: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } },
  circuit: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,220,120,.55)'; g.lineWidth = 3; for (let i = 0; i < 24; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (Math.random() < .5) x += (Math.random() - .5) * 120; else y += (Math.random() - .5) * 120; g.lineTo(x, y); } g.stroke(); g.fillStyle = 'rgba(255,220,120,.8)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } },
  stars: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = '#fff'; g.globalAlpha = Math.random(); g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.globalAlpha = 1; },
};
export function patTex(name, color, repeat = [1, 1]) {
  return canvasTex(256, 256, (g, w, h) => (PATTERNS[name] || PATTERNS.plain)(g, w, h, color), name + color + repeat.join('x'), repeat);
}

// text label as a plane (crisp, double sided) or sprite
export function textCanvas(text, { size = 64, color = '#fff', bg = null, pad = 20, font = 'Fredoka', weight = 700, radius = 24 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `${weight} ${size}px ${font}`; const lines = String(text).split('\n');
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + pad * 2, h = lines.length * size * 1.15 + pad * 2;
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, radius); g.fill(); }
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'center';
  lines.forEach((l, i) => g.fillText(l, c.width / 2, pad + size * 1.15 * (i + .5)));
  return c;
}
export function textMesh(text, height = 1, opts = {}) {
  const c = textCanvas(text, opts); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * c.width / c.height, height), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.userData.canvas = c; return m;
}
export function textSprite(text, height = .4, opts = {}) {
  const c = textCanvas(text, opts); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(height * c.width / c.height, height, 1); return s;
}

// ---------- low-poly humans ----------
const matCache = new Map();
export function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts); if (matCache.has(k)) return matCache.get(k);
  const m = new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, ...opts }); matCache.set(k, m); return m;
}
const SKINS = ['#f1c7a4', '#e0a77a', '#c68857', '#8d5a3b', '#5c3a24', '#ffdbc0'];
const SHIRTS = ['#ff5a3c', '#2ea7ff', '#1fc497', '#ffbf1f', '#8b5cf6', '#ff4fa3', '#ff8a1f', '#22313f', '#ffffff'];
const PANTS = ['#2b3a55', '#3d3d3d', '#6b4f3a', '#1f5f8b', '#444a5a'];
export function makeHuman(o = {}) {
  const skin = o.skin || pick(SKINS), shirt = o.shirt || pick(SHIRTS), pants = o.pants || pick(PANTS), hair = o.hair || pick(['#2a1c12', '#5a3a1a', '#d9a640', '#111', '#a33', '#eee']);
  const g = new THREE.Group();
  const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
  const torso = box(.46, .6, .26, shirt); torso.position.y = 1.15; g.add(torso);
  const head = box(.3, .32, .3, skin); head.position.y = 1.65; g.add(head);
  const hr = box(.32, .1, .32, hair); hr.position.y = 1.82; g.add(hr);
  const eyeM = mat('#111'); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .02), eyeM); e.position.set(s * .07, 1.68, .155); g.add(e); }
  const limb = (w, h, c, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); const m = box(w, h, w, c); m.position.y = -h / 2; p.add(m); g.add(p); return p; };
  const armL = limb(.14, .58, shirt, -.31, 1.43), armR = limb(.14, .58, shirt, .31, 1.43);
  const handL = box(.13, .12, .13, skin); handL.position.y = -.62; armL.add(handL); const handR = handL.clone(); armR.add(handR);
  const legL = limb(.18, .85, pants, -.12, .85), legR = limb(.18, .85, pants, .12, .85);
  g.userData.parts = { torso, head, armL, armR, legL, legR };
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  if (o.apron) { const a = box(.4, .5, .02, o.apron); a.position.set(0, 1.05, .14); g.add(a); }
  if (o.hat) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .22, 12), mat(o.hat)); hat.position.y = 1.95; g.add(hat); }
  return g;
}
export function animHuman(g, t, speed = 1, wave = false) {
  const p = g.userData.parts; if (!p) return; const s = Math.sin(t * 7) * .6 * speed;
  p.legL.rotation.x = s; p.legR.rotation.x = -s; p.armL.rotation.x = -s * .8;
  p.armR.rotation.x = wave ? -2.6 + Math.sin(t * 10) * .4 : s * .8;
  p.torso.position.y = 1.15 + Math.abs(Math.sin(t * 7)) * .03 * speed;
}

// simple bounce-in animation helper for meshes
export function popIn(obj, ms = 500) {
  const s0 = obj.scale.clone(); obj.scale.setScalar(.001); const t0 = performance.now();
  const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); const e = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2); obj.scale.copy(s0).multiplyScalar(Math.max(.001, e)); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
