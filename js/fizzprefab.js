// Fizz Studio Pro prefabs: builds real Fizz objects and packs them as a Backpack file (.fizzpack.json)
// that Fizz Studio Pro opens: drag the file onto the editor (or Backpack › Import) and it lands in your Backpack.
export const FIZZ_URL = 'https://rivaannambiar.github.io/FizzProStudio/';
export const FIZZ_NAME = 'Fizz Studio Pro';

let n = 0;
const uid = p => p + '_' + Math.random().toString(36).slice(2, 8) + (n++).toString(36) + Date.now().toString(36).slice(-3);
function builder() { const list = []; return { list, add(name, comps, tr = {}, parent) { const o = { id: uid('o'), name, tag: '', parent: parent ? parent.id : null, active: true, transform: { position: tr.position || [0, 0, 0], rotation: tr.rotation || [0, 0, 0], scale: tr.scale || [1, 1, 1] }, components: comps }; list.push(o); return o; } }; }
const M = (shape, color, extra) => Object.assign({ type: 'MeshRenderer', shape, color, style: 'toon' }, extra || {});
const COL = extra => Object.assign({ type: 'Collider' }, extra || {});
const r2 = v => Math.round(v * 100) / 100;
const asset = (name, dataURL) => ({ id: uid('a'), name, type: 'texture', format: 'jpg', data: dataURL, size: Math.round(dataURL.length * .75), meta: { scale: 1 } });

// same body plan as Fizz's own characters, so the Character Rig animates them
function humanoid(b, o, parent, pos, rotY = 0) {
  const h = 1, comps = [COL({ shape: 'capsule', size: [0.8, 2, 0.8] }), { type: 'Rig', head: 'Head', body: 'Body', armL: 'Arm L', armR: 'Arm R', legL: 'Leg L', legR: 'Leg R', mouth: 'Mouth', style: 'human', idle: 'idle' }, ...(o.extra || [])];
  const r = b.add(o.name, comps, { position: [pos[0], h, pos[2]], rotation: [0, rotY, 0] }, parent);
  const P = (name, shape, color, p, s, par) => b.add(name, [M(shape, color)], { position: p, scale: s }, par || r);
  const foot = -h, legH = 0.78, bodyH = 0.8, bw = 0.7;
  P('Leg L', 'cube', o.pants, [-0.17, foot + legH / 2, 0], [0.27, legH, 0.3]); P('Leg R', 'cube', o.pants, [0.17, foot + legH / 2, 0], [0.27, legH, 0.3]);
  const by = foot + legH + bodyH / 2; const body = P('Body', 'cube', o.shirt, [0, by, 0], [bw, bodyH, 0.42]);
  P('Arm L', 'cube', o.shirt, [-(bw / 2 + 0.12), by + bodyH / 2 - 0.37, 0], [0.2, 0.74, 0.24]); P('Arm R', 'cube', o.shirt, [bw / 2 + 0.12, by + bodyH / 2 - 0.37, 0], [0.2, 0.74, 0.24]);
  const head = P('Head', 'cube', o.skin, [0, by + bodyH / 2 + 0.29, 0], [0.52, 0.5, 0.48]);
  b.add('Eye L', [M('sphere', '#1b1b1b')], { position: [-0.22, 0.08, 0.5], scale: [0.17, 0.22, 0.08] }, head); b.add('Eye R', [M('sphere', '#1b1b1b')], { position: [0.22, 0.08, 0.5], scale: [0.17, 0.22, 0.08] }, head);
  b.add('Mouth', [M('cube', '#5a2a2a')], { position: [0, -0.24, 0.5], scale: [0.36, 0.14, 0.05] }, head);
  if (o.hair) b.add('Hair', [M('cube', o.hair)], { position: [0, 0.44, -0.02], scale: [1.08, 0.26, 1.1] }, head);
  if (o.cap) b.add('Cap', [M('cylinder', o.cap)], { position: [0, 0.62, 0.02], scale: [1.05, o.chef ? 0.6 : 0.18, 1.05] }, head);
  if (o.apron) b.add('Apron', [M('cube', o.apron)], { position: [0, -0.05, 0.52], scale: [0.85, 0.9, 0.05] }, body);
  return r;
}
const SKIN = ['#f1c7a4', '#e0a77a', '#c68857', '#8d5a3b'], SHIRT = ['#ff5a3c', '#2ea7ff', '#1fc497', '#ffbf1f', '#8b5cf6', '#ff4fa3'], PANTS = ['#2b3a55', '#3d3d3d', '#6b4f3a'], HAIR = ['#2a1c12', '#5a3a1a', '#d9a640', '#111'];
const pick = (a, i) => a[i % a.length];

export function pack(items) { return JSON.stringify({ fizzBackpack: 1, from: 'Sparkhaus', items: items.map(it => ({ id: uid('bp'), name: it.name, objects: it.objects, scripts: [], assets: it.assets || [], thumb: it.thumb || null, added: Date.now() })) }); }

// ---------- Computer prefab running a custom OS ----------
function osScreen(os, kind, extra = {}) { return osCanvas(os, kind, extra).toDataURL('image/jpeg', 0.86); }
function osCanvas(os, kind, extra = {}) {
  const c = document.createElement('canvas'); c.width = 800; c.height = 450; const g = c.getContext('2d');
  const [t, a, b] = os.wall; if (t === 'gradient') { const gr = g.createLinearGradient(0, 0, 800, 450); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; } else g.fillStyle = a; g.fillRect(0, 0, 800, 450);
  if (t === 'pattern') { g.fillStyle = b; g.globalAlpha = .55; for (let y = 0; y < 450; y += 28) for (let x = (y / 28 % 2) * 14; x < 800; x += 28) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.globalAlpha = 1; }
  const dark = os.theme === 'dark', panel = dark ? 'rgba(20,22,30,.94)' : 'rgba(255,255,255,.95)', ink = dark ? '#eef0f6' : '#1b1d26', font = `"${os.font}", Nunito, sans-serif`;
  const bar = os.bar; if (bar === 'left') { g.fillStyle = panel; g.fillRect(0, 0, 64, 450); } else { g.fillStyle = panel; g.fillRect(0, bar === 'top' ? 0 : 400, 800, 50); }
  g.fillStyle = os.accent; const sx = bar === 'left' ? 8 : 10, sy = bar === 'top' ? 8 : bar === 'left' ? 10 : 408; g.beginPath(); g.roundRect(sx, sy, bar === 'left' ? 48 : 130, 34, Math.min(17, os.radius)); g.fill();
  g.fillStyle = '#fff'; g.font = `700 18px ${font}`; g.textBaseline = 'middle'; g.fillText(bar === 'left' ? os.logo : `${os.logo} ${os.name.split(' ')[0]}`, sx + 10, sy + 17);
  g.fillStyle = ink; g.font = `700 15px ${font}`; g.textAlign = 'right'; if (bar !== 'left') g.fillText('12:00', 785, sy + 17); g.textAlign = 'left';
  const ICON = { files: '📁', notes: '📝', paint: '🎨', calc: '🧮', term: '⌨️', web: '🌐', piano: '🎹', builder: '🛠️', settings: '⚙️' }, NAME = { files: 'Files', notes: 'Notepad', paint: 'Paint', calc: 'Calculator', term: 'Terminal', web: 'Browser', piano: 'Piano', builder: 'OS Builder', settings: 'Settings' };
  const ox = bar === 'left' ? 84 : 20, oy = bar === 'top' ? 66 : 18;
  os.apps.forEach((ap, i) => { const x = ox + (i % 2) * 86, y = oy + Math.floor(i / 2) * 82; g.font = '38px sans-serif'; g.fillText(ICON[ap] || '▣', x + 18, y + 26); g.font = `700 13px ${font}`; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4; g.textAlign = 'center'; g.fillText(NAME[ap] || ap, x + 40, y + 62); g.textAlign = 'left'; g.shadowBlur = 0; g.fillStyle = ink; });
  if (kind !== 'desktop') { const wx = 260, wy = bar === 'top' ? 74 : 40, ww = 500, wh = 300; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24; g.fillStyle = kind === 'term' ? '#0a0d0a' : panel; g.beginPath(); g.roundRect(wx, wy, ww, wh, os.radius); g.fill(); g.shadowBlur = 0;
    g.fillStyle = os.accent; g.beginPath(); g.roundRect(wx, wy, ww, 34, [os.radius, os.radius, 0, 0]); g.fill(); g.fillStyle = '#fff'; g.font = `700 15px ${font}`; g.fillText(extra.title || kind, wx + 14, wy + 17);
    g.font = kind === 'term' ? '15px "JetBrains Mono", monospace' : `16px ${font}`; g.fillStyle = kind === 'term' ? '#38ff6a' : ink; (extra.lines || []).forEach((l, i) => g.fillText(l, wx + 16, wy + 60 + i * 24));
    if (kind === 'paint') { const cols = ['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#8b5cf6']; g.fillStyle = '#fff'; g.fillRect(wx + 10, wy + 44, ww - 20, wh - 54); cols.forEach((cl, i) => { g.strokeStyle = cl; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.arc(wx + 250, wy + 260, 60 + i * 14, Math.PI, 0); g.stroke(); }); g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(wx + 420, wy + 100, 28, 0, 7); g.fill(); } }
  if (kind === 'boot') { g.fillStyle = os.boot === 'retro' ? '#000' : 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 800, 450); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 90px ${font}`; g.fillText(os.logo, 400, 180); g.font = `700 36px ${font}`; g.fillText(os.name, 400, 270); g.font = `20px ${font}`; g.fillText(os.bootText || 'Starting…', 400, 320); g.textAlign = 'left'; }
  return c;
}
export function computerPrefab(os, files = {}) {
  const b = builder(), assets = [];
  const shot = (k, ex) => { const a = asset(`${os.name} ${k}.jpg`, osScreen(os, k, ex)); assets.push(a); return a.id; };
  const boot = shot('boot'), desk = shot('desktop'), term = shot('term', { title: 'Terminal', lines: ['$ neofetch', `   ${os.logo}    maker@pc`, `  ───   OS: ${os.name}`, `        Theme: ${os.theme}, accent ${os.accent}`, `        Apps: ${os.apps.length}`, '$ _'] });
  const readme = Object.entries(files).find(([k, v]) => k.endsWith('.txt') && v) || ['readme.txt', `Welcome to ${os.name}!`];
  const notes = shot('notes', { title: 'Notepad — ' + readme[0], lines: String(readme[1]).split('\n').slice(0, 9).map(l => l.slice(0, 48)) }), paint = shot('paint', { title: 'Paint' });
  const root = b.add(`Computer — ${os.name}`, [], { position: [0, 0, 0] });
  b.add('Desk Top', [M('cube', '#c98a4b', { pattern: 'wood' }), COL()], { position: [0, 0.78, 0], scale: [1.8, 0.08, 0.9] }, root);
  for (const [x, z] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]]) b.add('Desk Leg', [M('cube', '#2b3040')], { position: [x, 0.38, z], scale: [0.07, 0.76, 0.07] }, root);
  b.add('Monitor Stand', [M('cube', '#1b1d26')], { position: [0, 0.98, -0.25], scale: [0.12, 0.32, 0.1] }, root);
  b.add('Monitor Foot', [M('cube', '#1b1d26')], { position: [0, 0.83, -0.25], scale: [0.4, 0.03, 0.25] }, root);
  b.add(`Screen — ${os.name}`, [M('cube', '#111114', { style: 'shiny' }), COL(), { type: 'TV', style: 'modern', glitch: 0, power: 'on', range: 6, subtitles: false, glow: true,
    shows: [{ name: 'Boot', when: 'start', value: '', kind: 'picture', text: '', picture: boot, video: '', sound: '', subs: '', seconds: 0, dialogue: '' }, { name: 'Desktop', when: 'interact', value: '', kind: 'picture', text: '', picture: desk, video: '', sound: '', subs: '', seconds: 0, dialogue: '' },
      { name: 'Terminal', when: 'interact', value: '', kind: 'picture', text: '', picture: term, video: '', sound: '', subs: '', seconds: 0, dialogue: '' }, { name: 'Notepad', when: 'interact', value: '', kind: 'picture', text: '', picture: notes, video: '', sound: '', subs: '', seconds: 0, dialogue: '' },
      { name: 'Paint', when: 'interact', value: '', kind: 'picture', text: '', picture: paint, video: '', sound: '', subs: '', seconds: 0, dialogue: '' }] }], { position: [0, 1.38, -0.25], scale: [1.12, 0.64, 0.05] }, root);
  b.add('Keyboard', [M('cube', '#e9edf5')], { position: [0, 0.84, 0.12], scale: [0.7, 0.03, 0.22] }, root);
  b.add('Mouse', [M('sphere', '#e9edf5')], { position: [0.5, 0.84, 0.14], scale: [0.08, 0.04, 0.12] }, root);
  const chair = b.add('Chair', [COL({ shape: 'box' }), { type: 'Seat', eye: [0, 1.05, 0], prompt: 'Sit at the computer', freeMouse: false }], { position: [0, 0, 0.9], rotation: [0, 180, 0] }, root);
  b.add('Chair Seat', [M('cube', os.accent)], { position: [0, 0.48, 0], scale: [0.55, 0.08, 0.55] }, chair);
  b.add('Chair Back', [M('cube', os.accent)], { position: [0, 0.85, 0.25], scale: [0.55, 0.65, 0.07] }, chair);
  b.add('Chair Post', [M('cylinder', '#2b3040')], { position: [0, 0.24, 0], scale: [0.08, 0.46, 0.08] }, chair);
  b.add('OS Notes', [{ type: 'Popup', title: `${os.logo} ${os.name}`, text: `A computer running ${os.name}, made in Sparkhaus.\nTheme: ${os.theme} · taskbar: ${os.bar}\nApps: ${os.apps.join(', ')}\n\nPress E on the screen to switch between the desktop, terminal, notepad and paint.`, picture: desk, style: 'paper', openBy: 'interact', key: 'n', message: '', seconds: 0, prompt: 'Read about this OS', once: false }, M('cube', '#fff8d6')], { position: [-0.65, 0.83, 0.2], scale: [0.18, 0.01, 0.24] }, root);
  const tc = document.createElement('canvas'); tc.width = 128; tc.height = 128; const tg = tc.getContext('2d'); tg.fillStyle = '#1b1d26'; tg.fillRect(0, 0, 128, 128); tg.drawImage(osCanvas(os, 'desktop'), 0, 28, 128, 72); const thumb = tc.toDataURL('image/jpeg', .85);
  return { name: `Computer — ${os.name}`, objects: b.list, assets, thumb };
}

// ---------- Store prefab ----------
export function storePrefab(c, products) {
  const b = builder(); const root = b.add(`Store — ${c.name}`, [{ type: 'Money', currency: 'money', symbol: c.cur, start: 2000, show: true, anchor: 'top-right' }], { position: [0, 0, 0] });
  const W = 8 + c.aisles * 4, D = 16;
  b.add('Store Floor', [M('cube', '#f3f5fa', { pattern: 'tiles', tiling: 6 }), COL()], { position: [0, 0.05, -D / 2], scale: [W, 0.1, D] }, root);
  b.add('Store Sign', [M('cube', '#1b1d26', { style: 'shiny' }), { type: 'TV', style: 'modern', glitch: 0, power: 'on', range: 10, subtitles: false, glow: true, shows: [{ name: 'Name', when: 'start', value: '', kind: 'text', text: c.name.toUpperCase(), picture: '', video: '', sound: '', subs: '', seconds: 0, dialogue: '' }] }], { position: [0, 4.2, 0.2], scale: [Math.min(W - 1, 8), 1.2, 0.12] }, root);
  for (const x of [-W / 2, W / 2]) b.add('Sign Post', [M('cube', c.color), COL()], { position: [x, 2.3, 0.2], scale: [0.3, 4.6, 0.3] }, root);
  const cols = ['#ff5a3c', '#ffbf1f', '#1fc497', '#2ea7ff', '#8b5cf6', '#ff4fa3', '#ff8a1f', '#8fd61f'];
  for (let a = 0; a < c.aisles; a++) { const x = -W / 2 + 4 + a * 4; const z = -D / 2 - 1;
    b.add('Shelf', [M('cube', '#e9edf5'), COL()], { position: [x, 1.1, z], scale: [1, 2.2, 7] }, root);
    for (let lv = 0; lv < 3; lv++) { const p = products[(a * 3 + lv) % products.length]; for (const side of [-1, 1]) for (let k = 0; k < 3; k++) b.add(p[1], [M('cube', cols[(a * 3 + lv) % cols.length]), COL(), { type: 'Item', name: p[1], amount: 1, icon: p[0], picture: '', desc: `${c.cur}${p[2]} at ${c.name}`, pickup: 'interact', goes: 'inventory', use: 'none', value: p[2], consume: true, sound: 'pop', message: '' }], { position: [x + side * 0.62, 0.45 + lv * 0.7, z - 2.4 + k * 2.4], scale: [0.3, 0.38, 0.5] }, root); } }
  const sp = c.cashiers > 1 ? Math.min(4, (W - 4) / (c.cashiers - 1)) : 0;
  for (let i = 0; i < c.cashiers; i++) { const x = -((c.cashiers - 1) * sp) / 2 + i * sp, z = -2.5;
    b.add('Checkout Counter', [M('cube', '#2b3040'), COL()], { position: [x, 0.5, z], scale: [2.2, 1, 0.9] }, root);
    b.add('Till', [M('cube', c.color, { style: 'shiny' })], { position: [x + 0.7, 1.2, z], scale: [0.45, 0.4, 0.4] }, root);
    humanoid(b, { name: `Cashier ${i + 1}`, shirt: c.color, pants: '#2b3a55', skin: pick(SKIN, i), hair: pick(HAIR, i), apron: '#ffffff',
      extra: [{ type: 'Shop', title: `${c.name} — checkout ${i + 1}`, items: products.map(p => ({ item: p[1], price: p[2] })), prompt: 'Buy things' }, { type: 'Talker', mode: 'lines', dialogue: '', lines: `Welcome to ${c.name}!\nNeed anything else?\nThat will be ${c.cur}${products[0][2]}, please.\nHave a lovely day!`, order: 'in order', face: true, prompt: 'Talk', voice: true }] }, root, [x, 0, z - 1.2], 180); }
  const lines = ['Where are the bananas?', 'Ooh, a sale!', 'I only came in for milk…', 'Is this the queue?', 'I love this shop!', 'Do you take coupons?'];
  for (let i = 0; i < Math.min(6, Math.ceil(c.customers / 3)); i++) humanoid(b, { name: `Shopper ${i + 1}`, shirt: pick(SHIRT, i + 2), pants: pick(PANTS, i), skin: pick(SKIN, i + 1), hair: pick(HAIR, i + 2),
    extra: [{ type: 'Talker', mode: 'lines', dialogue: '', lines: lines[i % lines.length] + '\n' + lines[(i + 3) % lines.length], order: 'in order', face: true, prompt: 'Talk', voice: true }] }, root, [-W / 2 + 2.5 + i * 1.8, 0, -D + 3 + (i % 2) * 2], i * 40);
  return { name: `Store — ${c.name}`, objects: b.list };
}

// ---------- Kitchen prefab ----------
export function kitchenPrefab(recipes, ingredients, stats) {
  const b = builder(); const root = b.add('Sparkhaus Kitchen', [{ type: 'Money', currency: 'coins', symbol: '🪙', start: stats ? stats.coins || 0 : 0, show: true, anchor: 'top-right' }], { position: [0, 0, 0] });
  b.add('Kitchen Floor', [M('cube', '#ff8a1f', { pattern: 'checker', tiling: 4 }), COL()], { position: [0, 0.05, -3], scale: [10, 0.1, 8] }, root);
  b.add('Back Counter', [M('cube', '#e9edf5'), COL()], { position: [0, 0.5, -6.3], scale: [9, 1, 1.2] }, root); b.add('Back Counter Top', [M('cube', '#2b3040', { style: 'shiny' })], { position: [0, 1.04, -6.3], scale: [9.1, 0.08, 1.3] }, root);
  for (const [i, x] of [[1, -2.8], [2, -0.6]]) { const st = b.add(`Stove ${i}`, [M('cube', '#1b1d26', { style: 'shiny' })], { position: [x, 1.1, -6.3], scale: [1.6, 0.06, 1] }, root);
    b.add(`Flame ${i}`, [{ type: 'Fire', size: 0.25, color: 'blue', smoke: false, light: true, brightness: 0.6, sound: true, hurts: 0, startOn: true, message: '' }], { position: [x, 1.15, -6.3] }, root);
    b.add(`Pan ${i}`, [M('cylinder', '#333333', { style: 'shiny' }), { type: 'Popup', title: 'Frying pan', text: 'Fry here: patty, egg, mince, pancake batter, chopped potato (fries).\nCooked is perfect. Leave it too long and it burns!', picture: '', style: 'paper', openBy: 'interact', key: 'n', message: '', seconds: 0, prompt: 'Cook', once: false }], { position: [x, 1.22, -6.3], scale: [0.7, 0.08, 0.7] }, root); }
  b.add('Soup Pot', [M('cylinder', '#9aa3ad', { style: 'shiny' }), { type: 'Particles', preset: 'smoke', playOnStart: true, rate: 6, burst: 0, life: 0, speed: 0, spread: 0, gravity: 0, size: 0.3, sizeEnd: -1, color: '#ffffff', colorEnd: '', opacity: 0.5, blend: 'preset', shape: 'preset', radius: 0, max: 120 }], { position: [1.8, 1.4, -6.3], scale: [0.6, 0.6, 0.6] }, root);
  b.add('Oven', [M('cube', '#2b3040', { style: 'shiny' }), COL(), { type: 'Popup', title: 'Oven', text: 'Bake here: pizza dough and bread.', picture: '', style: 'paper', openBy: 'interact', key: 'n', message: '', seconds: 0, prompt: 'Bake', once: false }], { position: [3.6, 0.5, -6.3], scale: [1.2, 1, 1.1] }, root);
  b.add('Fridge', [M('cube', '#bfe9ff', { style: 'shiny' }), COL(), { type: 'Shop', title: 'Fridge & pantry', items: ingredients.map(([k, e, n]) => ({ item: n, price: 1 })), prompt: 'Open fridge' }], { position: [-4.4, 1.25, -6.1], scale: [1, 2.5, 1] }, root);
  b.add('Prep Island', [M('cube', '#e9edf5'), COL()], { position: [0, 0.5, -2.6], scale: [5, 1, 1.4] }, root); b.add('Chopping Board', [M('cube', '#c98a4b', { pattern: 'wood' }), { type: 'Popup', title: 'Chopping board', text: 'Chop here: lettuce, tomato, cucumber, mushroom, fish, potato, carrot, onion.', picture: '', style: 'paper', openBy: 'interact', key: 'n', message: '', seconds: 0, prompt: 'Chop', once: false }], { position: [-1.2, 1.03, -2.6], scale: [0.9, 0.05, 0.6] }, root);
  const shapes = { tomato: ['sphere', '#e8352a'], cheese: ['cube', '#ffd21f'], bun: ['sphere', '#d9a24a'], lettuce: ['sphere', '#5fbf4a'], egg: ['sphere', '#ffffff'], carrot: ['cone', '#ff8a1f'], banana: ['capsule', '#ffe14a'], potato: ['sphere', '#c49a6c'], onion: ['sphere', '#e8c6a0'], strawberry: ['sphere', '#ff3355'] };
  Object.entries(shapes).forEach(([k, [sh, col]], i) => { const ing = ingredients.find(x => x[0] === k); if (!ing) return; b.add(ing[2], [M(sh, col), COL(), { type: 'Item', name: ing[2], amount: 1, icon: ing[1], picture: '', desc: 'An ingredient from the Sparkhaus kitchen', pickup: 'interact', goes: 'inventory', use: 'none', value: 5, consume: true, sound: 'pop', message: '' }], { position: [0.2 + (i % 5) * 0.4, 1.12, -2.85 + Math.floor(i / 5) * 0.4], scale: [0.2, 0.2, 0.2] }, root); });
  b.add('Recipe Board', [M('cube', '#1f3b2c'), COL(), { type: 'Popup', title: 'Recipe book', text: recipes.map(r => `${r.icon} ${r.name} — ${r.steps.join(' + ')}  (${r.price} coins)`).join('\n'), picture: '', style: 'paper', openBy: 'interact', key: 'r', message: '', seconds: 0, prompt: 'Read recipes', once: false }], { position: [-2, 2.4, -6.95], scale: [3, 1.6, 0.08] }, root);
  humanoid(b, { name: 'Chef', shirt: '#ffffff', pants: '#2b3040', skin: '#e0a77a', apron: '#ff8a1f', cap: '#ffffff', chef: true,
    extra: [{ type: 'Talker', mode: 'lines', dialogue: '', lines: ['Welcome to my kitchen!', ...recipes.slice(0, 6).map(r => `${r.name}: ${r.steps.join(' + ')}.`), 'Don\'t burn anything!'].join('\n'), order: 'in order', face: true, prompt: 'Ask the chef', voice: true }] }, root, [2.8, 0, -2.6], 180);
  b.add('Serving Hatch', [M('cube', '#ff8a1f'), COL(), { type: 'Shop', title: 'Order food', items: recipes.map(r => ({ item: r.name, price: r.price })), prompt: 'Order food' }], { position: [0, 0.55, 0.6], scale: [3, 1.1, 0.6] }, root);
  return { name: 'Sparkhaus Kitchen', objects: b.list };
}
