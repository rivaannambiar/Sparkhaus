// Circuit Lab: Arduino-style circuit editor + simulator + code/blocks + projects (+ 3D parts studio kiosk)
import { THREE, $, el, esc, css, toast, confetti, sfx, beep, ac, out, load, save, clamp, openOverlay, closeOverlay, saveFile, textMesh, mat, patTex } from './core.js';

// ---------- component library ----------
const S = { r: (x, y, w, h, f, rx = 4, ex = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${ex}/>`, c: (x, y, r, f, ex = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${ex}/>`, t: (x, y, s, txt, f = '#fff', a = 'middle', w = 700) => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="${a}" font-family="Nunito" font-weight="${w}">${txt}</text>` };
const glow = (x, y, r, col, on) => on ? `<circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="${col}" opacity="${.25 * on + .1}" filter="url(#blur)"/>` : '';
const LEDC = { red: '#ff3030', green: '#2fe05a', blue: '#3a7bff', yellow: '#ffd21f', white: '#f4f8ff', orange: '#ff8a1f', pink: '#ff4fa3', purple: '#a55cff' };
const hdr = (names, x0, y, dx = 12) => names.map((n, i) => ({ n, x: x0 + i * dx, y }));
function moduleArt(w, h, color, label, extra = '') { return S.r(0, 0, w, h - 10, color, 6) + extra + S.t(w / 2, h - 18, 9, label, 'rgba(255,255,255,.85)'); }
function modPins(names, w, h) { const x0 = w / 2 - (names.length - 1) * 6; return hdr(names, x0, h); }
const unoTop = ['GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'];
const unoBot = ['3V3', '5V', 'GND2', 'GND3', 'VIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
const DEF = {
  uno: { name: 'Arduino Uno', cat: 'Boards', w: 300, h: 210, desc: 'The brain! It runs your code. Digital pins D0–D13 switch things on/off, A0–A5 read sensors, 5V and GND power your parts.',
    pins: [...unoTop.map((n, i) => ({ n, x: 70 + i * 12 + (i > 7 ? 6 : 0), y: 12 })), ...unoBot.map((n, i) => ({ n, x: 96 + i * 12 + (i > 4 ? 10 : 0), y: 198 }))],
    art: (c, s) => S.r(0, 0, 300, 210, '#00838f', 12) + S.r(-10, 36, 46, 44, '#c7ccd4', 4) + S.r(-8, 140, 42, 40, '#1d1d1d', 4) + S.r(64, 4, 190, 16, '#1b1b1b', 3) + S.r(90, 190, 154, 16, '#1b1b1b', 3) + S.r(130, 120, 120, 26, '#1d1d1d', 3) + S.t(185, 105, 34, 'UNO', '#fff', 'middle', 800) + S.t(185, 76, 13, 'ARDUINO-STYLE BOARD', 'rgba(255,255,255,.7)') +
      unoTop.map((n, i) => S.t(70 + i * 12 + (i > 7 ? 6 : 0), 32, 7, n.replace('D', ''), '#fff')).join('') + unoBot.map((n, i) => S.t(96 + i * 12 + (i > 4 ? 10 : 0), 184, 7, n.replace(/GND\d/, 'GND'), '#fff')).join('') +
      S.r(50, 40, 10, 6, s.l13 ? '#ffd21f' : '#6b5a1a', 2) + S.t(48, 56, 8, 'L', '#fff') + glow(55, 43, 5, '#ffd21f', s.l13) + S.r(50, 66, 10, 6, s.on ? '#7cff6b' : '#2a5a2a', 2) + S.t(48, 82, 8, 'ON', '#fff') + glow(55, 69, 5, '#7cff6b', s.on ? .7 : 0) + S.r(64, 66, 10, 6, s.tx ? '#ffbf1f' : '#5a4a1a', 2) + S.t(70, 82, 8, 'TX', '#fff') },
  battery: { name: '9V battery', cat: 'Power', w: 60, h: 92, desc: 'Gives 9 volts. + is the positive side, − is negative (ground).', pins: [{ n: '+', x: 18, y: 0 }, { n: '-', x: 42, y: 0 }], drive: { '+': 9, '-': 0 },
    art: () => S.r(2, 8, 56, 84, '#1d1d1d', 6) + S.r(2, 50, 56, 42, '#ff8a1f', 0) + S.c(18, 6, 6, '#c9ccd3') + S.c(42, 6, 6, '#c9ccd3') + S.t(30, 40, 18, '9V') + S.t(18, 24, 12, '+') + S.t(42, 24, 12, '−') },
  aa: { name: '2× AA pack (3V)', cat: 'Power', w: 84, h: 50, desc: 'Two AA batteries make 3 volts.', pins: [{ n: '+', x: 84, y: 14 }, { n: '-', x: 84, y: 36 }], drive: { '+': 3, '-': 0 },
    art: () => S.r(0, 0, 76, 50, '#2b3040', 6) + S.r(6, 6, 62, 16, '#2fae5a', 8) + S.r(6, 28, 62, 16, '#2fae5a', 8) + S.t(37, 18, 9, 'AA 1.5V') + S.t(37, 40, 9, 'AA 1.5V') },
  resistor: { name: 'Resistor', cat: 'Basics', w: 60, h: 14, desc: 'Slows down current so LEDs don\'t burn out. 220Ω is perfect for an LED.', pins: [{ n: '1', x: 0, y: 7 }, { n: '2', x: 60, y: 7 }], props: { ohms: 220 }, weak: [['1', '2']],
    art: c => { const b = bands(c.props.ohms); return `<line x1="0" y1="7" x2="60" y2="7" stroke="#aab" stroke-width="2"/>` + S.r(14, 1, 32, 12, '#e9d3a6', 6) + b.map((col, i) => S.r(19 + i * 6, 1, 3, 12, col, 0)).join(''); } },
  led: { name: 'LED', cat: 'Basics', w: 24, h: 48, desc: 'Lights up when current flows from the long leg (anode +) to the short leg (cathode −). Always use a resistor!', pins: [{ n: 'K', x: 6, y: 48 }, { n: 'A', x: 18, y: 48 }], props: { color: 'red' },
    art: (c, s) => { const col = LEDC[c.props.color] || '#f33'; return glow(12, 12, 10, col, s.b || 0) + `<line x1="6" y1="26" x2="6" y2="48" stroke="#aab" stroke-width="2"/><path d="M18 26 L18 36 L18 48" stroke="#aab" stroke-width="2" fill="none"/>` + `<path d="M2 26 L2 12 A10 10 0 0 1 22 12 L22 26 Z" fill="${col}" opacity="${.45 + .55 * (s.b || 0)}" stroke="${col}"/>` + S.r(0, 24, 24, 4, col, 1) + (s.burn ? S.t(12, -4, 10, 'too bright!', '#ff5a3c') : ''); } },
  rgb: { name: 'RGB LED', cat: 'Basics', w: 48, h: 52, desc: 'Three LEDs in one (red, green, blue). Mix them for any colour. Long leg is common − (GND).', pins: hdr(['R', 'GND', 'G', 'B'], 6, 52), art: (c, s) => { const col = `rgb(${s.r * 255 | 0},${s.g * 255 | 0},${s.b * 255 | 0})`; const on = Math.max(s.r || 0, s.g || 0, s.b || 0); return glow(24, 16, 12, col, on) + `<path d="M10 32 L10 16 A14 14 0 0 1 38 16 L38 32 Z" fill="${on ? col : '#eef'}" opacity=".9" stroke="#ccd"/>` + [6, 18, 30, 42].map(x => `<line x1="${x}" y1="34" x2="${x}" y2="52" stroke="#aab" stroke-width="2"/>`).join(''); } },
  bulb: { name: 'Light bulb', cat: 'Basics', w: 40, h: 56, desc: 'Glows when voltage is across it. No polarity — either way round works.', pins: [{ n: '1', x: 14, y: 56 }, { n: '2', x: 26, y: 56 }], art: (c, s) => glow(20, 18, 14, '#ffe27a', s.b || 0) + S.c(20, 18, 16, s.b ? '#fff3b0' : '#eef1f6', 'stroke="#bbb"') + S.r(12, 32, 16, 14, '#9aa3ad', 2) + `<path d="M14 46 L14 56 M26 46 L26 56" stroke="#aab" stroke-width="2"/><path d="M14 24 q6 -10 12 0" stroke="${s.b ? '#ff8a1f' : '#888'}" fill="none" stroke-width="2"/>` },
  button: { name: 'Push button', cat: 'Inputs', w: 40, h: 40, desc: 'Connects its two sides only while pressed. Click and hold it while the simulation runs.', pins: [{ n: '1', x: 0, y: 8 }, { n: '2', x: 40, y: 8 }, { n: '1b', x: 0, y: 32 }, { n: '2b', x: 40, y: 32 }], props: { color: '#ff3b30' }, always: [['1', '1b'], ['2', '2b']], interactive: 'hold',
    art: (c, s) => S.r(4, 4, 32, 32, '#2b2f38', 4) + S.c(20, 20, s.pressed ? 9 : 11, c.props.color, `stroke="rgba(0,0,0,.3)" stroke-width="3"`) },
  switch: { name: 'Slide switch', cat: 'Inputs', w: 48, h: 34, desc: 'Click to flip. The middle pin (C) connects to either the left or the right pin.', pins: hdr(['L', 'C', 'R'], 12, 34), interactive: 'toggle', art: (c, s) => S.r(0, 0, 48, 22, '#2b3040', 4) + S.r(s.on ? 26 : 6, 4, 16, 14, '#ffbf1f', 3) + S.t(24, 32, 7, 'L  C  R', '#ccc') },
  pot: { name: 'Potentiometer', cat: 'Inputs', w: 48, h: 56, desc: 'A turnable knob. The middle pin (W) gives a voltage between the two outer pins — great for analogRead().', pins: hdr(['1', 'W', '2'], 12, 56), control: [{ k: 'v', label: 'Knob', min: 0, max: 1, step: .01, def: .5 }],
    art: (c, s) => { const a = -135 + (c.ctl.v ?? .5) * 270; return S.r(4, 14, 40, 30, '#1e4fb8', 4) + S.c(24, 22, 15, '#2b2f38') + `<line x1="24" y1="22" x2="${24 + Math.sin(a * Math.PI / 180) * 12}" y2="${22 - Math.cos(a * Math.PI / 180) * 12}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` + [12, 24, 36].map(x => `<line x1="${x}" y1="44" x2="${x}" y2="56" stroke="#aab" stroke-width="2"/>`).join(''); } },
  joystick: { name: 'Joystick', cat: 'Inputs', w: 84, h: 96, desc: 'Two knobs in one stick: VRx and VRy are analog, SW goes LOW when pressed.', pins: modPins(['GND', '5V', 'VRx', 'VRy', 'SW'], 84, 96), control: [{ k: 'x', label: 'X', min: 0, max: 1, step: .01, def: .5 }, { k: 'y', label: 'Y', min: 0, max: 1, step: .01, def: .5 }, { k: 'sw', label: 'Press', type: 'toggle' }], sensor: (c, v) => ({ VRx: v * c.ctl.x, VRy: v * c.ctl.y, SW: c.ctl.sw ? 0 : null }),
    art: c => moduleArt(84, 96, '#2b3040', 'JOYSTICK', S.c(42, 40, 26, '#1d1d1d') + S.c(42 + (c.ctl.x - .5) * 30, 40 + (c.ctl.y - .5) * 30, 13, c.ctl.sw ? '#ff5a3c' : '#555')) },
  keypad: { name: 'Touch pad', cat: 'Inputs', w: 60, h: 64, desc: 'Capacitive touch sensor (TTP223). OUT goes HIGH while touched.', pins: modPins(['GND', 'VCC', 'OUT'], 60, 64), control: [{ k: 'on', label: 'Touch', type: 'toggle' }], sensor: (c, v) => ({ OUT: c.ctl.on ? v : 0 }), art: c => moduleArt(60, 64, '#c0392b', 'TOUCH', S.c(30, 24, 16, c.ctl.on ? '#ffbf1f' : '#e74c3c', 'stroke="#fff" stroke-width="2"')) },
  tilt: { name: 'Tilt switch', cat: 'Inputs', w: 40, h: 50, desc: 'A tiny ball inside closes the switch when tilted. Toggle tilt in the inspector.', pins: [{ n: '1', x: 14, y: 50 }, { n: '2', x: 26, y: 50 }], control: [{ k: 'on', label: 'Tilted', type: 'toggle' }], dyn: c => c.ctl.on ? [['1', '2']] : [], art: c => S.r(6, 0, 28, 36, '#9aa3ad', 10) + S.c(20, c.ctl.on ? 28 : 10, 6, '#333') + `<path d="M14 36 L14 50 M26 36 L26 50" stroke="#aab" stroke-width="2"/>` },
  buzzer: { name: 'Buzzer', cat: 'Outputs', w: 44, h: 52, desc: 'Beeps when powered. With tone() it plays any note!', pins: [{ n: '+', x: 16, y: 52 }, { n: '-', x: 28, y: 52 }], art: (c, s) => S.c(22, 22, 20, '#1d1d1d') + S.c(22, 22, 4, '#444') + (s.f ? `<path d="M48 10 q8 12 0 24 M54 4 q12 18 0 36" stroke="#ffbf1f" stroke-width="2.5" fill="none" opacity=".9"><animate attributeName="opacity" values="1;.2;1" dur=".3s" repeatCount="indefinite"/></path>` : '') + S.t(22, 26, 9, '+', '#aaa') + `<path d="M16 42 L16 52 M28 42 L28 52" stroke="#aab" stroke-width="2"/>` },
  servo: { name: 'Servo motor', cat: 'Outputs', w: 110, h: 64, desc: 'Turns to an exact angle (0–180°). Use the Servo library: myServo.write(90).', pins: [{ n: 'GND', x: 0, y: 18 }, { n: '5V', x: 0, y: 32 }, { n: 'SIG', x: 0, y: 46 }],
    art: (c, s) => S.r(10, 8, 94, 50, '#1e63d6', 6) + S.c(76, 33, 14, '#1550b8') + `<g transform="rotate(${(s.ang ?? 90) - 90} 76 33)">${S.r(72, 4, 8, 58, '#f4f4f4', 4)}${S.c(76, 33, 4, '#bbb')}</g>` + S.t(38, 37, 11, 'SERVO') + S.t(38, 50, 9, Math.round(s.ang ?? 90) + '°', '#cde') + `<path d="M0 18 H10 M0 32 H10 M0 46 H10" stroke-width="3" stroke="#8b4513"/>` },
  motor: { name: 'DC motor', cat: 'Outputs', w: 70, h: 56, desc: 'Spins when powered. Swap the wires to spin the other way.', pins: [{ n: '+', x: 0, y: 18 }, { n: '-', x: 0, y: 38 }], art: (c, s) => S.r(6, 6, 44, 44, '#b8bec8', 20) + `<g transform="rotate(${s.rot || 0} 58 28)">${S.c(58, 28, 11, '#ffbf1f')}${S.r(56, 17, 4, 22, '#8a6a00', 1)}</g>` + S.t(28, 32, 10, 'M', '#555') },
  fan: { name: 'Fan', cat: 'Outputs', w: 64, h: 64, desc: 'A motor with blades — blows air when powered.', pins: [{ n: '+', x: 24, y: 64 }, { n: '-', x: 40, y: 64 }], art: (c, s) => S.r(0, 0, 64, 56, '#2b3040', 8) + `<g transform="rotate(${s.rot || 0} 32 28)">${[0, 120, 240].map(a => `<ellipse cx="32" cy="14" rx="7" ry="13" fill="#2ea7ff" transform="rotate(${a} 32 28)"/>`).join('')}</g>` + S.c(32, 28, 5, '#ddd') },
  vibe: { name: 'Vibration motor', cat: 'Outputs', w: 40, h: 40, desc: 'Buzzes like a phone when powered.', pins: [{ n: '+', x: 14, y: 40 }, { n: '-', x: 26, y: 40 }], art: (c, s) => `<g transform="translate(${s.rot ? Math.sin(s.rot) * 2 : 0},0)">${S.c(20, 18, 16, '#c9ccd3')}${S.c(20, 18, 7, '#888')}</g>` },
  relay: { name: 'Relay module', cat: 'Outputs', w: 96, h: 70, desc: 'A switch your Arduino flips. IN HIGH connects COM to NO (normally open). Perfect for pumps and lamps.', pins: [...modPins(['VCC', 'GND', 'IN'], 50, 70).map(p => ({ ...p, x: p.x - 4 })), { n: 'COM', x: 96, y: 16 }, { n: 'NO', x: 96, y: 32 }, { n: 'NC', x: 96, y: 48 }],
    dyn: (c, s) => s.on ? [['COM', 'NO']] : [['COM', 'NC']], art: (c, s) => moduleArt(90, 70, '#1d4fa8', 'RELAY', S.r(10, 8, 40, 32, '#2a6fd6', 3) + S.r(58, 6, 28, 48, '#1a5dc2', 3) + S.c(16, 48, 3, s.on ? '#ff3b30' : '#552') + S.t(66, 18, 7, 'COM') + S.t(66, 34, 7, 'NO') + S.t(66, 50, 7, 'NC')) },
  laser: { name: 'Laser module', cat: 'Outputs', w: 60, h: 40, desc: 'Shines a red dot when S is HIGH. Never point at eyes!', pins: modPins(['S', 'VCC', 'GND'], 46, 40), art: (c, s) => S.r(0, 0, 46, 30, '#1d1d1d', 4) + S.r(46, 10, 14, 10, '#c9ccd3', 2) + (s.on ? `<line x1="60" y1="15" x2="160" y2="15" stroke="#ff2020" stroke-width="3" opacity=".8"/>` + S.c(160, 15, 5, '#ff4040') : '') },
  traffic: { name: 'Traffic light', cat: 'Displays', w: 44, h: 110, desc: 'Three LEDs in a traffic light: R, Y and G pins, plus GND.', pins: modPins(['R', 'Y', 'G', 'GND'], 44, 110), art: (c, s) => S.r(4, 0, 36, 100, '#1d1d1d', 8) + [['#ff3030', s.R], ['#ffd21f', s.Y], ['#2fe05a', s.G]].map(([col, on], i) => glow(22, 18 + i * 30, 10, col, on) + S.c(22, 18 + i * 30, 11, on ? col : '#3a3a3a')).join('') },
  seg7: { name: '7-segment display', cat: 'Displays', w: 72, h: 100, desc: 'Shows a digit. Pins a–g light each bar (common cathode: COM to GND).', pins: modPins(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'COM'], 100, 100).map(p => ({ ...p, x: p.x - 14 })),
    art: (c, s) => { const on = k => s.seg && s.seg[k] ? '#ff3b2f' : '#3a1a1a'; const H = (x, y, k) => S.r(x, y, 26, 6, on(k), 3), Vv = (x, y, k) => S.r(x, y, 6, 26, on(k), 3); return S.r(0, 0, 72, 90, '#1d1d1d', 6) + H(23, 8, 'a') + Vv(50, 14, 'b') + Vv(50, 46, 'c') + H(23, 72, 'd') + Vv(17, 46, 'e') + Vv(17, 14, 'f') + H(23, 40, 'g'); } },
  ring: { name: 'NeoPixel ring (12)', cat: 'Displays', w: 100, h: 112, desc: 'Twelve colour LEDs you control one by one with the Adafruit_NeoPixel library.', pins: modPins(['DIN', '5V', 'GND'], 100, 112), n: 12,
    art: (c, s) => S.c(50, 50, 46, '#1d1d1d') + S.c(50, 50, 30, 'var(--panel,#fff)') + Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2, x = 50 + Math.sin(a) * 38, y = 50 - Math.cos(a) * 38, col = s.px && s.px[i] ? s.px[i] : null; return (col ? glow(x, y, 5, col, 1) : '') + S.r(x - 5, y - 5, 10, 10, col || '#eee', 2); }).join('') },
  strip: { name: 'NeoPixel strip (8)', cat: 'Displays', w: 132, h: 40, desc: 'A strip of eight addressable colour LEDs.', pins: modPins(['DIN', '5V', 'GND'], 132, 40), n: 8, art: (c, s) => S.r(0, 0, 132, 28, '#1d1d1d', 4) + Array.from({ length: 8 }, (_, i) => { const col = s.px && s.px[i]; return (col ? glow(10 + i * 16, 14, 5, col, 1) : '') + S.r(4 + i * 16, 8, 12, 12, col || '#eee', 2); }).join('') },
  lcd: { name: 'LCD 16×2 (I2C)', cat: 'Displays', w: 220, h: 96, desc: 'Shows two lines of text. Wire SDA→A4 and SCL→A5, then use LiquidCrystal_I2C.', pins: [{ n: 'GND', x: 0, y: 24 }, { n: 'VCC', x: 0, y: 40 }, { n: 'SDA', x: 0, y: 56 }, { n: 'SCL', x: 0, y: 72 }],
    art: (c, s) => S.r(6, 0, 214, 96, '#0b7a3b', 6) + S.r(18, 14, 192, 66, '#151515', 3) + S.r(24, 20, 180, 54, s.bl ? '#9be36b' : '#4f6b3a', 2) + (s.lines || ['', '']).map((l, r) => `<text x="30" y="${42 + r * 24}" font-family="JetBrains Mono" font-size="18" fill="#1e3a10">${esc(l.padEnd(16).slice(0, 16)).replace(/ /g, '&#160;')}</text>`).join('') },
  meter: { name: 'Multimeter', cat: 'Tools', w: 80, h: 110, desc: 'Measures the voltage between its red (+) and black (−) probes.', pins: [{ n: '+', x: 26, y: 110 }, { n: '-', x: 54, y: 110 }], art: (c, s) => S.r(0, 0, 80, 100, '#ffbf1f', 10) + S.r(8, 8, 64, 30, '#c8d8b0', 3) + S.t(40, 30, 17, s.v == null ? '--.-' : s.v.toFixed(2) + 'V', '#1b1d26', 'middle', 800) + S.c(40, 66, 16, '#2b3040') + S.c(26, 92, 5, '#ff3030') + S.c(54, 92, 5, '#111') },
};
// sensor modules (VCC/GND/OUT style, controlled by sliders)
const SENS = [
  ['ultra', 'Ultrasonic distance', '#1565c0', 'HC-SR04', ['VCC', 'TRIG', 'ECHO', 'GND'], [{ k: 'd', label: 'Distance (cm)', min: 2, max: 400, step: 1, def: 60 }], 'Measures distance with sound echoes. Use pulseIn(echoPin, HIGH) / 58 to get centimetres.', null],
  ['pir', 'PIR motion sensor', '#0b7a3b', 'PIR', ['VCC', 'OUT', 'GND'], [{ k: 'on', label: 'Motion', type: 'toggle' }], 'OUT goes HIGH when something warm moves nearby.', (c, v) => ({ OUT: c.ctl.on ? v : 0 })],
  ['ldr', 'Light sensor (LDR)', '#2b3040', 'LIGHT', ['VCC', 'GND', 'AO'], [{ k: 'v', label: 'Light level', min: 0, max: 1, step: .01, def: .6 }], 'Brighter light → higher analogRead() value.', (c, v) => ({ AO: v * c.ctl.v })],
  ['temp', 'Temperature (LM35)', '#3d3d3d', 'LM35', ['+VS', 'VOUT', 'GND'], [{ k: 't', label: 'Temperature (°C)', min: -10, max: 110, step: 1, def: 24 }], 'Outputs 10 mV per °C. temperature = analogRead(A0) * 500.0 / 1023.', (c, v) => ({ VOUT: Math.max(0, c.ctl.t) * .01 })],
  ['dht', 'Temp + humidity (DHT22)', '#e9edf5', 'DHT22', ['VCC', 'DATA', 'GND'], [{ k: 't', label: 'Temperature (°C)', min: -20, max: 60, step: .5, def: 23 }, { k: 'h', label: 'Humidity (%)', min: 0, max: 100, step: 1, def: 45 }], 'Digital sensor: use the DHT library: dht.readTemperature().', null],
  ['soil', 'Soil moisture', '#7a5230', 'SOIL', ['VCC', 'GND', 'AO'], [{ k: 'v', label: 'Wetness', min: 0, max: 1, step: .01, def: .3 }], 'Higher value = wetter soil. Water your plants!', (c, v) => ({ AO: v * c.ctl.v })],
  ['water', 'Water level', '#c0392b', 'WATER', ['S', 'VCC', 'GND'], [{ k: 'v', label: 'Water depth', min: 0, max: 1, step: .01, def: .2 }], 'Reads how deep the water is.', (c, v) => ({ S: v * c.ctl.v })],
  ['gas', 'Gas sensor (MQ-2)', '#555', 'MQ-2', ['VCC', 'GND', 'DO', 'AO'], [{ k: 'v', label: 'Smoke / gas', min: 0, max: 1, step: .01, def: .1 }], 'Detects smoke and gas. DO goes LOW above the threshold.', (c, v) => ({ AO: v * c.ctl.v, DO: c.ctl.v > .5 ? 0 : v })],
  ['sound', 'Sound sensor', '#1d4fa8', 'MIC', ['AO', 'GND', 'VCC', 'DO'], [{ k: 'v', label: 'Loudness', min: 0, max: 1, step: .01, def: .1 }], 'Hears noise. Try a clap detector!', (c, v) => ({ AO: v * c.ctl.v, DO: c.ctl.v > .6 ? v : 0 })],
  ['flame', 'Flame sensor', '#2b3040', 'FLAME', ['VCC', 'GND', 'DO', 'AO'], [{ k: 'v', label: 'Flame', min: 0, max: 1, step: .01, def: 0 }], 'Spots fire (infrared light). DO goes LOW when a flame is seen.', (c, v) => ({ AO: v * (1 - c.ctl.v), DO: c.ctl.v > .5 ? 0 : v })],
  ['irobs', 'IR obstacle sensor', '#1d4fa8', 'IR', ['VCC', 'GND', 'OUT'], [{ k: 'on', label: 'Obstacle', type: 'toggle' }], 'OUT goes LOW when something is in front.', (c, v) => ({ OUT: c.ctl.on ? 0 : v })],
  ['hall', 'Hall effect (magnet)', '#2b3040', 'HALL', ['VCC', 'GND', 'OUT'], [{ k: 'on', label: 'Magnet near', type: 'toggle' }], 'Feels magnets. OUT goes LOW near a magnet.', (c, v) => ({ OUT: c.ctl.on ? 0 : v })],
  ['rain', 'Rain sensor', '#1565c0', 'RAIN', ['VCC', 'GND', 'DO', 'AO'], [{ k: 'v', label: 'Rain', min: 0, max: 1, step: .01, def: 0 }], 'Water on the pad lowers AO.', (c, v) => ({ AO: v * (1 - c.ctl.v), DO: c.ctl.v > .4 ? 0 : v })],
  ['pulse', 'Heartbeat sensor', '#8b0000', 'PULSE', ['S', 'VCC', 'GND'], [{ k: 'bpm', label: 'Heart rate (BPM)', min: 40, max: 180, step: 1, def: 72 }], 'Outputs a heartbeat wave. Plot it with the Serial Plotter!', (c, v, t) => { const ph = (t * c.ctl.bpm / 60) % 1; return { S: v * (.45 + (ph < .1 ? Math.sin(ph / .1 * Math.PI) * .45 : ph < .2 ? -Math.sin((ph - .1) / .1 * Math.PI) * .12 : 0)) }; }],
  ['force', 'Force sensor', '#2b3040', 'FORCE', ['VCC', 'GND', 'AO'], [{ k: 'v', label: 'Squeeze', min: 0, max: 1, step: .01, def: 0 }], 'Press harder → bigger reading.', (c, v) => ({ AO: v * c.ctl.v })],
  ['slidepot', 'Slide potentiometer', '#2b3040', 'SLIDER', ['VCC', 'GND', 'OUT'], [{ k: 'v', label: 'Slider', min: 0, max: 1, step: .01, def: .5 }], 'Like a knob, but it slides.', (c, v) => ({ OUT: v * c.ctl.v })],
];
for (const [id, name, color, label, pins, control, desc, sensor] of SENS) {
  const w = Math.max(64, pins.length * 12 + 24), h = 66;
  DEF[id] = { name, cat: 'Sensors', w, h, desc, pins: modPins(pins, w, h), control, sensor, art: (c, s) => moduleArt(w, h, color, label, id === 'ultra' ? S.c(18, 22, 13, '#c9ccd3') + S.c(w - 18, 22, 13, '#c9ccd3') + S.c(18, 22, 9, '#333') + S.c(w - 18, 22, 9, '#333') + S.t(w / 2, 12, 9, Math.round(c.ctl.d) + 'cm', '#fff') : id === 'pir' ? `<path d="M${w / 2 - 18} 34 a18 18 0 0 1 36 0 z" fill="#f2f2f2"/>` + (c.ctl.on ? S.t(w / 2, 12, 9, 'motion!', '#ffbf1f') : '') : S.c(w / 2, 24, 9, '#111') + S.t(w / 2, 10, 8, sensorTxt(id, c), '#fff')) };
}
function sensorTxt(id, c) { const k = c.ctl; if (k.v != null) return Math.round(k.v * 100) + '%'; if (k.t != null) return k.t + '°C'; if (k.bpm) return k.bpm + 'bpm'; if (k.on != null) return k.on ? 'ON' : 'off'; return ''; }
const LEDS = Object.keys(LEDC);
function bands(o) { const C = ['#000', '#8b4513', '#e33', '#ff8a1f', '#ffd21f', '#2fae5a', '#2e6fff', '#8b5cf6', '#888', '#fff']; const s = String(Math.round(o)); const d1 = +s[0], d2 = +(s[1] || 0), m = Math.max(0, s.length - 2); return [C[d1], C[d2], C[m] || '#000', '#d4af37']; }
// palette entries (LED colours become separate entries)
const PAL = []; for (const [k, d] of Object.entries(DEF)) { if (k === 'led') LEDS.forEach(col => PAL.push({ type: 'led', name: col[0].toUpperCase() + col.slice(1) + ' LED', cat: 'Basics', props: { color: col } })); else PAL.push({ type: k, name: d.name, cat: d.cat }); }
[100, 220, 330, 1000, 10000].forEach(o => PAL.push({ type: 'resistor', name: `Resistor ${o >= 1000 ? o / 1000 + 'kΩ' : o + 'Ω'}`, cat: 'Basics', props: { ohms: o } }));
['#ff3b30', '#2ea7ff', '#1fc497', '#ffbf1f'].forEach((c, i) => PAL.push({ type: 'button', name: ['Red', 'Blue', 'Green', 'Yellow'][i] + ' button', cat: 'Inputs', props: { color: c } }));
const PAL_SEEN = new Set(); for (let i = PAL.length - 1; i >= 0; i--) { const k = PAL[i].type + JSON.stringify(PAL[i].props || {}); if (PAL_SEEN.has(k)) PAL.splice(i, 1); else PAL_SEEN.add(k); }

// ---------- projects ----------
const U = (x = 60, y = 200) => ({ type: 'uno', x, y });
const PROJECTS = [
  { id: 'blink', name: 'Blink', lvl: 1, desc: 'The "hello world" of electronics: an LED that blinks every second.', comps: [U(), { type: 'resistor', x: 420, y: 120, props: { ohms: 220 } }, { type: 'led', x: 520, y: 70, props: { color: 'red' } }], wires: [[0, 'D13', 1, '1'], [1, '2', 2, 'A'], [2, 'K', 0, 'GND']],
    code: `// Blink: turn the LED on and off\nvoid setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);  // LED on\n  delay(1000);             // wait 1 second\n  digitalWrite(13, LOW);   // LED off\n  delay(1000);\n}`, how: 'Pin 13 sends 5V through the resistor into the LED\'s long leg. The short leg returns to GND. Switching the pin HIGH and LOW blinks it.' },
  { id: 'traffic', name: 'Traffic light', lvl: 1, desc: 'Red, yellow, green — just like the street.', comps: [U(), { type: 'traffic', x: 440, y: 40 }], wires: [[0, 'D10', 1, 'R'], [0, 'D9', 1, 'Y'], [0, 'D8', 1, 'G'], [1, 'GND', 0, 'GND']],
    code: `void setup() {\n  pinMode(10, OUTPUT); pinMode(9, OUTPUT); pinMode(8, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(8, HIGH); delay(3000); digitalWrite(8, LOW);   // green\n  digitalWrite(9, HIGH); delay(1000); digitalWrite(9, LOW);   // yellow\n  digitalWrite(10, HIGH); delay(3000); digitalWrite(10, LOW); // red\n}`, how: 'Each light is its own pin. The loop turns them on one after another with delays.' },
  { id: 'button', name: 'Button lamp', lvl: 1, desc: 'Press a button to light an LED.', comps: [U(), { type: 'button', x: 420, y: 250 }, { type: 'resistor', x: 420, y: 120 }, { type: 'led', x: 520, y: 70, props: { color: 'green' } }], wires: [[0, 'D2', 1, '1'], [1, '2b', 0, 'GND2'], [0, 'D13', 2, '1'], [2, '2', 3, 'A'], [3, 'K', 0, 'GND']],
    code: `void setup() {\n  pinMode(2, INPUT_PULLUP);  // button reads HIGH until pressed\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  if (digitalRead(2) == LOW) {\n    digitalWrite(13, HIGH);\n  } else {\n    digitalWrite(13, LOW);\n  }\n}`, how: 'INPUT_PULLUP keeps pin 2 HIGH. Pressing the button connects it to GND, so it reads LOW. Click and hold the button while running!' },
  { id: 'night', name: 'Night light', lvl: 2, desc: 'An LED that turns on when it gets dark.', comps: [U(), { type: 'ldr', x: 440, y: 300 }, { type: 'resistor', x: 420, y: 120 }, { type: 'led', x: 520, y: 70, props: { color: 'yellow' } }], wires: [[1, 'VCC', 0, '5V'], [1, 'GND', 0, 'GND3'], [1, 'AO', 0, 'A0'], [0, 'D9', 2, '1'], [2, '2', 3, 'A'], [3, 'K', 0, 'GND']],
    code: `void setup() {\n  Serial.begin(9600);\n  pinMode(9, OUTPUT);\n}\nvoid loop() {\n  int light = analogRead(A0);\n  Serial.println(light);\n  if (light < 300) digitalWrite(9, HIGH);\n  else digitalWrite(9, LOW);\n  delay(100);\n}`, how: 'The light sensor gives a bigger number in bright light. Below 300 the LED switches on. Select the sensor and drag its slider to make it dark.' },
  { id: 'parking', name: 'Parking sensor', lvl: 2, desc: 'Beeps faster as an object gets closer.', comps: [U(), { type: 'ultra', x: 440, y: 300 }, { type: 'buzzer', x: 560, y: 120 }, { type: 'led', x: 470, y: 60, props: { color: 'red' } }, { type: 'resistor', x: 380, y: 100 }],
    wires: [[1, 'VCC', 0, '5V'], [1, 'GND', 0, 'GND3'], [1, 'TRIG', 0, 'D9'], [1, 'ECHO', 0, 'D10'], [2, '+', 0, 'D8'], [2, '-', 0, 'GND'], [0, 'D7', 4, '1'], [4, '2', 3, 'A'], [3, 'K', 0, 'GND']],
    code: `const int trig = 9, echo = 10, buzzer = 8, led = 7;\nvoid setup() {\n  pinMode(trig, OUTPUT); pinMode(echo, INPUT);\n  pinMode(buzzer, OUTPUT); pinMode(led, OUTPUT);\n  Serial.begin(9600);\n}\nvoid loop() {\n  digitalWrite(trig, LOW); delayMicroseconds(2);\n  digitalWrite(trig, HIGH); delayMicroseconds(10);\n  digitalWrite(trig, LOW);\n  long cm = pulseIn(echo, HIGH) / 58;\n  Serial.print("Distance: "); Serial.println(cm);\n  if (cm < 100) {\n    tone(buzzer, 1200); digitalWrite(led, HIGH);\n    delay(30 + cm * 4);\n    noTone(buzzer); digitalWrite(led, LOW);\n    delay(30 + cm * 4);\n  } else delay(200);\n}`, how: 'The sensor times an ultrasonic echo. Shorter time = closer object = faster beeps. Slide the distance below 100 cm.' },
  { id: 'sweep', name: 'Servo sweep', lvl: 1, desc: 'A servo arm waves back and forth.', comps: [U(), { type: 'servo', x: 460, y: 60 }], wires: [[1, 'GND', 0, 'GND'], [1, '5V', 0, '5V'], [1, 'SIG', 0, 'D9']],
    code: `#include <Servo.h>\nServo arm;\nvoid setup() {\n  arm.attach(9);\n}\nvoid loop() {\n  for (int a = 0; a <= 180; a += 2) { arm.write(a); delay(15); }\n  for (int a = 180; a >= 0; a -= 2) { arm.write(a); delay(15); }\n}`, how: 'The Servo library sends position pulses on pin 9. write(angle) moves the horn.' },
  { id: 'knob', name: 'Knob-controlled servo', lvl: 2, desc: 'Turn a knob, the servo follows.', comps: [U(), { type: 'pot', x: 440, y: 290 }, { type: 'servo', x: 460, y: 60 }], wires: [[1, '1', 0, 'GND3'], [1, '2', 0, '5V'], [1, 'W', 0, 'A0'], [2, 'GND', 0, 'GND'], [2, '5V', 0, '5V'], [2, 'SIG', 0, 'D9']],
    code: `#include <Servo.h>\nServo s;\nvoid setup() { s.attach(9); }\nvoid loop() {\n  int val = analogRead(A0);          // 0..1023\n  int angle = map(val, 0, 1023, 0, 180);\n  s.write(angle);\n  delay(20);\n}`, how: 'map() converts the knob reading (0–1023) into an angle (0–180).' },
  { id: 'rainbow', name: 'NeoPixel rainbow', lvl: 2, desc: 'A spinning rainbow on a ring of colour LEDs.', comps: [U(), { type: 'ring', x: 460, y: 60 }], wires: [[1, 'DIN', 0, 'D6'], [1, '5V', 0, '5V'], [1, 'GND', 0, 'GND2']],
    code: `#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel ring(12, 6, NEO_GRB + NEO_KHZ800);\nint shift = 0;\nvoid setup() { ring.begin(); }\nvoid loop() {\n  for (int i = 0; i < 12; i++) {\n    ring.setPixelColor(i, ring.ColorHSV((i * 5461 + shift) % 65536));\n  }\n  ring.show();\n  shift += 1200;\n  delay(40);\n}`, how: 'Each pixel gets a hue around the colour wheel; shifting the hue makes it spin.' },
  { id: 'thermo', name: 'LCD thermometer', lvl: 3, desc: 'Read a temperature sensor and show it on a screen.', comps: [U(), { type: 'temp', x: 420, y: 300 }, { type: 'lcd', x: 440, y: 60 }], wires: [[1, '+VS', 0, '5V'], [1, 'GND', 0, 'GND3'], [1, 'VOUT', 0, 'A0'], [2, 'GND', 0, 'GND'], [2, 'VCC', 0, '5V'], [2, 'SDA', 0, 'A4'], [2, 'SCL', 0, 'A5']],
    code: `#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  lcd.init(); lcd.backlight();\n}\nvoid loop() {\n  float c = analogRead(A0) * 500.0 / 1023.0;\n  lcd.setCursor(0, 0); lcd.print("Temp: "); lcd.print(c, 1); lcd.print(" C  ");\n  lcd.setCursor(0, 1);\n  if (c > 30) lcd.print("Phew, hot!      ");\n  else lcd.print("Nice and comfy  ");\n  delay(300);\n}`, how: 'The LM35 outputs 10 mV per degree. analogRead × 500 / 1023 turns it back into °C.' },
  { id: 'alarm', name: 'Motion alarm', lvl: 2, desc: 'A burglar alarm with a PIR sensor, buzzer and flashing light.', comps: [U(), { type: 'pir', x: 440, y: 300 }, { type: 'buzzer', x: 560, y: 120 }, { type: 'led', x: 470, y: 60, props: { color: 'red' } }, { type: 'resistor', x: 380, y: 100 }],
    wires: [[1, 'VCC', 0, '5V'], [1, 'GND', 0, 'GND3'], [1, 'OUT', 0, 'D2'], [2, '+', 0, 'D8'], [2, '-', 0, 'GND'], [0, 'D7', 4, '1'], [4, '2', 3, 'A'], [3, 'K', 0, 'GND']],
    code: `void setup() { pinMode(2, INPUT); pinMode(7, OUTPUT); Serial.begin(9600); }\nvoid loop() {\n  if (digitalRead(2) == HIGH) {\n    Serial.println("Intruder!");\n    for (int i = 0; i < 4; i++) {\n      tone(8, 1800); digitalWrite(7, HIGH); delay(120);\n      tone(8, 900);  digitalWrite(7, LOW);  delay(120);\n    }\n    noTone(8);\n  }\n}`, how: 'The PIR output goes HIGH on motion. Select the sensor and switch Motion on.' },
  { id: 'fade', name: 'Breathing LED', lvl: 1, desc: 'Fade an LED smoothly with PWM.', comps: [U(), { type: 'resistor', x: 420, y: 120 }, { type: 'led', x: 520, y: 70, props: { color: 'blue' } }], wires: [[0, 'D9', 1, '1'], [1, '2', 2, 'A'], [2, 'K', 0, 'GND']],
    code: `void setup() { pinMode(9, OUTPUT); }\nvoid loop() {\n  for (int b = 0; b < 255; b += 5) { analogWrite(9, b); delay(20); }\n  for (int b = 255; b > 0; b -= 5) { analogWrite(9, b); delay(20); }\n}`, how: 'analogWrite (PWM) flicks the pin on and off very fast; the share of "on" time sets brightness.' },
  { id: 'rgbmix', name: 'RGB colour mixer', lvl: 2, desc: 'Cycle an RGB LED through colours.', comps: [U(), { type: 'rgb', x: 500, y: 60 }, { type: 'resistor', x: 380, y: 60 }, { type: 'resistor', x: 380, y: 110 }, { type: 'resistor', x: 380, y: 160 }], wires: [[0, 'D11', 2, '1'], [2, '2', 1, 'R'], [0, 'D10', 3, '1'], [3, '2', 1, 'G'], [0, 'D9', 4, '1'], [4, '2', 1, 'B'], [1, 'GND', 0, 'GND']],
    code: `void setup() { pinMode(11, OUTPUT); pinMode(10, OUTPUT); pinMode(9, OUTPUT); }\nvoid color(int r, int g, int b) { analogWrite(11, r); analogWrite(10, g); analogWrite(9, b); }\nvoid loop() {\n  color(255, 0, 0); delay(600);\n  color(255, 160, 0); delay(600);\n  color(0, 255, 0); delay(600);\n  color(0, 120, 255); delay(600);\n  color(180, 0, 255); delay(600);\n}`, how: 'Mixing red, green and blue light at different strengths makes every colour.' },
];

// ---------- Arduino → JS transpiler ----------
const TYPES = '(?:unsigned\\s+long|unsigned\\s+int|unsigned\\s+char|long\\s+long|int|long|float|double|bool|boolean|byte|char|String|word|short|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t|void)';
const CLASSES = ['Servo', 'LiquidCrystal_I2C', 'LiquidCrystal', 'Adafruit_NeoPixel', 'DHT'];
function transpile(src) {
  let s = src.replace(/^\s*#include.*$/gm, '').replace(/^\s*#define\s+(\w+)\s+(.+)$/gm, 'const $1 = $2;').replace(/\bPROGMEM\b|\bvolatile\b/g, '');
  for (const C of CLASSES) { s = s.replace(new RegExp(`\\b${C}\\s+(\\w+)\\s*=\\s*${C}\\s*\\(`, 'g'), `var $1 = new ${C}(`); s = s.replace(new RegExp(`^(\\s*)${C}\\s+([\\w\\s,]+?)\\s*(\\(([^;]*)\\))?\\s*;`, 'gm'), (m, ind, names, p, args) => ind + names.split(',').map(n => `var ${n.trim()} = new ${C}(${args || ''});`).join(' ')); }
  const fnames = [];
  s = s.replace(new RegExp(`\\b${TYPES}\\s*\\*?\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{`, 'g'), (m, name, params) => { fnames.push(name); const ps = params.trim() === 'void' ? '' : params.split(',').map(p => p.trim().replace(/\[\s*\]/g, '').split(/[\s*&]+/).pop()).filter(Boolean).join(', '); return `async function __DEF_${name}(${ps}) {`; });
  s = s.replace(new RegExp(`^\\s*${TYPES}\\s+\\w+\\s*\\([^)]*\\)\\s*;`, 'gm'), '');
  s = s.replace(/\b(?:const\s+|static\s+)*(?:unsigned\s+)?(?:int|long|short|byte|uint8_t|uint16_t|uint32_t|int16_t|int32_t|word)\s+(\w+)\s*=\s*([^;{]+);/g, (m, n, e) => { let d = 0; for (const ch of e) { if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && !d) return m; } return /^\s*-?\d+\s*$/.test(e) || /["']/.test(e) ? `let ${n} = ${e};` : `let ${n} = Math.trunc(${e});`; });
  s = s.replace(new RegExp(`\\b(?:const\\s+|static\\s+)*${TYPES}\\s*\\*?\\s+(?=[A-Za-z_])`, 'g'), 'let ');
  s = s.replace(/\blet\s+(\w+)\s*((?:\[[^\]]*\])+)\s*(=?)/g, (m, n, dims, eq) => { if (eq) return `let ${n} =`; const d = dims.match(/\[([^\]]*)\]/g).map(x => x.slice(1, -1) || '0'); return d.length > 1 ? `let ${n} = Array.from({length:${d[0]}},()=>new Array(${d[1]}).fill(0))` : `let ${n} = new Array(${d[0]}).fill(0)`; });
  // brace initialisers after "= {" become arrays
  s = s.replace(/=\s*\{/g, '= __ARR{'); let o = '', i = 0; while (i < s.length) { if (s.startsWith('__ARR{', i)) { let d = 0, j = i + 5; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (!d) break; } } o += s.slice(i + 5, j + 1).replace(/\{/g, '[').replace(/\}/g, ']'); i = j + 1; } else o += s[i++]; } s = o;
  s = s.replace(/\(\s*(?:int|long|float|byte|double|unsigned\s+int|unsigned\s+long|char|uint8_t)\s*\)/g, '');
  s = s.replace(/\b(delay|delayMicroseconds)\s*\(/g, 'await $1(');
  for (const f of fnames) s = s.replace(new RegExp(`(?<![\\w.])${f}\\s*\\(`, 'g'), `await ${f}(`);
  s = s.replace(/__DEF_/g, '');
  // loop guards so a forgotten delay can never freeze the page
  let r = '', k = 0; const re = /\b(while|for)\s*\(|\bdo\s*\{/g; let m;
  while ((m = re.exec(s))) { if (m[0].startsWith('do')) { r += s.slice(k, m.index + m[0].length) + ' await __y();'; k = m.index + m[0].length; continue; }
    let d = 1, j = m.index + m[0].length; for (; j < s.length && d; j++) { if (s[j] === '(') d++; else if (s[j] === ')') d--; } let q = j; while (/\s/.test(s[q])) q++;
    if (s[q] === '{') { r += s.slice(k, q + 1) + ' await __y();'; k = q + 1; re.lastIndex = q + 1; } else if (s[q] === ';') { r += s.slice(k, q) + '{ await __y(); }'; k = q + 1; re.lastIndex = q + 1; } else { let e = q, dd = 0; for (; e < s.length; e++) { if ('([{'.includes(s[e])) dd++; else if (')]}'.includes(s[e])) dd--; else if (s[e] === ';' && dd <= 0) break; } r += s.slice(k, q) + '{ await __y(); ' + s.slice(q, e + 1) + ' }'; k = e + 1; re.lastIndex = e + 1; } }
  return r + s.slice(k);
}

// ---------- main editor ----------
export async function init(W) {
  const Z = W.zone('elec'), scene = W.scene, cx = (Z.x0 + Z.x1) / 2, cz = (Z.z0 + Z.z1) / 2;
  // 3D decor: giant board, giant LED, workbenches
  const uno = W.models.buildModel('uno'); uno.scale.setScalar(.045); uno.position.set(cx, .1, cz - 8); scene.add(uno); W.addCollider(cx - 1.6, cz - 9.3, cx + 1.6, cz - 6.7, 'uno');
  const led = W.models.buildModel('led', '#ff3030'); led.scale.setScalar(.25); led.position.set(cx + 6, 4, cz - 8); scene.add(led);
  const servo = W.models.buildModel('servo'); servo.scale.setScalar(.06); servo.position.set(cx - 7, .1, cz - 8); scene.add(servo);
  const ring = W.models.buildModel('ring'); ring.scale.setScalar(.06); ring.position.set(cx - 14, 2.5, cz - 8); ring.rotation.x = Math.PI / 2; scene.add(ring);
  W.updaters.push((dt, t) => { const on = Math.floor(t) % 2; led.userData.glow.emissiveIntensity = on ? 2.5 : .15; servo.userData.horn.rotation.y = Math.sin(t) * 1.4; ring.userData.leds.forEach((m, i) => m.emissive.setHSL((i / 12 + t * .2) % 1, 1, .5)); ring.rotation.z = t * .3; });
  for (let i = 0; i < 4; i++) { const bx = Z.x0 + 10 + i * 13, bz = Z.z1 - 7; const top = new THREE.Mesh(new THREE.BoxGeometry(8, .2, 3), new THREE.MeshStandardMaterial({ map: patTex('wood', '#c98a4b') })); top.position.set(bx, 1, bz); const leg = new THREE.Mesh(new THREE.BoxGeometry(7.6, .9, 2.6), mat('#2b3040')); leg.position.set(bx, .45, bz); top.castShadow = true; scene.add(top, leg); W.addCollider(bx - 4, bz - 1.5, bx + 4, bz + 1.5, 'bench');
    const part = W.models.buildModel(['breadboard', 'esp32', 'ultrasonic', 'lcd'][i]); part.scale.setScalar(.03); part.position.set(bx, 1.1, bz); scene.add(part); }
  W.addStation({ x: cx - 5, z: cz + 2, name: 'Circuit Workbench', color: '#2ea7ff', action: () => openEditor() });
  W.addStation({ x: cx + 5, z: cz + 2, name: '3D Parts Studio', color: '#1fc497', action: async () => (await import('./parts3d.js')).open(W, getCircuit) });
  W.addStation({ x: cx, z: cz + 9, name: 'Starter projects', color: '#ffbf1f', action: () => { openEditor(); setTimeout(openProjects, 50); } });
  W.addStation({ x: Z.x1 - 4, z: -56, name: 'Circuit Workbench', color: '#2ea7ff', action: () => openEditor() });

  let st = load('elec:circuit', null) || { comps: [], wires: [], code: PROJECTS[0].code, blocks: null, mode: 'text', next: 1 };
  if (!st.comps.length) applyProject(PROJECTS[0], st);
  function getCircuit() { return st; }
  function applyProject(p, target = st) { target.comps = p.comps.map((c, i) => ({ id: 'c' + (i + 1), type: c.type, x: c.x, y: c.y, props: { ...(DEF[c.type].props || {}), ...(c.props || {}) }, ctl: defCtl(DEF[c.type]) })); target.wires = p.wires.map(([a, pa, b, pb], i) => ({ id: 'w' + i, a: 'c' + (a + 1) + ':' + pa, b: 'c' + (b + 1) + ':' + pb, color: wireColor(pa, pb, i) })); target.code = p.code; target.mode = 'text'; target.next = p.comps.length + 1; target.project = p.id; }
  function wireColor(a, b, i) { if (/GND|^-$|^K$/.test(a) || /GND|^-$|^K$/.test(b)) return '#2b2b2b'; if (/5V|VCC|\+|3V3|VIN/.test(a + b)) return '#e8352a'; return ['#2ea7ff', '#ffbf1f', '#1fc497', '#ff8a1f', '#8b5cf6', '#ff4fa3'][i % 6]; }

  css('elec', `.ce{display:grid;grid-template-columns:220px minmax(0,1fr) minmax(300px,400px);width:100%;min-height:0}
  .ce-pal{border-right:2px solid var(--line);display:flex;flex-direction:column;min-height:0}.ce-pal .scrolly{flex:1;padding:6px 8px 20px}
  .ce-pi{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;padding:5px 6px;border-radius:10px;cursor:pointer;text-align:left;font-weight:700;font-size:13px}
  .ce-pi:hover{background:var(--panel2)}.ce-pi svg{flex:none;width:40px;height:32px}
  .ce-cat{font:600 12px Fredoka;letter-spacing:.3px;color:var(--mute);margin:10px 6px 2px}
  .ce-cv{position:relative;background:#2f7d5b;background-image:linear-gradient(rgba(255,255,255,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.09) 1px,transparent 1px);background-size:24px 24px;overflow:hidden;touch-action:none}
  .ce-cv svg.main{width:100%;height:100%;display:block;cursor:grab}
  .ce-side{border-left:2px solid var(--line);display:flex;flex-direction:column;min-height:0}
  .ce-tabs{display:flex;gap:4px;padding:8px;border-bottom:2px solid var(--line)}
  .ce-tab{flex:1}
  .ce-pane{flex:1;min-height:0;display:flex;flex-direction:column;overflow:auto}
  .ce-code{position:relative;flex:1;min-height:200px;font:13px/1.55 'JetBrains Mono',monospace}
  .ce-code textarea,.ce-code pre{position:absolute;inset:0;margin:0;padding:12px 12px 12px 46px;font:inherit;white-space:pre;overflow:auto;border:0;tab-size:2}
  .ce-code textarea{background:transparent;color:transparent;caret-color:var(--ink);resize:none;outline:none;z-index:2}
  .ce-code pre{color:var(--ink);background:var(--panel);z-index:1;pointer-events:none}
  .ce-code .ln{position:absolute;left:0;top:0;width:38px;padding:12px 4px;text-align:right;color:var(--mute);z-index:3;pointer-events:none;font:inherit;white-space:pre}
  .k{color:#d6336c;font-weight:600}.f{color:#1c7ed6}.n{color:#e67700}.s{color:#2b8a3e}.cm{color:#868e96;font-style:italic}
  .ce-ser{border-top:2px solid var(--line);display:flex;flex-direction:column;height:200px;flex:none}
  .ce-ser pre{flex:1;margin:0;padding:8px 10px;overflow:auto;font:12px/1.4 'JetBrains Mono';background:#11151c;color:#b6f5c8}
  .ce-ser canvas{flex:1;background:#11151c;width:100%;min-height:0}
  .ce-insp{padding:14px;display:grid;gap:10px;align-content:start}
  .ce-insp h3{font-size:20px}.pinl{display:flex;flex-wrap:wrap;gap:4px}.pinl span{background:var(--panel2);border-radius:6px;padding:2px 6px;font:600 11px 'JetBrains Mono'}
  .blk{border-radius:12px;padding:8px 10px;color:#fff;font-weight:800;font-size:13px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0;box-shadow:0 3px 0 rgba(0,0,0,.18)}
  .blk input,.blk select{font:700 13px Nunito;padding:2px 6px;border-radius:7px;border:0;width:auto;max-width:90px;color:#222;background:#fff}
  .blk .x{margin-left:auto;border:0;background:rgba(0,0,0,.2);color:#fff;border-radius:7px;cursor:pointer;width:24px;height:24px}
  .bsec{border:2px dashed var(--line);border-radius:14px;padding:8px;margin:8px;min-height:60px}.bsec.on{border-color:var(--sky)}
  .bsec h4{margin:0 0 4px;font:600 14px Fredoka}
  .bpal{display:flex;flex-wrap:wrap;gap:6px;padding:8px}.bpal button{border:0;border-radius:10px;padding:6px 10px;color:#fff;font-weight:800;font-size:12px;cursor:pointer}
  .ce-run{background:#1fc497!important;color:#fff!important;font-size:16px!important;padding:8px 20px!important}.ce-run.on{background:#ff5a3c!important}
  .prj{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;padding:16px;overflow:auto;width:100%;align-content:start}
  .prj button{border:0;text-align:left;border-radius:18px;padding:16px;background:var(--panel2);cursor:pointer;transition:transform .15s}
  .prj button:hover{transform:translateY(-3px)}.prj b{font:600 19px Fredoka;display:block;margin:6px 0 4px}
  @media(max-width:900px){.ce{grid-template-columns:minmax(0,1fr);grid-template-rows:150px minmax(260px,1fr) minmax(300px,45%)}.ce-pal{border:0;border-bottom:2px solid var(--line)}.ce-pal .scrolly{display:flex;flex-wrap:wrap;align-content:start}.ce-pi{width:auto}.ce-cat{width:100%}}`);

  // ---------- runtime state ----------
  const RT = { gen: 0, running: false, mode: {}, out: {}, pwm: {}, tone: {}, servo: {}, neo: {}, lcd: null, t0: 0, serialIn: '', tx: 0, warned: {} };
  let ui = null; // set while the editor is open

  function pinNum(name) { if (/^D\d+$/.test(name)) return +name.slice(1); if (/^A\d$/.test(name)) return 14 + +name[1]; return null; }
  function solve(t) {
    // build union-find of pins
    const idx = new Map(), keys = []; const K = (id, p) => { const k = id + ':' + p; if (!idx.has(k)) { idx.set(k, keys.length); keys.push(k); } return idx.get(k); };
    for (const c of st.comps) for (const p of DEF[c.type].pins) K(c.id, p.n);
    const n = keys.length; const par = new Int32Array(n).map((_, i) => i); const f = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }; const u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
    for (const w of st.wires) if (idx.has(w.a) && idx.has(w.b)) u(idx.get(w.a), idx.get(w.b));
    const vis = {}; for (const c of st.comps) vis[c.id] = {};
    const uno = st.comps.find(c => c.type === 'uno');
    if (uno) { for (const g of ['GND2', 'GND3']) u(K(uno.id, 'GND'), K(uno.id, g)); }
    const dynUnions = (vv) => { for (const c of st.comps) { const d = DEF[c.type]; for (const [a, b] of d.always || []) u(K(c.id, a), K(c.id, b)); if (c.type === 'button' && c.pressed) u(K(c.id, '1'), K(c.id, '2')); if (c.type === 'switch') u(K(c.id, 'C'), K(c.id, c.ctl.on ? 'R' : 'L')); if (d.dyn) for (const [a, b] of d.dyn(c, vis[c.id])) u(K(c.id, a), K(c.id, b)); } };
    dynUnions();
    const weakPar = () => { const wp = Int32Array.from(par); const wf = x => { while (wp[x] !== x) { wp[x] = wp[wp[x]]; x = wp[x]; } return x; }; for (const c of st.comps) for (const [a, b] of DEF[c.type].weak || []) { const ra = wf(K(c.id, a)), rb = wf(K(c.id, b)); if (ra !== rb) wp[ra] = rb; } return wf; };
    let drivers = [];
    const pushD = (id, p, v) => { if (v != null && idx.has(id + ':' + p)) drivers.push([idx.get(id + ':' + p), v]); };
    if (uno && RT.running) { pushD(uno.id, '5V', 5); pushD(uno.id, '3V3', 3.3); pushD(uno.id, 'GND', 0); for (const p of DEF.uno.pins) { const num = pinNum(p.n); if (num == null) continue; if (RT.pwm[num] != null) pushD(uno.id, p.n, RT.pwm[num] / 255 * 5); else if (RT.out[num] != null && RT.mode[num] !== 'INPUT' && RT.mode[num] !== 'INPUT_PULLUP') pushD(uno.id, p.n, RT.out[num] ? 5 : 0); } }
    else if (uno) pushD(uno.id, 'GND', 0);
    for (const c of st.comps) { const d = DEF[c.type]; if (d.drive) for (const [p, v] of Object.entries(d.drive)) pushD(c.id, p, v); }
    let wf = weakPar(), V;
    const resolve = () => { const sum = {}, cnt = {}, mn = {}, mx = {}; for (const [i, v] of drivers) { const r = f(i); sum[r] = (sum[r] || 0) + v; cnt[r] = (cnt[r] || 0) + 1; mn[r] = Math.min(mn[r] ?? 99, v); mx[r] = Math.max(mx[r] ?? -99, v); }
      const sv = {}; let short = false; for (const r in sum) { sv[r] = sum[r] / cnt[r]; if (mx[r] - mn[r] > 1) short = true; }
      const wsum = {}, wcnt = {}; for (const r in sv) { const w = wf(+r); wsum[w] = (wsum[w] || 0) + sv[r]; wcnt[w] = (wcnt[w] || 0) + 1; }
      V = (id, p) => { const k = idx.get(id + ':' + p); if (k == null) return null; const r = f(k); if (sv[r] != null) return sv[r]; const w = wf(k); return wsum[w] != null ? wsum[w] / wcnt[w] : null; }; return short; };
    resolve();
    // derived drivers: sensors, pots
    for (const c of st.comps) { const d = DEF[c.type];
      if (d.sensor || d.control && c.type !== 'pot') { const vcc = V(c.id, d.pins.find(p => /VCC|5V|\+VS|^\+$/.test(p.n))?.n), gnd = V(c.id, d.pins.find(p => /GND/.test(p.n))?.n); const powered = vcc != null && vcc > 2.5 && gnd != null && gnd < .5; vis[c.id].powered = powered; if (powered && d.sensor) { const o = d.sensor(c, vcc, t); for (const [p, v] of Object.entries(o)) pushD(c.id, p, v); } }
      if (c.type === 'pot') { const a = V(c.id, '1'), b = V(c.id, '2'); if (a != null && b != null) pushD(c.id, 'W', a + (b - a) * (c.ctl.v ?? .5)); }
      if (c.type === 'relay') { const vin = V(c.id, 'IN'), vcc = V(c.id, 'VCC'); vis[c.id].on = vcc > 2.5 && vin > 2.5; } }
    // second pass with relays switched
    par.forEach((_, i) => par[i] = i); for (const w of st.wires) if (idx.has(w.a) && idx.has(w.b)) u(idx.get(w.a), idx.get(w.b)); if (uno) for (const g of ['GND2', 'GND3']) u(K(uno.id, 'GND'), K(uno.id, g)); dynUnions(); wf = weakPar();
    const short = resolve();
    return { V, vis, short, idx, f, uno };
  }
  // ---------- library objects for the runtime ----------
  function neoFor(pin) { const n = []; if (!ui) return n; for (const c of st.comps) if (DEF[c.type].n && ui.net && ui.net.f(ui.net.idx.get(c.id + ':DIN')) === ui.net.f(ui.net.idx.get(ui.net.uno?.id + ':' + pinName(pin)))) n.push(c); return n; }
  function pinName(num) { return num >= 14 ? 'A' + (num - 14) : 'D' + num; }
  class Servo { constructor() { this.p = null; this.a = 90; } attach(p) { this.p = p; RT.servo[p] = this.a; } write(a) { this.a = clamp(a, 0, 180); if (this.p != null) RT.servo[this.p] = this.a; } read() { return this.a; } writeMicroseconds(us) { this.write((us - 544) / (2400 - 544) * 180); } detach() { delete RT.servo[this.p]; } }
  class LiquidCrystal_I2C { constructor() { RT.lcd = { lines: [' '.repeat(16), ' '.repeat(16)], c: 0, r: 0, bl: true }; this.d = RT.lcd; } init() { } begin() { } backlight() { this.d.bl = true; } noBacklight() { this.d.bl = false; } clear() { this.d.lines = [' '.repeat(16), ' '.repeat(16)]; this.d.c = this.d.r = 0; } home() { this.d.c = this.d.r = 0; } setCursor(c, r) { this.d.c = c; this.d.r = clamp(r, 0, 1); }
    print(v, dec) { let s = fmt(v, dec); const L = this.d.lines; for (const ch of s) { if (this.d.c < 16) { L[this.d.r] = L[this.d.r].slice(0, this.d.c) + ch + L[this.d.r].slice(this.d.c + 1); } this.d.c++; } } println(v) { this.print(v); } write(v) { this.print(String.fromCharCode(v)); } }
  class Adafruit_NeoPixel { constructor(n = 12, pin = 6) { this.n = n; this.pin = pin; this.px = new Array(n).fill(0); this.br = 255; } begin() { } show() { RT.neo[this.pin] = this.px.map(c => c ? `rgb(${(c >> 16 & 255) * this.br / 255 | 0},${(c >> 8 & 255) * this.br / 255 | 0},${(c & 255) * this.br / 255 | 0})` : null); } setPixelColor(i, r, g, b) { if (i < 0 || i >= this.n) return; this.px[i] = g == null ? r : this.Color(r, g, b); } clear() { this.px.fill(0); } fill(c) { this.px.fill(c); } setBrightness(b) { this.br = b; } numPixels() { return this.n; } Color(r, g, b) { return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255); }
    ColorHSV(h, s = 255, v = 255) { const c = new THREE.Color().setHSL(((h % 65536) + 65536) % 65536 / 65536, s / 255, v / 510); return this.Color(c.r * 255, c.g * 255, c.b * 255); } gamma32(c) { return c; } }
  class DHT { constructor(pin) { this.pin = pin; } begin() { } _c() { return st.comps.find(c => c.type === 'dht'); } readTemperature() { const c = this._c(); return c ? c.ctl.t : NaN; } readHumidity() { const c = this._c(); return c ? c.ctl.h : NaN; } }
  const LiquidCrystal = LiquidCrystal_I2C;
  function fmt(v, d) { if (typeof v === 'number') { if (d === 16) return Math.trunc(v).toString(16).toUpperCase(); if (d === 2) return Math.trunc(v).toString(2); if (d === 10 || d === 8) return Math.trunc(v).toString(d); if (typeof d === 'number') return v.toFixed(d); return Number.isInteger(v) ? String(v) : v.toFixed(2); } if (typeof v === 'boolean') return v ? '1' : '0'; return String(v); }
  const STOP = { stop: true }; let lastY = 0;
  const ser = txt => { if (!ui) return; ui.serialBuf += txt; RT.tx = performance.now(); };
  function api(gen = RT.gen) {
    const live = () => RT.running && RT.gen === gen;
    const a = Object.create(null);
    Object.assign(a, { HIGH: 1, LOW: 0, INPUT: 'INPUT', OUTPUT: 'OUTPUT', INPUT_PULLUP: 'INPUT_PULLUP', LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, HEX: 16, BIN: 2, DEC: 10, OCT: 8, PI: Math.PI, NEO_GRB: 0, NEO_KHZ800: 0, NEO_RGB: 0, DHT22: 22, DHT11: 11, true: true, false: false,
      Servo, LiquidCrystal_I2C, LiquidCrystal, Adafruit_NeoPixel, DHT, F: s => s, String, int: x => Math.trunc(x), float: x => +x,
      pinMode: (p, m) => { RT.mode[p] = m; }, digitalWrite: (p, v) => { if (!RT.mode[p] && !RT.warned[p]) { RT.warned[p] = 1; ser(`⚠ Tip: add pinMode(${p}, OUTPUT); in setup()\n`); } RT.out[p] = v ? 1 : 0; delete RT.pwm[p]; },
      digitalRead: p => { const net = ui && ui.net; if (!net || !net.uno) return 0; const v = net.V(net.uno.id, pinName(p)); if (v == null) return RT.mode[p] === 'INPUT_PULLUP' ? 1 : 0; return v > 2.5 ? 1 : 0; },
      analogWrite: (p, v) => { RT.pwm[p] = clamp(Math.round(v), 0, 255); RT.out[p] = v > 127 ? 1 : 0; },
      analogRead: p => { if (p < 14) p += 14; const net = ui && ui.net; if (!net || !net.uno) return 0; const v = net.V(net.uno.id, pinName(p)); return v == null ? Math.floor(Math.random() * 40) : clamp(Math.round(v / 5 * 1023), 0, 1023); },
      delay: ms => new Promise((res, rej) => setTimeout(() => live() ? res() : rej(STOP), Math.max(0, ms))), delayMicroseconds: us => new Promise((res, rej) => setTimeout(() => live() ? res() : rej(STOP), us > 3000 ? us / 1000 : 0)),
      millis: () => Math.floor(performance.now() - RT.t0), micros: () => Math.floor((performance.now() - RT.t0) * 1000),
      map: (x, a, b, c, d) => Math.trunc((x - a) * (d - c) / (b - a) + c), constrain: clamp, abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow, sqrt: Math.sqrt, sq: x => x * x, sin: Math.sin, cos: Math.cos, tan: Math.tan, floor: Math.floor, ceil: Math.ceil, round: Math.round,
      random: (a, b) => b == null ? Math.floor(Math.random() * a) : Math.floor(a + Math.random() * (b - a)), randomSeed: () => { }, bitRead: (x, n) => (x >> n) & 1, sizeof: x => Array.isArray(x) ? x.length : (typeof x === 'string' ? x.length + 1 : 1), isnan: isNaN,
      tone: (p, f, d) => { RT.tone[p] = f; if (d) setTimeout(() => { if (RT.tone[p] === f) delete RT.tone[p]; }, d); }, noTone: p => { delete RT.tone[p]; },
      pulseIn: (p) => { const net = ui && ui.net; if (!net || !net.uno) return 0; for (const c of st.comps) if (c.type === 'ultra' && net.vis[c.id].powered && net.f(net.idx.get(c.id + ':ECHO')) === net.f(net.idx.get(net.uno.id + ':' + pinName(p)))) { ui.wave = performance.now(); return Math.round(c.ctl.d * 58.3); } return 0; },
      Serial: { begin() { }, print: (v, d) => ser(fmt(v, d)), println: (v = '', d) => ser(fmt(v, d) + '\n'), write: v => ser(typeof v === 'number' ? String.fromCharCode(v) : String(v)), available: () => RT.serialIn.length, read: () => { if (!RT.serialIn) return -1; const c = RT.serialIn.charCodeAt(0); RT.serialIn = RT.serialIn.slice(1); return c; }, readString: () => { const s = RT.serialIn; RT.serialIn = ''; return s; }, readStringUntil: ch => { const i = RT.serialIn.indexOf(ch); const s = i < 0 ? RT.serialIn : RT.serialIn.slice(0, i); RT.serialIn = i < 0 ? '' : RT.serialIn.slice(i + 1); return s; }, parseInt: () => { const m = RT.serialIn.match(/-?\d+/); RT.serialIn = ''; return m ? +m[0] : 0; }, parseFloat: () => { const m = RT.serialIn.match(/-?\d+(\.\d+)?/); RT.serialIn = ''; return m ? +m[0] : 0; }, flush() { } },
      __y: () => { if (!live()) throw STOP; const n = performance.now(); if (n - lastY > 12) { lastY = n; return new Promise((res, rej) => setTimeout(() => live() ? res() : rej(STOP), 0)); } } });
    return a;
  }
  String.prototype.toInt = String.prototype.toInt || function () { return parseInt(this) || 0; };
  String.prototype.toFloat = String.prototype.toFloat || function () { return parseFloat(this) || 0; };
  async function run() {
    if (RT.running) { stop(); return; }
    const src = st.mode === 'blocks' ? blocksToCode() : st.code; let prog;
    const gen = ++RT.gen; Object.assign(RT, { running: false, mode: {}, out: {}, pwm: {}, tone: {}, servo: {}, neo: {}, lcd: null, t0: performance.now(), warned: {} }); const A = api(gen);
    try { const js = transpile(src); prog = new Function('__api', `with(__api){\n${js}\n;return {setup: typeof setup==='function'?setup:null, loop: typeof loop==='function'?loop:null};}`)(A); }
    catch (e) { ui && (ui.serialBuf += '❌ Code problem: ' + e.message + '\n'); sfx.bad(); toast('Your code has a problem: ' + e.message, 'var(--coral)', 5000); return; }
    RT.running = true; ac(); updRun(); sfx.ok();
    if (!load('elec:ran', false)) { save('elec:ran', true); confetti(80); toast('Your first simulation! You are an engineer now.', '#1fc497'); }
    try { if (prog.setup) await prog.setup(); while (RT.running && RT.gen === gen) { if (prog.loop) await prog.loop(); else await A.delay(50); await new Promise(r => setTimeout(r, 0)); } }
    catch (e) { if (e !== STOP && RT.gen === gen) { ui && (ui.serialBuf += '❌ ' + e.message + '\n'); toast('Runtime error: ' + e.message, 'var(--coral)', 5000); RT.running = false; updRun(); } }
  }
  function stop() { RT.running = false; RT.gen++; RT.tone = {}; updRun(); stopSounds(); }
  const oscs = {}; function stopSounds() { for (const k in oscs) { try { oscs[k].o.stop(); } catch { } delete oscs[k]; } }
  function setSound(id, f) { if (!f) { if (oscs[id]) { try { oscs[id].o.stop(); } catch { } delete oscs[id]; } return; } const a = ac(); if (!a) return; if (!oscs[id]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'square'; g.gain.value = .06; o.connect(g); g.connect(out()); o.start(); oscs[id] = { o, g }; } oscs[id].o.frequency.setTargetAtTime(f, a.currentTime, .01); }
  function updRun() { if (!ui) return; const b = ui.runBtn; b.classList.toggle('on', RT.running); b.textContent = RT.running ? '■ Stop' : '▶ Run'; }

  // ---------- editor UI ----------
  function openEditor() {
    const o = openOverlay({ title: 'Circuit Workbench', color: 'var(--sky)', onClose: () => { stop(); persist(); ui = null; } });
    o.tools.innerHTML = `<button class="btn ce-run">▶ Run</button><button class="btn" data-a="prj">Projects</button><button class="btn" data-a="undo">Undo</button><button class="btn" data-a="clear">Clear</button><button class="btn" data-a="exp">Export</button>`;
    const root = el('div', 'ce'); o.body.appendChild(root);
    root.innerHTML = `<div class="ce-pal"><input type="text" placeholder="Search ${PAL.length} parts…" style="margin:8px;width:auto" id="ceq"><div class="scrolly" id="cepl"></div></div>
     <div class="ce-cv" id="cecv"><svg class="main" id="cesvg"><defs><filter id="blur" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4"/></filter></defs><g id="cew"><g id="cewires"></g><g id="cecomps"></g><path id="cetmp" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/></g></svg>
      <div style="position:absolute;left:10px;bottom:10px;display:flex;gap:6px"><button class="btn" id="zin">+</button><button class="btn" id="zout">−</button><button class="btn" id="zfit">Fit</button></div>
      <div id="cehint" style="position:absolute;left:10px;top:10px;background:rgba(0,0,0,.45);color:#fff;padding:6px 12px;border-radius:10px;font-size:13px;font-weight:700;max-width:70%">Click a part to add it · click a pin, then another pin, to wire · Delete removes</div></div>
     <div class="ce-side"><div class="ce-tabs"><button class="chip ce-tab" data-t="code">Code</button><button class="chip ce-tab" data-t="blocks">Blocks</button><button class="chip ce-tab" data-t="insp">Part</button></div><div class="ce-pane" id="cepane"></div>
      <div class="ce-ser"><div class="row" style="padding:4px 8px;gap:6px"><button class="chip on" data-s="mon">Serial monitor</button><button class="chip" data-s="plot">Plotter</button><input type="text" id="serin" placeholder="Send…" style="flex:1;padding:4px 8px;font-size:13px"><button class="chip" id="serclr">Clear</button></div><pre id="serout"></pre><canvas id="serplot" style="display:none"></canvas></div></div>`;
    ui = { o, root, svg: root.querySelector('#cesvg'), wg: root.querySelector('#cew'), view: { x: 20, y: 20, z: 1 }, sel: null, pend: null, serialBuf: '', serialShown: '', tab: st.mode === 'blocks' ? 'blocks' : 'code', runBtn: o.tools.querySelector('.ce-run'), hist: [], plot: [], net: null, cache: {} };
    o.tools.querySelector('.ce-run').onclick = run;
    o.tools.addEventListener('click', e => { const a = e.target.dataset.a; if (a === 'prj') openProjects(); if (a === 'undo') undo(); if (a === 'clear') { snap(); st.comps = []; st.wires = []; draw(); } if (a === 'exp') saveFile('circuit.json', JSON.stringify(st, null, 2)); });
    drawPalette(); draw(); fit(); setTab(ui.tab); bindCanvas(); bindSerial(); loop();
  }
  function persist() { save('elec:circuit', { ...st, comps: st.comps.map(c => ({ ...c, pressed: false })) }); }
  function snap() { if (!ui) return; ui.hist.push(JSON.stringify({ comps: st.comps, wires: st.wires })); if (ui.hist.length > 60) ui.hist.shift(); persist(); }
  function undo() { if (!ui || !ui.hist.length) return; const h = JSON.parse(ui.hist.pop()); st.comps = h.comps; st.wires = h.wires; ui.sel = null; draw(); sfx.click(); }
  function drawPalette() {
    const pl = ui.root.querySelector('#cepl'), q = ui.root.querySelector('#ceq');
    const render = () => { const s = q.value.toLowerCase(); let h = '', last = ''; PAL.forEach((p, i) => { if (s && !p.name.toLowerCase().includes(s) && !p.cat.toLowerCase().includes(s)) return; if (p.cat !== last) { last = p.cat; h += `<div class="ce-cat">${p.cat}</div>`; } const d = DEF[p.type]; const fake = { props: { ...(d.props || {}), ...(p.props || {}) }, ctl: defCtl(d) }; h += `<button class="ce-pi" data-i="${i}"><svg viewBox="-6 -6 ${d.w + 12} ${d.h + 12}">${d.art(fake, {})}</svg>${esc(p.name)}</button>`; }); pl.innerHTML = h; };
    q.oninput = render; render();
    pl.addEventListener('click', e => { const b = e.target.closest('.ce-pi'); if (!b) return; const p = PAL[+b.dataset.i], d = DEF[p.type]; snap(); const r = ui.svg.getBoundingClientRect(); const x = Math.round(((r.width / 2) - ui.view.x) / ui.view.z / 6) * 6 - d.w / 2 + (Math.random() * 60 - 30 | 0), y = Math.round(((r.height / 2) - ui.view.y) / ui.view.z / 6) * 6 - d.h / 2 + (Math.random() * 60 - 30 | 0);
      const c = { id: 'c' + (st.next++), type: p.type, x, y, props: { ...(d.props || {}), ...(p.props || {}) }, ctl: defCtl(d) }; st.comps.push(c); ui.sel = { c: c.id }; draw(true, c.id); setTab('insp'); sfx.pop(); });
  }
  function defCtl(d) { const o = {}; for (const k of d.control || []) o[k.k] = k.type === 'toggle' ? false : k.def; return o; }
  const pinPos = (c, n) => { const p = DEF[c.type].pins.find(q => q.n === n); return p ? [c.x + p.x, c.y + p.y] : [c.x, c.y]; };
  const compById = id => st.comps.find(c => c.id === id);
  function wirePath(a, b) { const [x1, y1] = a, [x2, y2] = b; const dy = Math.max(30, Math.abs(x2 - x1) * .25); return `M${x1} ${y1} C${x1} ${y1 + (y1 < y2 ? dy : -dy) * .3 + 20},${x2} ${y2 + 20 + (y2 < y1 ? dy : -dy) * .1},${x2} ${y2}`; }
  function draw(all = true, popId) {
    if (!ui) return; for (const c of st.comps) c.ctl = { ...defCtl(DEF[c.type]), ...(c.ctl || {}) };
    const cg = ui.root.querySelector('#cecomps'); ui.cache = {};
    cg.innerHTML = st.comps.map(c => { const d = DEF[c.type]; const sel = ui.sel && ui.sel.c === c.id; return `<g class="cmp" data-id="${c.id}" transform="translate(${c.x},${c.y})"><g class="${popId === c.id ? 'popin' : ''}" style="transform-box:fill-box;transform-origin:center">${sel ? `<rect x="-8" y="-8" width="${d.w + 16}" height="${d.h + 16}" rx="10" fill="none" stroke="#ffd21f" stroke-width="3" stroke-dasharray="7 5"/>` : ''}<g class="art">${d.art(c, {})}</g>${d.pins.map(p => `<circle class="pin" data-p="${esc(p.n)}" cx="${p.x}" cy="${p.y}" r="5" fill="${/GND|^-$|^K$/.test(p.n) ? '#222' : /5V|VCC|\+|3V3|VIN/.test(p.n) ? '#e8352a' : '#ffd21f'}" stroke="#fff" stroke-width="1.5" style="cursor:crosshair"><title>${esc(d.name + ' · ' + p.n)}</title></circle>`).join('')}</g></g>`; }).join('');
    if (popId) { const g = cg.querySelector(`[data-id="${popId}"] .popin`); g && g.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }); }
    drawWires(); applyView();
  }
  function drawWires() { const wg = ui.root.querySelector('#cewires'); wg.innerHTML = st.wires.map(w => { const [ca, pa] = w.a.split(':'), [cb, pb] = w.b.split(':'); const A = compById(ca), Bc = compById(cb); if (!A || !Bc) return ''; const d = wirePath(pinPos(A, pa), pinPos(Bc, pb)); const sel = ui.sel && ui.sel.w === w.id; return `<path d="${d}" stroke="rgba(0,0,0,.25)" stroke-width="7" fill="none" transform="translate(1.5,2)"/><path class="wire" data-w="${w.id}" d="${d}" stroke="${sel ? '#fff' : w.color}" stroke-width="${sel ? 6 : 4.5}" fill="none" stroke-linecap="round" style="cursor:pointer"/><path class="flow" data-wf="${w.id}" d="${d}" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="2 14" opacity="0" style="pointer-events:none"/>`; }).join(''); }
  function applyView() { ui.wg.setAttribute('transform', `translate(${ui.view.x},${ui.view.y}) scale(${ui.view.z})`); }
  function fit() { if (!st.comps.length) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const c of st.comps) { const d = DEF[c.type]; x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x + d.w + 100); y1 = Math.max(y1, c.y + d.h); } const r = ui.svg.getBoundingClientRect(); const z = clamp(Math.min(r.width / (x1 - x0 + 80), r.height / (y1 - y0 + 80)), .3, 1.6); ui.view = { z, x: (r.width - (x1 - x0) * z) / 2 - x0 * z, y: (r.height - (y1 - y0) * z) / 2 - y0 * z }; applyView(); }
  function bindCanvas() {
    const svg = ui.svg; let drag = null;
    const toW = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - ui.view.x) / ui.view.z, (e.clientY - r.top - ui.view.y) / ui.view.z]; };
    svg.addEventListener('pointerdown', e => {
      const pin = e.target.closest('.pin'), cmp = e.target.closest('.cmp'), wire = e.target.closest('.wire');
      if (pin) { const id = cmp.dataset.id, p = pin.dataset.p; if (!ui.pend) { ui.pend = { a: id + ':' + p }; sfx.click(); } else { const a = ui.pend.a, b = id + ':' + p; ui.pend = null; ui.root.querySelector('#cetmp').setAttribute('d', ''); if (a !== b && !st.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { snap(); st.wires.push({ id: 'w' + Date.now(), a, b, color: wireColor(a.split(':')[1], p, st.wires.length) }); drawWires(); sfx.pop(); } } return; }
      if (ui.pend) { ui.pend = null; ui.root.querySelector('#cetmp').setAttribute('d', ''); }
      if (wire) { ui.sel = { w: wire.dataset.w }; drawWires(); setTab('insp'); return; }
      if (cmp) { const c = compById(cmp.dataset.id); if (RT.running && c.type === 'button') { c.pressed = true; svg.setPointerCapture(e.pointerId); drag = { press: c }; sfx.click(); return; } if (RT.running && c.type === 'switch') { c.ctl.on = !c.ctl.on; sfx.click(); return; }
        const [wx, wy] = toW(e); const was = ui.sel && ui.sel.c === c.id; ui.sel = { c: c.id }; if (!was) { draw(); setTab('insp'); } drag = { c, dx: wx - c.x, dy: wy - c.y, moved: false }; svg.setPointerCapture(e.pointerId); return; }
      ui.sel = null; draw(); drag = { pan: true, x: e.clientX, y: e.clientY }; svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', e => { if (ui.pend) { const a = ui.pend.a.split(':'); const c = compById(a[0]); ui.root.querySelector('#cetmp').setAttribute('d', wirePath(pinPos(c, a[1]), toW(e))); }
      if (!drag) return; if (drag.pan) { ui.view.x += e.clientX - drag.x; ui.view.y += e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; applyView(); }
      else if (drag.c) { if (!drag.moved) { snap(); drag.moved = true; } const [wx, wy] = toW(e); drag.c.x = Math.round((wx - drag.dx) / 6) * 6; drag.c.y = Math.round((wy - drag.dy) / 6) * 6; const g = ui.root.querySelector(`.cmp[data-id="${drag.c.id}"]`); g.setAttribute('transform', `translate(${drag.c.x},${drag.c.y})`); drawWires(); } });
    svg.addEventListener('pointerup', () => { if (drag && drag.press) drag.press.pressed = false; if (drag && drag.c && drag.moved) persist(); drag = null; });
    svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; const z2 = clamp(ui.view.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), .25, 3); ui.view.x = mx - (mx - ui.view.x) * z2 / ui.view.z; ui.view.y = my - (my - ui.view.y) * z2 / ui.view.z; ui.view.z = z2; applyView(); }, { passive: false });
    ui.root.querySelector('#zin').onclick = () => { ui.view.z = Math.min(3, ui.view.z * 1.2); applyView(); }; ui.root.querySelector('#zout').onclick = () => { ui.view.z = Math.max(.25, ui.view.z / 1.2); applyView(); }; ui.root.querySelector('#zfit').onclick = fit;
    const kd = e => { if (!ui || e.target.matches('input,textarea,select')) return; if ((e.key === 'Delete' || e.key === 'Backspace') && ui.sel) { snap(); if (ui.sel.c) { st.comps = st.comps.filter(c => c.id !== ui.sel.c); st.wires = st.wires.filter(w => !w.a.startsWith(ui.sel.c + ':') && !w.b.startsWith(ui.sel.c + ':')); } else st.wires = st.wires.filter(w => w.id !== ui.sel.w); ui.sel = null; draw(); setTab('insp'); } if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } if ((e.ctrlKey || e.metaKey) && e.key === 'd' && ui.sel && ui.sel.c) { e.preventDefault(); const c = compById(ui.sel.c); snap(); const n = { ...JSON.parse(JSON.stringify(c)), id: 'c' + (st.next++), x: c.x + 30, y: c.y + 30 }; st.comps.push(n); ui.sel = { c: n.id }; draw(true, n.id); } };
    addEventListener('keydown', kd); ui.o.onClose(() => removeEventListener('keydown', kd));
  }
  function setTab(t) {
    if (!ui) return; ui.tab = t; ui.root.querySelectorAll('.ce-tab').forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.onclick = () => setTab(b.dataset.t); });
    const p = ui.root.querySelector('#cepane'); p.innerHTML = '';
    if (t === 'code') { st.mode = 'text'; codeEditor(p); } else if (t === 'blocks') { st.mode = 'blocks'; blocksEditor(p); } else inspector(p);
  }
  // ---- code editor with highlighting ----
  function hl(s) { return esc(s).replace(/(\/\/.*)|(&quot;.*?&quot;|&#39;.?&#39;)|\b(void|int|float|long|bool|boolean|byte|char|const|unsigned|if|else|for|while|do|return|switch|case|break|default|true|false|HIGH|LOW|OUTPUT|INPUT|INPUT_PULLUP|String|double|static|#include|#define)\b|\b(pinMode|digitalWrite|digitalRead|analogWrite|analogRead|delay|delayMicroseconds|millis|Serial|tone|noTone|map|constrain|random|pulseIn|setup|loop)\b|\b(\d+\.?\d*)\b/g, (m, c, s, k, f, n) => c ? `<span class="cm">${c}</span>` : s ? `<span class="s">${s}</span>` : k ? `<span class="k">${k}</span>` : f ? `<span class="f">${f}</span>` : `<span class="n">${n}</span>`); }
  function codeEditor(p) { p.innerHTML = `<div class="ce-code"><div class="ln"></div><pre></pre><textarea spellcheck="false" data-keepesc="1"></textarea></div>`; const ta = p.querySelector('textarea'), pre = p.querySelector('pre'), ln = p.querySelector('.ln');
    if (st.mode === 'text' && st.blocks && st.blocks.fromBlocks) { st.code = blocksToCode(); st.blocks.fromBlocks = false; }
    ta.value = st.code; const upd = () => { pre.innerHTML = hl(ta.value) + '\n'; ln.textContent = ta.value.split('\n').map((_, i) => i + 1).join('\n'); st.code = ta.value; }; upd();
    ta.oninput = upd; ta.onscroll = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; ln.style.transform = `translateY(${-ta.scrollTop}px)`; };
    ta.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); upd(); } if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); ta.blur(); } if (e.key === 'Enter') { const s = ta.selectionStart, line = ta.value.slice(0, s).split('\n').pop(), ind = line.match(/^\s*/)[0] + (line.trim().endsWith('{') ? '  ' : ''); e.preventDefault(); ta.setRangeText('\n' + ind, s, ta.selectionEnd, 'end'); upd(); } };
  }
  // ---- blocks ----
  const BLK = {
    write: { c: '#2ea7ff', t: 'set pin {p} to {v}', d: { p: 13, v: 'HIGH' }, opts: { v: ['HIGH', 'LOW'] }, g: b => `digitalWrite(${b.p}, ${b.v});` },
    wait: { c: '#ffbf1f', t: 'wait {ms} ms', d: { ms: 500 }, g: b => `delay(${b.ms});` },
    pwm: { c: '#8b5cf6', t: 'set pin {p} brightness {v}', d: { p: 9, v: 128 }, g: b => `analogWrite(${b.p}, ${b.v});` },
    servo: { c: '#1fc497', t: 'servo on pin {p} → {a}°', d: { p: 9, a: 90 }, g: b => `__servo${b.p}.write(${b.a});`, need: b => `Servo __servo${b.p};`, setup: b => `__servo${b.p}.attach(${b.p});` },
    tone: { c: '#ff4fa3', t: 'play {f} Hz on pin {p} for {ms} ms', d: { f: 440, p: 8, ms: 300 }, g: b => `tone(${b.p}, ${b.f}, ${b.ms});` },
    print: { c: '#ff8a1f', t: 'print "{txt}"', d: { txt: 'Hello!' }, g: b => `Serial.println("${String(b.txt).replace(/"/g, '\\"')}");`, setup: () => 'Serial.begin(9600);' },
    printa: { c: '#ff8a1f', t: 'print analog pin A{a}', d: { a: 0 }, g: b => `Serial.println(analogRead(A${b.a}));`, setup: () => 'Serial.begin(9600);' },
    ifd: { c: '#ff5a3c', t: 'if pin {p} is {v} then pin {o} {ov} else {ev}', d: { p: 2, v: 'LOW', o: 13, ov: 'HIGH', ev: 'LOW' }, opts: { v: ['HIGH', 'LOW'], ov: ['HIGH', 'LOW'], ev: ['HIGH', 'LOW'] }, g: b => `if (digitalRead(${b.p}) == ${b.v}) digitalWrite(${b.o}, ${b.ov}); else digitalWrite(${b.o}, ${b.ev});`, setup: b => `pinMode(${b.p}, INPUT_PULLUP);` },
    ifa: { c: '#ff5a3c', t: 'if A{a} {cmp} {n} then pin {o} {ov} else {ev}', d: { a: 0, cmp: '<', n: 300, o: 13, ov: 'HIGH', ev: 'LOW' }, opts: { cmp: ['<', '>'], ov: ['HIGH', 'LOW'], ev: ['HIGH', 'LOW'] }, g: b => `if (analogRead(A${b.a}) ${b.cmp} ${b.n}) digitalWrite(${b.o}, ${b.ov}); else digitalWrite(${b.o}, ${b.ev});` },
    mode: { c: '#2ea7ff', t: 'make pin {p} an {m}', d: { p: 13, m: 'OUTPUT' }, opts: { m: ['OUTPUT', 'INPUT', 'INPUT_PULLUP'] }, g: b => `pinMode(${b.p}, ${b.m});` },
    lcd: { c: '#0b7a3b', t: 'LCD row {r}: "{txt}"', d: { r: 0, txt: 'Hi!' }, g: b => `__lcd.setCursor(0, ${b.r}); __lcd.print("${String(b.txt).replace(/"/g, '\\"').padEnd(16)}");`, need: () => 'LiquidCrystal_I2C __lcd(0x27, 16, 2);', setup: () => '__lcd.init(); __lcd.backlight();' },
    neo: { c: '#d6336c', t: 'NeoPixels on pin {p} colour {col}', d: { p: 6, col: '#ff00aa' }, color: 'col', g: b => { const c = parseInt(String(b.col).slice(1), 16) || 0; return `for (int i = 0; i < 12; i++) __neo${b.p}.setPixelColor(i, ${c >> 16 & 255}, ${c >> 8 & 255}, ${c & 255}); __neo${b.p}.show();`; }, need: b => `Adafruit_NeoPixel __neo${b.p}(12, ${b.p}, NEO_GRB + NEO_KHZ800);`, setup: b => `__neo${b.p}.begin();` },
    repeat: { c: '#495057', t: 'repeat {n}×: blink pin {p}', d: { n: 3, p: 13 }, g: b => `for (int i = 0; i < ${b.n}; i++) { digitalWrite(${b.p}, HIGH); delay(200); digitalWrite(${b.p}, LOW); delay(200); }` },
  };
  function blocksToCode() { const B = st.blocks || { setup: [], loop: [] }; const need = new Set(), setup = new Set(); const pins = new Set();
    for (const b of [...B.setup, ...B.loop]) { const d = BLK[b.k]; if (!d) continue; if (d.need) need.add(d.need(b)); if (d.setup) setup.add(d.setup(b)); if (['write', 'pwm', 'repeat'].includes(b.k)) pins.add(b.p); if (b.k === 'ifd' || b.k === 'ifa') pins.add(b.o); }
    const pm = [...pins].map(p => `pinMode(${p}, OUTPUT);`); return `// Made with blocks\n${[...need].join('\n')}\nvoid setup() {\n${[...pm, ...setup].map(s => '  ' + s).join('\n')}\n${B.setup.map(b => '  ' + BLK[b.k].g(b)).join('\n')}\n}\n\nvoid loop() {\n${B.loop.map(b => '  ' + BLK[b.k].g(b)).join('\n')}\n}\n`; }
  function blocksEditor(p) {
    if (!st.blocks) st.blocks = { setup: [], loop: [{ k: 'write', p: 13, v: 'HIGH' }, { k: 'wait', ms: 500 }, { k: 'write', p: 13, v: 'LOW' }, { k: 'wait', ms: 500 }] };
    st.blocks.fromBlocks = true; let target = 'loop';
    const render = () => { p.innerHTML = `<div class="bpal">${Object.entries(BLK).map(([k, d]) => `<button data-k="${k}" style="background:${d.c}">${d.t.replace(/\{(\w+)\}/g, '…')}</button>`).join('')}</div>
      ${['setup', 'loop'].map(s => `<div class="bsec ${target === s ? 'on' : ''}" data-s="${s}"><h4>${s === 'setup' ? 'On start (runs once)' : 'Forever (repeats)'}</h4>${st.blocks[s].map((b, i) => blockHtml(b, s, i)).join('') || '<p class="muted" style="margin:4px">Tap this box, then tap blocks above to add them.</p>'}</div>`).join('')}
      <div style="padding:0 10px 10px"><button class="btn s" id="b2c">Turn blocks into code</button></div>`;
      p.querySelector('.bpal').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.blocks[target].push({ k: b.dataset.k, ...BLK[b.dataset.k].d }); sfx.pop(); render(); };
      p.querySelectorAll('.bsec').forEach(s => s.addEventListener('click', e => { if (e.target.closest('.blk')) return; target = s.dataset.s; render(); }));
      p.querySelectorAll('.blk').forEach(b => { const s = b.dataset.s, i = +b.dataset.i; b.querySelectorAll('[data-f]').forEach(inp => inp.onchange = () => { st.blocks[s][i][inp.dataset.f] = inp.type === 'number' ? +inp.value : inp.value; }); b.querySelector('.x').onclick = () => { st.blocks[s].splice(i, 1); render(); }; b.querySelector('.up').onclick = () => { if (i > 0) { const a = st.blocks[s]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; render(); } }; });
      p.querySelector('#b2c').onclick = () => { st.code = blocksToCode(); st.blocks.fromBlocks = false; setTab('code'); toast('Converted your blocks to code', '#2ea7ff'); };
    }; render();
  }
  function blockHtml(b, s, i) { const d = BLK[b.k]; const body = d.t.replace(/\{(\w+)\}/g, (m, f) => d.opts && d.opts[f] ? `<select data-f="${f}">${d.opts[f].map(o => `<option ${o === b[f] ? 'selected' : ''}>${o}</option>`).join('')}</select>` : d.color === f ? `<input type="color" data-f="${f}" value="${esc(b[f])}">` : `<input data-f="${f}" type="${typeof d.d[f] === 'number' ? 'number' : 'text'}" value="${esc(b[f])}" style="width:${typeof d.d[f] === 'number' ? 64 : 90}px">`); return `<div class="blk" data-s="${s}" data-i="${i}" style="background:${d.c}">${body}<button class="x up" title="Move up" style="margin-left:auto">↑</button><button class="x" title="Delete">×</button></div>`; }
  // ---- inspector ----
  function inspector(p) {
    const box = el('div', 'ce-insp'); p.appendChild(box);
    if (!ui.sel) { box.innerHTML = `<h3>Pick a part</h3><p class="muted">Click any part on the mat to learn what it does and tweak it. Click a wire to recolour or delete it.</p><p class="muted"><b>Tips:</b> red pins are power, black pins are ground (GND), yellow pins are signals. LEDs need a resistor. Hold buttons while the simulation runs.</p>`; return; }
    if (ui.sel.w) { const w = st.wires.find(x => x.id === ui.sel.w); if (!w) return; box.innerHTML = `<h3>Wire</h3><p class="muted">${esc(w.a)} → ${esc(w.b)}</p><div class="row">${['#e8352a', '#2b2b2b', '#2ea7ff', '#ffbf1f', '#1fc497', '#ff8a1f', '#8b5cf6', '#ff4fa3', '#ffffff'].map(c => `<button class="sw" data-c="${c}" style="background:${c}"></button>`).join('')}</div><button class="btn c" id="wdel">Delete wire</button>`;
      box.querySelectorAll('.sw').forEach(b => b.onclick = () => { w.color = b.dataset.c; drawWires(); }); box.querySelector('#wdel').onclick = () => { snap(); st.wires = st.wires.filter(x => x !== w); ui.sel = null; drawWires(); setTab('insp'); }; return; }
    const c = compById(ui.sel.c); if (!c) return; const d = DEF[c.type];
    box.innerHTML = `<h3>${esc(d.name)}</h3><p class="muted">${esc(d.desc || '')}</p><div><b>Pins</b><div class="pinl">${d.pins.map(q => `<span>${esc(q.n)}</span>`).join('')}</div></div><div id="iprops" style="display:grid;gap:8px"></div><div id="ictl" style="display:grid;gap:8px"></div><div class="row"><button class="btn" id="idup">Duplicate</button><button class="btn c" id="idel">Delete</button></div>`;
    const ip = box.querySelector('#iprops');
    if (c.type === 'led') { ip.innerHTML = `<label>Colour <select id="lc">${LEDS.map(k => `<option ${k === c.props.color ? 'selected' : ''}>${k}</option>`).join('')}</select></label>`; ip.querySelector('#lc').onchange = e => { c.props.color = e.target.value; draw(); }; }
    if (c.type === 'resistor') { ip.innerHTML = `<label>Resistance (Ω) <input type="number" id="ro" value="${c.props.ohms}" min="1"></label>`; ip.querySelector('#ro').onchange = e => { c.props.ohms = Math.max(1, +e.target.value || 220); draw(); }; }
    const ic = box.querySelector('#ictl'); (d.control || []).forEach(k => { const w = el('label'); if (k.type === 'toggle') { w.innerHTML = `<input type="checkbox" ${c.ctl[k.k] ? 'checked' : ''}> ${esc(k.label)}`; w.querySelector('input').onchange = e => { c.ctl[k.k] = e.target.checked; draw(); }; } else { w.innerHTML = `${esc(k.label)}: <b>${c.ctl[k.k]}</b><input type="range" min="${k.min}" max="${k.max}" step="${k.step}" value="${c.ctl[k.k]}">`; w.querySelector('input').oninput = e => { c.ctl[k.k] = +e.target.value; w.querySelector('b').textContent = e.target.value; ui.cache[c.id] = null; }; } ic.appendChild(w); });
    if (d.control) ic.insertAdjacentHTML('afterbegin', '<b>Simulation controls</b>');
    box.querySelector('#idel').onclick = () => { snap(); st.comps = st.comps.filter(x => x !== c); st.wires = st.wires.filter(w => !w.a.startsWith(c.id + ':') && !w.b.startsWith(c.id + ':')); ui.sel = null; draw(); setTab('insp'); };
    box.querySelector('#idup').onclick = () => { snap(); const n = { ...JSON.parse(JSON.stringify(c)), id: 'c' + (st.next++), x: c.x + 30, y: c.y + 30 }; st.comps.push(n); ui.sel = { c: n.id }; draw(true, n.id); setTab('insp'); };
  }
  // ---- serial ----
  function bindSerial() { const pre = ui.root.querySelector('#serout'), cv = ui.root.querySelector('#serplot'); ui.root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { ui.root.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); const plot = b.dataset.s === 'plot'; pre.style.display = plot ? 'none' : 'block'; cv.style.display = plot ? 'block' : 'none'; ui.plotOn = plot; });
    ui.root.querySelector('#serclr').onclick = () => { ui.serialBuf = ''; ui.serialShown = ''; pre.textContent = ''; ui.plot = []; };
    const si = ui.root.querySelector('#serin'); si.onkeydown = e => { if (e.key === 'Enter') { RT.serialIn += si.value + '\n'; ui.serialBuf += '> ' + si.value + '\n'; si.value = ''; } }; }
  // ---- simulation frame ----
  function loop() {
    if (!ui) return; requestAnimationFrame(loop); const t = performance.now() / 1000;
    const net = solve(t); ui.net = net; const anyShort = net.short && RT.running;
    for (const c of st.comps) { const d = DEF[c.type], s = { ...net.vis[c.id] }; const V = p => net.V(c.id, p);
      if (c.type === 'uno') { s.on = RT.running; s.l13 = RT.running && (RT.pwm[13] != null ? RT.pwm[13] / 255 : RT.out[13] ? 1 : 0); s.tx = performance.now() - RT.tx < 80; }
      if (c.type === 'led') { const a = V('A'), k = V('K'); const dv = a != null && k != null ? a - k : 0; s.b = dv > 1.5 ? clamp(dv / 5, .25, 1) : 0; s.burn = s.b && net.idx && noResistor(c, net); }
      if (c.type === 'rgb') { const g = V('GND'); for (const ch of ['R', 'G', 'B']) { const v = V(ch); s[ch.toLowerCase()] = v != null && g != null && v - g > 1.5 ? clamp((v - g) / 5, .2, 1) : 0; } }
      if (c.type === 'bulb') { const a = V('1'), b = V('2'); s.b = a != null && b != null && Math.abs(a - b) > 1 ? clamp(Math.abs(a - b) / 6, .3, 1) : 0; }
      if (c.type === 'button') s.pressed = c.pressed; if (c.type === 'switch') s.on = c.ctl.on;
      if (['motor', 'fan', 'vibe'].includes(c.type)) { const a = V('+'), b = V('-'); const sp = a != null && b != null ? (a - b) : 0; if (Math.abs(sp) > .8) c._rot = (c._rot || 0) + sp * (c.type === 'vibe' ? 40 : 6); s.rot = c._rot || 0; }
      if (c.type === 'buzzer') { const a = V('+'), b = V('-'); let f = 0; if (a != null && b != null && net.uno) { for (const [pin, fr] of Object.entries(RT.tone)) if (net.f(net.idx.get(c.id + ':+')) === net.f(net.idx.get(net.uno.id + ':' + pinName(+pin)))) f = fr; if (!f && a - b > 2.5) f = 1000; } s.f = RT.running ? f : 0; setSound(c.id, s.f); }
      if (c.type === 'servo') { const pw = V('5V'), g = V('GND'); let tgt = c._ang ?? 90; if (pw > 4 && g != null && g < .5 && net.uno) for (const [pin, an] of Object.entries(RT.servo)) if (net.f(net.idx.get(c.id + ':SIG')) === net.f(net.idx.get(net.uno.id + ':' + pinName(+pin)))) tgt = an; c._ang = (c._ang ?? 90) + clamp(tgt - (c._ang ?? 90), -6, 6); s.ang = c._ang; }
      if (c.type === 'relay') { }
      if (c.type === 'laser') { const v = V('S'), g = V('GND'); s.on = v > 2.5 && g != null; }
      if (c.type === 'traffic') { const g = V('GND'); for (const k of ['R', 'Y', 'G']) { const v = V(k); s[k] = g != null && v != null && v - g > 1.5 ? 1 : 0; } }
      if (c.type === 'seg7') { const com = V('COM'); s.seg = {}; for (const k of 'abcdefg') { const v = V(k); s.seg[k] = com != null && v != null && v - com > 1.5; } }
      if (DEF[c.type].n) { const pw = V('5V'); s.px = null; if (pw > 4 && net.uno) for (const [pin, px] of Object.entries(RT.neo)) if (net.f(net.idx.get(c.id + ':DIN')) === net.f(net.idx.get(net.uno.id + ':' + pinName(+pin)))) s.px = px; }
      if (c.type === 'lcd') { const pw = V('VCC'); const sda = net.uno && net.f(net.idx.get(c.id + ':SDA')) === net.f(net.idx.get(net.uno.id + ':A4')); s.bl = pw > 4 && RT.lcd && RT.lcd.bl; s.lines = pw > 4 && sda && RT.lcd ? RT.lcd.lines : ['', '']; }
      if (c.type === 'meter') { const a = V('+'), b = V('-'); s.v = a != null && b != null ? a - b : null; }
      const html = d.art(c, s); if (ui.cache[c.id] !== html) { ui.cache[c.id] = html; const g = ui.root.querySelector(`.cmp[data-id="${c.id}"] .art`); if (g) g.innerHTML = html; } }
    // current flow on wires
    if (RT.running) ui.root.querySelectorAll('.flow').forEach(pth => { const w = st.wires.find(x => x.id === pth.dataset.wf); if (!w) return; const [ci, pi] = w.a.split(':'); const v = net.V(ci, pi); pth.setAttribute('opacity', v > 1 ? .8 : 0); pth.setAttribute('stroke-dashoffset', -t * 40 % 16); });
    else ui.root.querySelectorAll('.flow').forEach(pth => pth.setAttribute('opacity', 0));
    const hint = ui.root.querySelector('#cehint'); hint.textContent = anyShort ? '⚡ Short circuit! Power is wired straight to ground somewhere.' : RT.running ? 'Running! Click buttons, select sensors to change their readings.' : 'Click a part to add it · click a pin, then another pin, to wire · Delete removes'; hint.style.background = anyShort ? '#ff5a3c' : 'rgba(0,0,0,.45)';
    if (ui.serialBuf !== ui.serialShown) { const pre = ui.root.querySelector('#serout'); const add = ui.serialBuf.slice(ui.serialShown.length); if (ui.serialBuf.length > 20000) { ui.serialBuf = ui.serialBuf.slice(-10000); } ui.serialShown = ui.serialBuf; pre.textContent = ui.serialBuf.slice(-6000); pre.scrollTop = 1e9;
      for (const line of add.split('\n')) { const nums = (line.match(/-?\d+(\.\d+)?/g) || []).map(Number); if (nums.length) { ui.plot.push(nums); if (ui.plot.length > 300) ui.plot.shift(); } } }
    if (ui.plotOn) drawPlot();
  }
  function noResistor(c, net) { const a = net.f(net.idx.get(c.id + ':A')); if (!net.uno && !st.comps.some(x => DEF[x.type].drive)) return false; for (const o of st.comps) { const d = DEF[o.type]; if (o.type === 'uno') { for (const p of d.pins) if (/^D|5V|3V3/.test(p.n) && net.f(net.idx.get(o.id + ':' + p.n)) === a) return true; } else if (d.drive) { if (net.f(net.idx.get(o.id + ':+')) === a) return true; } } return false; }
  function drawPlot() { const cv = ui.root.querySelector('#serplot'); const W2 = cv.clientWidth, H = cv.clientHeight; if (!W2) return; if (cv.width !== W2) { cv.width = W2; cv.height = H; } const g = cv.getContext('2d'); g.fillStyle = '#11151c'; g.fillRect(0, 0, W2, H); const d = ui.plot; if (!d.length) { g.fillStyle = '#889'; g.font = '13px Nunito'; g.fillText('Print numbers with Serial.println() to plot them', 10, 22); return; }
    let mn = Infinity, mx = -Infinity; d.forEach(r => r.forEach(v => { mn = Math.min(mn, v); mx = Math.max(mx, v); })); if (mx - mn < 1e-6) { mx += 1; mn -= 1; } const cols = ['#4fc3ff', '#ffbf1f', '#ff4fa3', '#1fc497'];
    for (let s = 0; s < 4; s++) { g.strokeStyle = cols[s]; g.lineWidth = 2; g.beginPath(); let st0 = false; d.forEach((r, i) => { if (r[s] == null) return; const x = i / 299 * W2, y = H - 10 - (r[s] - mn) / (mx - mn) * (H - 20); st0 ? g.lineTo(x, y) : g.moveTo(x, y); st0 = true; }); g.stroke(); }
    g.fillStyle = '#889'; g.font = '11px JetBrains Mono'; g.fillText(mx.toFixed(1), 4, 12); g.fillText(mn.toFixed(1), 4, H - 4); }
  function openProjects() {
    if (!ui) openEditor(); const o = el('div'); o.style.cssText = 'position:absolute;inset:0;background:var(--panel);z-index:10;display:flex;flex-direction:column;animation:ovin .3s';
    o.innerHTML = `<div class="row" style="padding:14px 16px 0"><h3 style="font-size:24px;flex:1">Starter projects</h3><button class="btn" id="pclose">Back to my circuit</button></div><div class="prj">${PROJECTS.map((p, i) => `<button data-i="${i}"><span style="color:var(--sun)">${'★'.repeat(p.lvl)}${'☆'.repeat(3 - p.lvl)}</span><b>${esc(p.name)}</b><span class="muted">${esc(p.desc)}</span></button>`).join('')}</div>`;
    ui.root.appendChild(o); o.querySelector('#pclose').onclick = () => o.remove();
    o.querySelector('.prj').onclick = e => { const b = e.target.closest('button'); if (!b) return; stop(); snap(); const p = PROJECTS[+b.dataset.i]; applyProject(p); ui.serialBuf = ''; ui.serialShown = ''; ui.plot = []; ui.root.querySelector('#serout').textContent = ''; o.remove(); ui.sel = null; draw(); fit(); setTab('code'); persist(); toast(p.name + ': ' + p.how, '#ffbf1f', 7000); };
  }
}
