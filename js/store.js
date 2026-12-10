// Market Hall: store generator that builds a 3D shop with shelves, cashiers and customers + a cashier mini-game
import { THREE, el, esc, css, toast, confetti, sfx, beep, load, save, clamp, rng, hashStr, openOverlay, saveFile, makeHuman, animHuman, mat, textMesh, popIn, patTex } from './core.js';
import { storePrefab, pack, FIZZ_NAME } from './fizzprefab.js';

const TYPES = {
  Grocery: { c: '#1fc497', words: ['Fresh', 'Green', 'Daily', 'Corner', 'Harvest'], noun: ['Mart', 'Grocer', 'Market', 'Basket'], items: [['🍎', 'Apples', 40], ['🍌', 'Bananas', 30], ['🥛', 'Milk', 28], ['🍞', 'Bread', 35], ['🧀', 'Cheese', 90], ['🥚', 'Eggs', 60], ['🍅', 'Tomatoes', 25], ['🥕', 'Carrots', 20], ['🍚', 'Rice', 75], ['🧃', 'Juice', 45], ['🍫', 'Chocolate', 50], ['🥫', 'Soup can', 55]] },
  'Toy store': { c: '#ff4fa3', words: ['Happy', 'Wonder', 'Tiny', 'Giggle', 'Rocket'], noun: ['Toys', 'Toybox', 'Playland', 'Fun Shop'], items: [['🧸', 'Teddy bear', 299], ['🪀', 'Yo-yo', 49], ['🚂', 'Toy train', 450], ['🎲', 'Dice set', 35], ['🪁', 'Kite', 150], ['🧩', 'Puzzle', 199], ['🤖', 'Robot kit', 899], ['⚽', 'Football', 249], ['🎨', 'Paint set', 175], ['🛹', 'Skateboard', 1200]] },
  Electronics: { c: '#2ea7ff', words: ['Volt', 'Circuit', 'Byte', 'Pixel', 'Spark'], noun: ['Electronics', 'Tech Hub', 'Gadgets', 'Lab Store'], items: [['🔋', 'Battery pack', 120], ['💡', 'LED bulbs', 80], ['🎧', 'Headphones', 999], ['🖱️', 'Mouse', 399], ['⌨️', 'Keyboard', 899], ['📟', 'Arduino board', 650], ['🔌', 'Cable', 99], ['📷', 'Camera', 4500], ['🕹️', 'Joystick', 350], ['🔦', 'Torch', 220]] },
  Bakery: { c: '#ff8a1f', words: ['Golden', 'Sweet', 'Morning', 'Butter', 'Sugar'], noun: ['Bakery', 'Bakehouse', 'Patisserie', 'Oven'], items: [['🥐', 'Croissant', 60], ['🍩', 'Doughnut', 45], ['🧁', 'Cupcake', 55], ['🍪', 'Cookies', 80], ['🎂', 'Birthday cake', 650], ['🥖', 'Baguette', 70], ['🥧', 'Pie', 320], ['🍰', 'Cake slice', 120]] },
  Bookshop: { c: '#8b5cf6', words: ['Paper', 'Story', 'Ink', 'Moon', 'Owl'], noun: ['Books', 'Bookshop', 'Library Shop', 'Pages'], items: [['📕', 'Mystery novel', 350], ['📗', 'Science book', 499], ['📘', 'Atlas', 799], ['📙', 'Comic', 150], ['📓', 'Notebook', 90], ['✏️', 'Pencils', 40], ['🗺️', 'Map', 199], ['📚', 'Book bundle', 999]] },
  'Pet shop': { c: '#ffbf1f', words: ['Paws', 'Fluffy', 'Wag', 'Purr', 'Happy'], noun: ['Pets', 'Pet Shop', 'Pet Palace', 'Critters'], items: [['🦴', 'Dog bone', 120], ['🐟', 'Fish food', 90], ['🧶', 'Cat toy', 150], ['🐹', 'Hamster wheel', 450], ['🥣', 'Pet bowl', 199], ['🦜', 'Bird seed', 110], ['🧼', 'Pet shampoo', 260], ['🛏️', 'Pet bed', 1100]] },
  Fashion: { c: '#ff5a3c', words: ['Urban', 'Velvet', 'Bold', 'Sunny', 'Neon'], noun: ['Threads', 'Closet', 'Boutique', 'Style'], items: [['👕', 'T-shirt', 399], ['👖', 'Jeans', 1299], ['👟', 'Sneakers', 2499], ['🧢', 'Cap', 299], ['🧣', 'Scarf', 450], ['🕶️', 'Sunglasses', 699], ['👗', 'Dress', 1599], ['🧦', 'Socks', 149]] },
  'Plant nursery': { c: '#8fd61f', words: ['Leafy', 'Sprout', 'Bloom', 'Wild', 'Sunny'], noun: ['Garden', 'Nursery', 'Greenhouse', 'Plants'], items: [['🌵', 'Cactus', 199], ['🌻', 'Sunflower', 99], ['🌷', 'Tulips', 249], ['🪴', 'Potted plant', 399], ['🌱', 'Seed pack', 49], ['🍀', 'Clover pot', 149], ['🌳', 'Bonsai', 1499], ['🧑‍🌾', 'Garden gloves', 179]] },
};
const CUR = { '₹': [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000], '$': [1, 2, 5, 10, 20, 50, 100, 500, 1000, 2000], '€': [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000], '£': [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000] };

export async function init(W) {
  const Z = W.zone('store'), scene = W.scene; let grp = null, npcs = [], cfg = load('store:last', null);
  W.fizzExports.store = () => cfg ? storePrefab({ ...cfg, color: TYPES[cfg.type].c }, TYPES[cfg.type].items) : null;
  W.addStation({ x: -8, z: 34, name: 'Store generator', color: '#ff4fa3', action: () => openGen() });
  W.addStation({ x: 8, z: 34, name: 'Store generator', color: '#ff4fa3', action: () => openGen() });
  css('store', `.sg{display:grid;grid-template-columns:320px minmax(0,1fr);width:100%;min-height:0}.sg .f{padding:14px;display:grid;gap:10px;overflow:auto;align-content:start;border-right:2px solid var(--line)}.sg label{display:grid;gap:4px;font-weight:700}
  .sg .pv{padding:16px;overflow:auto}.sg .shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}.sg .it{background:var(--panel2);border-radius:14px;padding:10px;text-align:center}.sg .it span{font-size:34px;display:block}
  .cash{display:grid;grid-template-columns:minmax(0,1fr) 320px;width:100%;min-height:0}.belt{padding:16px;display:flex;flex-direction:column;gap:12px;overflow:auto;background:repeating-linear-gradient(90deg,#2b3040 0 30px,#343a4d 30px 60px)}.belt .items{display:flex;gap:10px;flex-wrap:wrap}
  .bi{border:0;border-radius:16px;background:#fff;padding:10px 12px;cursor:pointer;font-weight:800;color:#222;display:flex;flex-direction:column;align-items:center;min-width:90px;transition:transform .2s}.bi span{font-size:36px}.bi.done{opacity:.25;transform:scale(.9)}
  .rcpt{background:#fffdf5;color:#222;padding:14px;font:13px/1.6 'JetBrains Mono';overflow:auto;border-left:2px dashed #ccc}.money{display:flex;flex-wrap:wrap;gap:6px}.money button{border:0;border-radius:10px;padding:8px 10px;font-weight:800;cursor:pointer;background:#c8f0c8;color:#174}
  .cust{display:flex;align-items:center;gap:12px;color:#fff;font:600 18px Fredoka}.cust .face{font-size:54px;animation:pop .4s}
  @media(max-width:800px){.sg,.cash{grid-template-columns:1fr}}`);

  function nameFor(type, seed) { const r = rng(seed), T = TYPES[type]; return `${T.words[Math.floor(r() * T.words.length)]} ${T.noun[Math.floor(r() * T.noun.length)]}`; }
  function openGen() {
    const o = openOverlay({ title: 'Store generator', color: 'var(--pink)' }); const root = el('div', 'sg'); o.body.appendChild(root);
    const c = cfg || { type: 'Grocery', seed: 7, aisles: 4, cashiers: 2, customers: 10, cur: '₹' }; c.name = c.name || nameFor(c.type, c.seed);
    root.innerHTML = `<div class="f"><label>Kind of store <select id="ty">${Object.keys(TYPES).map(t => `<option ${t === c.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Name <div class="row"><input type="text" id="nm" value="${esc(c.name)}" maxlength="28" style="flex:1"><button class="btn" id="rn">Random</button></div></label>
      <label>Aisles: <b id="av">${c.aisles}</b><input type="range" id="ai" min="2" max="8" value="${c.aisles}"></label><label>Cashiers: <b id="cv">${c.cashiers}</b><input type="range" id="ca" min="1" max="4" value="${c.cashiers}"></label><label>Customers: <b id="uv">${c.customers}</b><input type="range" id="cu" min="0" max="24" value="${c.customers}"></label>
      <label>Currency <select id="cr">${Object.keys(CUR).map(k => `<option ${k === c.cur ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label>Layout seed <input type="number" id="sd" value="${c.seed}"></label>
      <button class="big" id="go" style="font-size:18px">Build my store</button><button class="btn" id="fz">Send store prefab to Fizz Studio Pro</button><p class="muted" style="font-size:13px">The store appears in the Market Hall. Walk to a checkout and press E to work the till!</p></div><div class="pv" id="pv"></div>`;
    const q = s => root.querySelector(s); const read = () => { c.type = q('#ty').value; c.name = q('#nm').value.trim() || nameFor(c.type, c.seed); c.aisles = +q('#ai').value; c.cashiers = +q('#ca').value; c.customers = +q('#cu').value; c.cur = q('#cr').value; c.seed = +q('#sd').value || 1; q('#av').textContent = c.aisles; q('#cv').textContent = c.cashiers; q('#uv').textContent = c.customers; pv(); };
    const pv = () => { const T = TYPES[c.type]; q('#pv').innerHTML = `<h3 style="font-size:30px;color:${T.c}">${esc(c.name)}</h3><p class="muted">${c.aisles} aisles · ${c.cashiers} checkout${c.cashiers > 1 ? 's' : ''} · ${c.customers} shoppers</p><div class="shelf">${T.items.map(([e, n, p]) => `<div class="it"><span>${e}</span><b>${esc(n)}</b><div>${c.cur}${p}</div></div>`).join('')}</div>`; };
    root.querySelectorAll('input,select').forEach(x => x.oninput = read); q('#ty').onchange = () => { c.type = q('#ty').value; q('#nm').value = nameFor(c.type, c.seed); read(); }; q('#rn').onclick = () => { c.seed = Math.floor(Math.random() * 9999); q('#sd').value = c.seed; q('#nm').value = nameFor(c.type, c.seed); read(); };
    q('#go').onclick = () => { read(); cfg = { ...c }; save('store:last', cfg); build(cfg); o.close(); W.teleport(0, 36, Math.PI); toast(`${cfg.name} is open for business!`, TYPES[cfg.type].c, 4000); confetti(80); };
    q('#fz').onclick = () => { read(); saveFile(`${c.name.replace(/[^\w]+/g, '-')}-store.fizzpack.json`, pack([storePrefab({ ...c, color: TYPES[c.type].c }, TYPES[c.type].items)])).then(ok => ok && toast(`Drag the file onto ${FIZZ_NAME}: the store lands in your Backpack`, TYPES[c.type].c, 5000)); };
    pv();
  }
  function build(c) {
    if (grp) { scene.remove(grp); W.removeColliders('store'); W.stations = W.stations.filter(s => s.tag !== 'store'); }
    grp = new THREE.Group(); scene.add(grp); npcs = []; const T = TYPES[c.type], r = rng(c.seed * 977 + hashStr(c.type));
    const x0 = -46, x1 = 46, z0 = 42, z1 = 78; const fl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: patTex('checker', T.c, [12, 5]) })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, .02, (z0 + z1) / 2); fl.receiveShadow = true; grp.add(fl);
    const sign = textMesh(c.name, 2.2, { bg: T.c, size: 90, pad: 34 }); sign.position.set(0, 6.5, z0 - 1); grp.add(sign); popIn(sign, 700);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .5, .5), mat(T.c)); arch.position.set(0, 5, z0 - 1); grp.add(arch);
    // shelves with products
    const prodGeo = new THREE.BoxGeometry(.5, .55, .4); const cols = T.items.map(() => new THREE.Color().setHSL(r(), .7, .55)); const nA = c.aisles, sw = 10, gap = (x1 - x0 - 8) / nA; const aisles = [x0 + 3];
    const inst = new THREE.InstancedMesh(prodGeo, new THREE.MeshStandardMaterial({ roughness: .6 }), nA * 2 * 3 * 22); let k = 0; const d = new THREE.Object3D();
    for (let a = 0; a < nA; a++) { const sx = x0 + 6 + gap * (a + .5); aisles.push(sx + gap / 2); for (const side of [0, 1]) { const zc = side ? 71 : 58; const sh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, sw), mat('#e9edf5')); sh.position.set(sx + (side ? .0 : 0), 1.2, zc); sh.castShadow = sh.receiveShadow = true; grp.add(sh); W.addCollider(sx - .7, zc - sw / 2, sx + .7, zc + sw / 2, 'store');
        for (let lv = 0; lv < 3; lv++) { const pi = Math.floor(r() * T.items.length); for (let j = 0; j < 22; j++) { if (k >= inst.count) break; d.position.set(sx + (j % 2 ? .45 : -.45), .45 + lv * .75, zc - sw / 2 + .6 + Math.floor(j / 2) * 1.08); d.rotation.y = (r() - .5) * .3; d.updateMatrix(); inst.setMatrixAt(k, d.matrix); inst.setColorAt(k, cols[(pi + (j % 3 === 0 ? 1 : 0)) % cols.length]); k++; } } } }
    inst.count = k; inst.castShadow = true; grp.add(inst); popIn(inst, 900);
    // checkouts with cashiers
    const regs = []; for (let i = 0; i < c.cashiers; i++) { const cx = -12 + i * (24 / Math.max(1, c.cashiers - 1 || 1)) - (c.cashiers === 1 ? -12 : 0); const cz = 48; const desk = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 1.4), mat('#2b3040')); desk.position.set(cx, .5, cz); const belt = new THREE.Mesh(new THREE.BoxGeometry(3, .05, 1), mat('#111')); belt.position.set(cx - .3, 1.03, cz); const reg = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, .5), mat(T.c)); reg.position.set(cx + 1.4, 1.3, cz); grp.add(desk, belt, reg); W.addCollider(cx - 2, cz - .7, cx + 2, cz + .7, 'store');
      const h = makeHuman({ apron: T.c }); h.position.set(cx + 1.4, 0, cz + 1.3); h.rotation.y = Math.PI; grp.add(h); const s = W.addStation({ x: cx, z: cz - 2.2, name: `Work checkout ${i + 1}`, radius: 2.2, noKiosk: true, action: () => cashier(c, i) }); s.tag = 'store'; regs.push({ x: cx, z: cz, h, q: [] }); }
    // customers walk only along aisles: front aisle z=50, cross aisle z=64.5, and the aisle columns
    for (let i = 0; i < c.customers; i++) { const h = makeHuman(); const ax = aisles[Math.floor(r() * aisles.length)]; h.position.set(ax, 0, rand2(r, 54, 76)); grp.add(h); const cart = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .8), mat('#c9ccd3', { metalness: .6 })); cart.position.set(0, .7, .6); h.add(cart); npcs.push({ h, st: 'shop', path: [], wait: r() * 4, sp: 1 + r(), reg: null }); }
    grp.userData.aisles = aisles;
    grp.userData.regs = regs;
  }
  const rand2 = (r, a, b) => a + r() * (b - a);
  const nearest = (arr, x) => arr.reduce((b, a) => Math.abs(a - x) < Math.abs(b - x) ? a : b, arr[0]);
  W.updaters.push((dt, t) => { if (!grp || W.player.pos.z < 20) return; const regs = grp.userData.regs, AX = grp.userData.aisles;
    for (const n of npcs) { const p = n.h.position;
      if (!n.path.length) { n.wait -= dt; animHuman(n.h, t, 0); if (n.wait > 0) continue; const ax = nearest(AX, p.x);
        if (n.st === 'shop') { if (Math.random() < .3 && regs.length) { n.st = 'queue'; n.reg = regs[Math.floor(Math.random() * regs.length)]; n.reg.q.push(n); const qi = n.reg.q.length - 1; n.path = [[ax, 64.5], [nearest(AX, n.reg.x), 64.5], [nearest(AX, n.reg.x), 51.5], [n.reg.x - 2.5 - qi * 1.1, 51.5]]; }
          else { const nx = AX[Math.floor(Math.random() * AX.length)]; n.path = [[ax, 64.5], [nx, 64.5], [nx, Math.random() < .5 ? rand2(Math.random, 54, 62) : rand2(Math.random, 67, 76)]]; n.wait = 1 + Math.random() * 3; } }
        else if (n.st === 'queue') { const qi = n.reg.q.indexOf(n); if (qi === 0) { n.st = 'pay'; n.wait = 3; } else { n.path = [[n.reg.x - 2.5 - qi * 1.1, 51.5]]; n.wait = .5; } }
        else if (n.st === 'pay') { n.reg.q.shift(); n.st = 'exit'; n.path = [[n.reg.x - 2.5, 44]]; }
        else if (n.st === 'exit') { n.st = 'shop'; const bx = AX[Math.floor(Math.random() * AX.length)]; p.set(bx, 0, 77); n.path = [[bx, 72]]; }
        continue; }
      const [tx, tz] = n.path[0], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d < .15) { n.path.shift(); continue; }
      const sp = n.sp * dt; p.x += dx / d * Math.min(sp, d); p.z += dz / d * Math.min(sp, d); n.h.rotation.y = Math.atan2(dx, dz); animHuman(n.h, t + n.sp, 1); }
    for (const rg of regs) animHuman(rg.h, t, 0, Math.sin(t * 2 + rg.x) > .9); });
  if (cfg) build(cfg);

  function cashier(c, idx) {
    const T = TYPES[c.type], den = CUR[c.cur]; const o = openOverlay({ title: `${c.name} · checkout ${idx + 1}`, color: T.c }); const root = el('div', 'cash'); o.body.appendChild(root);
    const st = load('store:cashier', { served: 0, earned: 0, streak: 0 }); let cust, scanned, given;
    const faces = ['🧑', '👩', '👨‍🦰', '👵', '🧔', '👧', '🧑‍🚀', '🤖', '🦸', '🧙'];
    function next() { const n = 2 + Math.floor(Math.random() * 5); cust = { face: faces[Math.floor(Math.random() * faces.length)], items: Array.from({ length: n }, () => T.items[Math.floor(Math.random() * T.items.length)]) }; scanned = new Set(); given = []; cust.total = cust.items.reduce((s, x) => s + x[2], 0); const bills = den.filter(b => b >= 10); cust.pay = bills.find(b => b >= cust.total && b !== cust.total) || Math.ceil(cust.total / 100) * 100 + (Math.random() < .5 ? 0 : 50); if (cust.pay === cust.total) cust.pay += 50; render(); beep(660, .1, 'triangle', .2); }
    function render() { const all = scanned.size === cust.items.length, gsum = given.reduce((a, b) => a + b, 0), change = cust.pay - cust.total;
      root.innerHTML = `<div class="belt"><div class="cust"><span class="face">${cust.face}</span><span>${all ? `"Here's ${c.cur}${cust.pay}."` : '"Hi! Just these please."'}</span></div><div class="items">${cust.items.map((it, i) => `<button class="bi ${scanned.has(i) ? 'done' : ''}" data-i="${i}"><span>${it[0]}</span>${esc(it[1])}<small>${c.cur}${it[2]}</small></button>`).join('')}</div>
        ${all ? `<div style="background:var(--panel);border-radius:16px;padding:14px;display:grid;gap:8px"><b style="font:600 18px Fredoka">Customer paid ${c.cur}${cust.pay}. Give the right change (total ${c.cur}${cust.total}).</b><div class="money">${den.filter(d => d < cust.pay).map(d => `<button data-d="${d}">${c.cur}${d}</button>`).join('')}</div><div>You are giving: <b>${c.cur}${gsum}</b> ${given.length ? `<button class="chip" id="undo">Undo</button>` : ''}</div><div class="row"><button class="btn m" id="give">Hand over change</button><button class="btn" id="hint">Hint</button></div></div>` : '<p style="color:#fff;font-weight:700">Click each item to scan it.</p>'}</div>
        <div class="rcpt"><b>${esc(c.name.toUpperCase())}</b><br>Checkout ${idx + 1}<br>------------------------<br>${cust.items.map((it, i) => scanned.has(i) ? `${it[1].padEnd(16).slice(0, 16)} ${c.cur}${it[2]}` : '').filter(Boolean).join('<br>')}<br>------------------------<br>TOTAL ${c.cur}${[...scanned].reduce((s, i) => s + cust.items[i][2], 0)}<br><br>Served today: ${st.served}<br>Streak: ${st.streak}<br>Earned: ${c.cur}${st.earned}</div>`;
      root.querySelectorAll('.bi').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (scanned.has(i)) return; scanned.add(i); beep(1800, .06, 'square', .12); render(); });
      root.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { given.push(+b.dataset.d); sfx.click(); render(); }); const u = root.querySelector('#undo'); if (u) u.onclick = () => { given.pop(); render(); };
      const h = root.querySelector('#hint'); if (h) h.onclick = () => toast(`${c.cur}${cust.pay} − ${c.cur}${cust.total} = ${c.cur}${change}`, T.c);
      const g = root.querySelector('#give'); if (g) g.onclick = () => { if (gsum === change) { st.served++; st.streak++; st.earned += cust.total; save('store:cashier', st); sfx.coin(); toast(`Perfect change! ${st.streak > 2 ? 'Streak ' + st.streak + '!' : ''}`, T.c); if (st.streak % 5 === 0) confetti(60); next(); } else { st.streak = 0; save('store:cashier', st); sfx.bad(); toast(gsum > change ? 'Too much change — the customer is delighted, the manager is not.' : 'Not enough change! Count again.', 'var(--coral)'); } }; }
    next();
  }
}
