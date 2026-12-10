// Kitchen: a cooking simulator — chop, fry, boil, bake, blend, plate and serve orders
import { THREE, el, esc, css, toast, confetti, sfx, noise, beep, load, save, openOverlay, saveFile, makeHuman, animHuman, mat, textMesh } from './core.js';
import { kitchenPrefab, pack, FIZZ_NAME } from './fizzprefab.js';
const kitchenItem = stats => kitchenPrefab(RECIPES.map(([n, e, parts, p]) => ({ name: n, icon: e, price: p, steps: parts.map(([i, c, ck]) => `${c ? 'chopped ' : ''}${ck ? ck + ' ' : ''}${ING[i][1].toLowerCase()}`) })), Object.entries(ING).map(([k, [e, nm]]) => [k, e, nm]), stats);

const ING = { bun: ['🍞', 'Bun'], patty: ['🥩', 'Patty', 'pan'], lettuce: ['🥬', 'Lettuce', 'chop'], tomato: ['🍅', 'Tomato', 'chop'], cheese: ['🧀', 'Cheese'], cucumber: ['🥒', 'Cucumber', 'chop'], pasta: ['🍝', 'Pasta', 'pot'], sauce: ['🥫', 'Tomato sauce'], egg: ['🥚', 'Egg', 'pan'],
  potato: ['🥔', 'Potato', 'chop,pan'], dough: ['🫓', 'Pizza dough', 'oven'], mushroom: ['🍄', 'Mushroom', 'chop'], rice: ['🍚', 'Rice', 'pot'], fish: ['🐟', 'Fish', 'chop'], seaweed: ['🌿', 'Seaweed'], tortilla: ['🌮', 'Tortilla'], meat: ['🍖', 'Mince', 'pan'], batter: ['🥣', 'Pancake batter', 'pan'], syrup: ['🍯', 'Syrup'],
  bread: ['🍞', 'Bread', 'oven'], butter: ['🧈', 'Butter'], banana: ['🍌', 'Banana', 'blend'], strawberry: ['🍓', 'Strawberry', 'blend'], carrot: ['🥕', 'Carrot', 'chop,pot'], onion: ['🧅', 'Onion', 'chop,pot'] };
const RECIPES = [
  ['Burger', '🍔', [['bun'], ['patty', 0, 'cooked'], ['lettuce', 1], ['tomato', 1], ['cheese']], 12], ['Garden salad', '🥗', [['lettuce', 1], ['tomato', 1], ['cucumber', 1]], 8], ['Pasta pomodoro', '🍝', [['pasta', 0, 'boiled'], ['sauce']], 9],
  ['Fried egg', '🍳', [['egg', 0, 'cooked']], 5], ['Fries', '🍟', [['potato', 1, 'cooked']], 7], ['Mushroom pizza', '🍕', [['dough', 0, 'baked'], ['sauce'], ['cheese'], ['mushroom', 1]], 14], ['Sushi roll', '🍣', [['rice', 0, 'boiled'], ['fish', 1], ['seaweed']], 13],
  ['Taco', '🌮', [['tortilla'], ['meat', 0, 'cooked'], ['lettuce', 1], ['cheese']], 11], ['Pancakes', '🥞', [['batter', 0, 'cooked'], ['syrup']], 8], ['Buttered toast', '🍞', [['bread', 0, 'baked'], ['butter']], 5], ['Berry smoothie', '🥤', [['banana', 0, 'blended'], ['strawberry', 0, 'blended']], 9], ['Veggie soup', '🍲', [['carrot', 1, 'boiled'], ['onion', 1, 'boiled']], 10],
];
const COOK = { pan: ['cooked', 6], pot: ['boiled', 7], oven: ['baked', 8], blend: ['blended', 2.5] };
const label = it => `${it.burnt ? 'burnt ' : ''}${it.chopped ? 'chopped ' : ''}${it.cook && it.cook !== 'raw' && !it.burnt ? it.cook + ' ' : ''}${ING[it.ing][1].toLowerCase()}`;

export async function init(W) {
  const Z = W.zone('kitchen'), scene = W.scene, cx = (Z.x0 + Z.x1) / 2, cz = (Z.z0 + Z.z1) / 2;
  // 3D: counters, stoves with steam, fridge, chefs
  const steamG = new THREE.SphereGeometry(.15, 8, 6), steamM = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .5 }); const steam = [];
  for (let i = 0; i < 4; i++) { const x = Z.x0 + 10 + i * 12, z = Z.z0 + 4; const counter = new THREE.Mesh(new THREE.BoxGeometry(9, 1, 3), mat('#e9edf5')); counter.position.set(x, .5, z); const top = new THREE.Mesh(new THREE.BoxGeometry(9.2, .12, 3.2), mat('#2b3040')); top.position.set(x, 1.06, z); scene.add(counter, top); W.addCollider(x - 4.6, z - 1.6, x + 4.6, z + 1.6, 'counter');
    for (const k of [-2.5, 2.5]) { const pan = new THREE.Mesh(new THREE.CylinderGeometry(.6, .5, .18, 20), mat('#333', { metalness: .6 })); pan.position.set(x + k, 1.22, z); const hnd = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .1), mat('#222')); hnd.position.set(x + k + .9, 1.25, z); scene.add(pan, hnd); for (let s = 0; s < 5; s++) { const m = new THREE.Mesh(steamG, steamM); scene.add(m); steam.push({ m, x: x + k, z, t: Math.random() }); } } }
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 2), mat('#bfe9ff')); fridge.position.set(Z.x1 - 3, 2.5, cz + 10); scene.add(fridge); W.addCollider(Z.x1 - 4.5, cz + 9, Z.x1 - 1.5, cz + 11, 'fridge');
  const chefs = []; for (let i = 0; i < 3; i++) { const h = makeHuman({ shirt: '#ffffff', hat: '#ffffff', apron: '#ff8a1f' }); h.position.set(Z.x0 + 10 + i * 14, 0, Z.z0 + 7); h.rotation.y = Math.PI; scene.add(h); chefs.push(h); }
  const menu = textMesh('TODAY: ' + RECIPES.map(r => r[0]).slice(0, 6).join(' · '), 1, { bg: '#ff8a1f', size: 48 }); menu.position.set(cx, 4.5, Z.z0 + .4); scene.add(menu);
  W.updaters.push((dt, t) => { if (W.player.pos.x < 50) return; for (const s of steam) { s.t += dt * .5; if (s.t > 1) s.t = 0; s.m.position.set(s.x + Math.sin(s.t * 6 + s.z) * .2, 1.4 + s.t * 2, s.z); s.m.scale.setScalar(.5 + s.t * 1.5); } chefs.forEach((c, i) => { c.position.x = Z.x0 + 10 + i * 14 + Math.sin(t * .5 + i) * 3; animHuman(c, t + i, .6, Math.sin(t + i) > .8); }); });
  W.fizzExports.kitchen = () => kitchenItem(load('kitchen:stats', null));
  W.addStation({ x: cx - 5, z: cz, name: 'Cooking simulator', color: '#ff8a1f', action: () => openKitchen() });
  W.addStation({ x: cx + 5, z: cz, name: 'Cooking simulator', color: '#ff5a3c', action: () => openKitchen() });

  css('kit', `.kt{display:grid;grid-template-columns:minmax(0,1fr) 280px;width:100%;min-height:0;background:repeating-linear-gradient(45deg,#fff6ea 0 20px,#ffefd9 20px 40px)}
  :root[data-theme=dark] .kt{background:#1f1a14}.kt .main{display:flex;flex-direction:column;gap:10px;padding:12px;overflow:auto}
  .orders{display:flex;gap:10px;flex-wrap:wrap;min-height:120px}.ord{background:var(--panel);border-radius:16px;padding:10px 12px;width:200px;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.1);animation:pop .4s;position:relative}.ord h4{margin:0;font:600 16px Fredoka}.ord .pb{height:6px;border-radius:5px;background:#eee;margin-top:6px;overflow:hidden}.ord .pb i{display:block;height:100%;background:var(--mint)}.ord .need{font-size:12px;color:var(--mute)}
  .stations{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.stn{background:var(--panel);border-radius:18px;padding:10px;min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;border:3px solid transparent;transition:transform .12s;position:relative;text-align:center}
  .stn:hover{transform:translateY(-2px);border-color:var(--orange)}.stn .em{font-size:40px;line-height:1}.stn .lb{font:600 14px Fredoka}.stn .st{font-size:12px;color:var(--mute)}.stn .ring{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%}
  .stn.hot .em{animation:jig .15s infinite alternate}@keyframes jig{to{transform:translateY(-2px) rotate(3deg)}}
  .pantry{display:flex;flex-wrap:wrap;gap:6px}.pan-i{border:0;border-radius:12px;background:var(--panel);padding:6px 8px;cursor:pointer;font-weight:700;font-size:12px;display:flex;align-items:center;gap:4px}.pan-i span{font-size:22px}
  .side{border-left:2px solid var(--line);background:var(--panel);padding:12px;overflow:auto;display:grid;gap:10px;align-content:start}.hand{font:600 18px Fredoka;background:var(--panel2);border-radius:14px;padding:10px;text-align:center}
  @media(max-width:800px){.kt{grid-template-columns:1fr}.side{border:0}}`);

  const stats = load('kitchen:stats', { coins: 0, served: 0, best: 0 });
  function openKitchen() {
    const o = openOverlay({ title: 'Cooking simulator', color: 'var(--orange)', onClose: () => { clearInterval(iv); stopSizzle(); save('kitchen:stats', stats); } });
    o.tools.innerHTML = `<span class="btn" id="coins">Coins 0</span><button class="btn" id="fz">Send kitchen prefab to Fizz Studio Pro</button>`;
    const root = el('div', 'kt'); o.body.appendChild(root);
    const S = { hand: null, plate: [], orders: [], st: { board: null, pan1: null, pan2: null, pot: null, oven: null, blend: null }, chops: 0, t: 0, combo: 0 };
    root.innerHTML = `<div class="main"><div class="orders" id="ords"></div><div class="stations" id="stns"></div><b style="font:600 16px Fredoka">Pantry</b><div class="pantry" id="pantry">${Object.entries(ING).map(([k, [e, n]]) => `<button class="pan-i" data-i="${k}"><span>${e}</span>${esc(n)}</button>`).join('')}</div></div>
      <div class="side"><div class="hand" id="hand">Hands empty</div><div class="stn" id="plate" style="min-height:150px"><div class="em">🍽️</div><div class="lb">Plate</div><div class="st" id="plst">empty</div></div><div class="row"><button class="btn" id="trash">Bin it</button><button class="btn" id="clearp">Clear plate</button></div><div id="book"></div></div>`;
    const STN = [['board', '🔪', 'Chopping board'], ['pan1', '🍳', 'Frying pan'], ['pan2', '🍳', 'Frying pan'], ['pot', '🍲', 'Boiling pot'], ['oven', '🔥', 'Oven'], ['blend', '🌀', 'Blender']];
    const kind = k => k.startsWith('pan') ? 'pan' : k;
    root.querySelector('#pantry').onpointerdown = e => { const b = e.target.closest('.pan-i'); if (!b) return; if (S.hand) { toast('Your hands are full! Put it somewhere first.', 'var(--coral)'); return; } S.hand = { ing: b.dataset.i, chopped: false, cook: 'raw', prog: 0 }; sfx.click(); render(); };
    root.querySelector('#stns').onpointerdown = e => { const b = e.target.closest('.stn'); if (!b) return; const k = b.dataset.k, cur = S.st[k];
      if (k === 'board' && cur && !S.hand) { const can = (ING[cur.ing][2] || '').includes('chop'); if (can && !cur.chopped) { S.chops++; noise(.08, .25, 2000); if (S.chops >= 5) { cur.chopped = true; S.chops = 0; sfx.pop(); } render(); return; } }
      if (S.hand && !cur) { const it = S.hand; const ok = k === 'board' || (ING[it.ing][2] || '').includes(kind(k)) || (kind(k) === 'pot' && it.chopped && (ING[it.ing][2] || '').includes('pot')); if (!ok) { toast(`${ING[it.ing][1]} doesn't go in the ${b.querySelector('.lb').textContent.toLowerCase()}`, 'var(--coral)'); sfx.bad(); return; } if (it.ing === 'potato' && kind(k) === 'pan' && !it.chopped) { toast('Chop the potato first to make fries!', 'var(--coral)'); return; } if ((it.ing === 'carrot' || it.ing === 'onion') && kind(k) === 'pot' && !it.chopped) { toast('Chop it before it goes in the soup pot.', 'var(--coral)'); return; } S.st[k] = it; S.hand = null; S.chops = 0; sfx.click(); }
      else if (!S.hand && cur) { S.hand = cur; S.st[k] = null; sfx.click(); } render(); };
    root.querySelector('#plate').onpointerdown = () => { if (!S.hand) return; S.plate.push(S.hand); S.hand = null; sfx.pop(); render(); };
    root.querySelector('#trash').onclick = () => { S.hand = null; render(); noise(.2, .1, 300); }; root.querySelector('#clearp').onclick = () => { S.plate = []; render(); };
    root.querySelector('#ords').onpointerdown = e => { const c = e.target.closest('.ord'); if (!c) return; serve(+c.dataset.i); };
    o.tools.querySelector('#fz').onclick = () => saveFile('sparkhaus-kitchen.fizzpack.json', pack([kitchenItem(stats)])).then(ok => ok && toast(`Drag the file onto ${FIZZ_NAME}: the kitchen lands in your Backpack`, '#ff8a1f', 5000));
    function matches(r) { const need = r[2].map(([i, c, ck]) => `${i}|${c ? 1 : 0}|${ck || 'raw'}`).sort(), have = S.plate.map(it => `${it.ing}|${it.chopped ? 1 : 0}|${it.burnt ? 'burnt' : it.cook}`).sort(); return need.join() === have.join(); }
    function serve(i) { const ord = S.orders[i]; if (!ord) return; if (!S.plate.length) { toast('Put food on the plate first, then click the order.', 'var(--sun)'); return; }
      if (matches(ord.r)) { const tip = Math.round(ord.left / ord.max * 5); stats.coins += ord.r[3] + tip; stats.served++; S.combo++; S.orders.splice(i, 1); S.plate = []; sfx.coin(); toast(`${ord.r[1]} served! +${ord.r[3]} coins, tip ${tip}${S.combo > 2 ? ' · combo ×' + S.combo : ''}`, '#ff8a1f'); if (stats.served % 5 === 0) confetti(70); }
      else { sfx.bad(); toast(`${ord.who}: "That's not what I ordered!"`, 'var(--coral)'); S.combo = 0; } render(); }
    const WHO = ['Robo-Rita', 'Grandpa Joe', 'Captain Zip', 'Mia', 'Prof. Bean', 'Sparky', 'Lulu', 'Dr. Crumb', 'Ava', 'Rohan'];
    function newOrder() { const r = RECIPES[Math.floor(Math.random() * RECIPES.length)]; const max = 70 + r[2].length * 12; S.orders.push({ r, left: max, max, who: WHO[Math.floor(Math.random() * WHO.length)] }); beep(880, .1, 'triangle', .2); }
    function render() {
      root.querySelector('#ords').innerHTML = S.orders.map((o2, i) => `<div class="ord" data-i="${i}"><h4>${o2.r[1]} ${esc(o2.r[0])}</h4><div class="need">${esc(o2.who)} wants: ${o2.r[2].map(([ing, c, ck]) => ING[ing][0] + (c ? ' chopped' : '') + (ck ? ' ' + ck : '')).join(', ')}</div><div class="pb"><i style="width:${o2.left / o2.max * 100}%;background:${o2.left / o2.max < .3 ? 'var(--coral)' : 'var(--mint)'}"></i></div></div>`).join('') || '<p class="muted">Waiting for customers…</p>';
      root.querySelector('#stns').innerHTML = STN.map(([k, e, n]) => { const it = S.st[k]; const p = it && it.prog ? Math.min(1, it.prog / 1.8) : 0; return `<div class="stn ${it && kind(k) !== 'board' && !it.burnt ? 'hot' : ''}" data-k="${k}"><div class="em">${it ? ING[it.ing][0] : e}</div><div class="lb">${n}</div><div class="st">${it ? esc(label(it)) + (k === 'board' && !it.chopped && (ING[it.ing][2] || '').includes('chop') ? ` · click to chop (${S.chops}/5)` : '') : 'empty'}</div>${it && kind(k) !== 'board' ? `<div class="ring" style="background:conic-gradient(${it.burnt ? '#333' : p > .55 ? '#1fc497' : '#ffbf1f'} ${p * 360}deg,#eee 0)"></div>` : ''}</div>`; }).join('');
      root.querySelector('#hand').innerHTML = S.hand ? `Holding: ${ING[S.hand.ing][0]} ${esc(label(S.hand))}` : 'Hands empty — pick something from the pantry';
      root.querySelector('#plst').innerHTML = S.plate.length ? S.plate.map(it => `${ING[it.ing][0]} ${esc(label(it))}`).join('<br>') : 'empty — click to place what you hold';
      o.tools.querySelector('#coins').textContent = `Coins ${stats.coins} · served ${stats.served}`;
      root.querySelector('#book').innerHTML = `<b style="font:600 15px Fredoka">Recipe book</b>` + RECIPES.map(r => `<div style="font-size:12px;margin-top:4px"><b>${r[1]} ${esc(r[0])}</b>: ${r[2].map(([i, c, ck]) => (c ? 'chopped ' : '') + (ck ? ck + ' ' : '') + ING[i][1].toLowerCase()).join(' + ')}</div>`).join(''); }
    let sizzle = null; function stopSizzle() { if (sizzle) { clearInterval(sizzle); sizzle = null; } }
    const iv = setInterval(() => { S.t += .25; let hot = false;
      for (const [k, it] of Object.entries(S.st)) { if (!it || k === 'board') continue; const [res, secs] = COOK[kind(k)]; it.prog += .25 / secs; hot = true; if (it.prog >= 1 && it.cook === 'raw') { it.cook = res; sfx.ok(); } if (it.prog >= 1.8 && !it.burnt && kind(k) !== 'blend') { it.burnt = true; sfx.bad(); toast(`Oh no, the ${ING[it.ing][1].toLowerCase()} burnt!`, '#333'); } }
      if (hot && !sizzle) sizzle = setInterval(() => noise(.25, .04, 3000), 600); if (!hot) stopSizzle();
      for (const ord of S.orders) ord.left -= .25; const gone = S.orders.filter(x => x.left <= 0); if (gone.length) { S.orders = S.orders.filter(x => x.left > 0); toast(`${gone[0].who} got tired of waiting and left.`, 'var(--coral)'); S.combo = 0; }
      if (S.orders.length < 3 && (S.orders.length === 0 || Math.random() < .02)) newOrder(); render(); }, 250);
    newOrder(); render();
  }
}
