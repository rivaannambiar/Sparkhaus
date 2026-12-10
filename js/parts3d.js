// 3D Parts Studio: Tinkercad-style 3D designer for electronics, enclosures and parts (units: mm)
import { THREE, el, esc, css, toast, sfx, load, save, openOverlay, saveFile, popIn } from './core.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { buildModel, MODEL_LIST } from './models.js';

const SHAPES = {
  box: { name: 'Box', p: { w: 20, d: 20, h: 20 }, g: p => new THREE.BoxGeometry(p.w, p.h, p.d) },
  cylinder: { name: 'Cylinder', p: { r: 10, h: 20 }, g: p => new THREE.CylinderGeometry(p.r, p.r, p.h, 40) },
  sphere: { name: 'Sphere', p: { r: 10 }, g: p => new THREE.SphereGeometry(p.r, 32, 20) },
  cone: { name: 'Cone', p: { r: 10, h: 20 }, g: p => new THREE.ConeGeometry(p.r, p.h, 36) },
  pyramid: { name: 'Pyramid', p: { r: 14, h: 20 }, g: p => new THREE.ConeGeometry(p.r, p.h, 4) },
  wedge: { name: 'Wedge', p: { w: 20, d: 20, h: 20 }, g: p => { const s = new THREE.Shape(); s.moveTo(-p.w / 2, 0); s.lineTo(p.w / 2, 0); s.lineTo(-p.w / 2, p.h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: p.d, bevelEnabled: false }); g.translate(0, -p.h / 2, -p.d / 2); return g; } },
  torus: { name: 'Torus', p: { r: 12, t: 4 }, g: p => new THREE.TorusGeometry(p.r, p.t, 20, 48).rotateX(Math.PI / 2) },
  tube: { name: 'Tube', p: { r: 10, t: 2, h: 20 }, g: p => { const s = new THREE.Shape(); s.absarc(0, 0, p.r, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, p.r - p.t, 0, Math.PI * 2, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: p.h, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, -p.h / 2, 0); } },
  half: { name: 'Half sphere', p: { r: 12 }, g: p => new THREE.SphereGeometry(p.r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -p.r / 2, 0) },
  star: { name: 'Star', p: { r: 14, h: 6 }, g: p => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? p.r * .45 : p.r; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, r); } return new THREE.ExtrudeGeometry(s, { depth: p.h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -p.h / 2, 0); } },
  heart: { name: 'Heart', p: { s: 1, h: 6 }, g: p => { const s = new THREE.Shape(); s.moveTo(0, -8); s.bezierCurveTo(-14, 2, -8, 14, 0, 6); s.bezierCurveTo(8, 14, 14, 2, 0, -8); return new THREE.ExtrudeGeometry(s, { depth: p.h, bevelEnabled: true, bevelSize: 1, bevelThickness: 1 }).scale(p.s, p.s, 1).rotateX(-Math.PI / 2).translate(0, -p.h / 2, 0); } },
  // electronics-specific enclosure parts
  enclosure: { name: 'Project box (open top)', p: { w: 80, d: 60, h: 30, t: 2 }, g: p => { const parts = [[p.w, p.t, p.d, 0, -p.h / 2 + p.t / 2, 0], [p.w, p.h, p.t, 0, 0, -p.d / 2 + p.t / 2], [p.w, p.h, p.t, 0, 0, p.d / 2 - p.t / 2], [p.t, p.h, p.d, -p.w / 2 + p.t / 2, 0, 0], [p.t, p.h, p.d, p.w / 2 - p.t / 2, 0, 0]].map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)); return merge(parts); } },
  lid: { name: 'Box lid with vents', p: { w: 80, d: 60, t: 2 }, g: p => plate(p.w, p.d, p.t, Array.from({ length: 5 }, (_, i) => ['slot', -p.w / 4 + i * p.w / 8, 0, 3, p.d * .5])) },
  plate: { name: 'Plate with hole', p: { w: 40, d: 40, t: 3, hole: 10 }, g: p => plate(p.w, p.d, p.t, [['c', 0, 0, p.hole / 2]]) },
  usface: { name: 'Ultrasonic face plate', p: { w: 54, d: 26, t: 2 }, g: p => plate(p.w, p.d, p.t, [['c', -13, 0, 8.4], ['c', 13, 0, 8.4]]) },
  servomount: { name: 'Servo mount', p: { w: 40, d: 20, t: 3 }, g: p => plate(p.w, p.d, p.t, [['r', 0, 0, 23.5, 12.5], ['c', -14, 0, 1.2], ['c', 14, 0, 1.2]]) },
  standoff: { name: 'PCB standoff', p: { r: 3, h: 8 }, g: p => SHAPES.tube.g({ r: p.r, t: p.r - 1.4, h: p.h }) },
  unoplate: { name: 'Arduino base plate', p: { t: 3 }, g: p => plate(74, 60, p.t, [['c', -20.3, 25.4, 1.6], ['c', 32.4, 23.9, 1.6], ['c', -19, -22.9, 1.6], ['c', 32.4, -4.1, 1.6]]) },
};
function plate(w, d, t, holes) { const s = new THREE.Shape(); s.moveTo(-w / 2, -d / 2); s.lineTo(w / 2, -d / 2); s.lineTo(w / 2, d / 2); s.lineTo(-w / 2, d / 2); s.closePath();
  for (const [k, x, y, a, b] of holes) { const h = new THREE.Path(); if (k === 'c') h.absarc(x, y, a, 0, Math.PI * 2, true); else { const hw = (k === 'slot' ? a : a) / 2, hh = b / 2; h.moveTo(x - hw, y - hh); h.lineTo(x - hw, y + hh); h.lineTo(x + hw, y + hh); h.lineTo(x + hw, y - hh); h.closePath(); } s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2).translate(0, -t / 2, 0); }
function merge(geos) { let n = 0; geos.forEach(g => n += (g.index ? g.index.count : g.attributes.position.count)); const pos = [], nor = []; for (const g0 of geos) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return m; }
// tiny ZIP (store) so the STL downloads inside an allowed .zip
function crc32(u) { let c, crc = -1; for (let i = 0; i < u.length; i++) { c = (crc ^ u[i]) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ -1) >>> 0; }
function zipOne(name, data) { const nm = new TextEncoder().encode(name), crc = crc32(data), L = 30 + nm.length, C = 46 + nm.length; const out = new Uint8Array(L + data.length + C + 22), v = new DataView(out.buffer);
  v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, data.length, true); v.setUint16(26, nm.length, true); out.set(nm, 30); out.set(data, L);
  const c = L + data.length; v.setUint32(c, 0x02014b50, true); v.setUint16(c + 4, 20, true); v.setUint16(c + 6, 20, true); v.setUint32(c + 16, crc, true); v.setUint32(c + 20, data.length, true); v.setUint32(c + 24, data.length, true); v.setUint16(c + 28, nm.length, true); out.set(nm, c + 46);
  const e = c + C; v.setUint32(e, 0x06054b50, true); v.setUint16(e + 8, 1, true); v.setUint16(e + 10, 1, true); v.setUint32(e + 12, C, true); v.setUint32(e + 16, c, true); return out; }

export function open(W, getCircuit) {
  css('p3d', `.p3{display:grid;grid-template-columns:210px minmax(0,1fr) 240px;width:100%;min-height:0}.p3 .side{overflow:auto;padding:10px;display:flex;flex-direction:column;gap:6px;border-right:2px solid var(--line)}.p3 .side.r{border:0;border-left:2px solid var(--line)}
  .p3 h4{margin:8px 0 2px;font:600 13px Fredoka;color:var(--mute)}.p3b{border:0;border-radius:10px;padding:7px 10px;text-align:left;font-weight:700;font-size:13px;background:var(--panel2);cursor:pointer}.p3b:hover{background:var(--sky);color:#fff}
  .p3v{position:relative;min-height:0}.p3v canvas{position:absolute;inset:0;width:100%;height:100%}.p3 label{display:grid;grid-template-columns:70px 1fr;align-items:center;gap:6px;font-size:13px;font-weight:700}.p3 label input{padding:5px 8px;font-size:14px}
  @media(max-width:900px){.p3{grid-template-columns:minmax(0,1fr);grid-template-rows:130px minmax(280px,1fr) auto}.p3 .side{flex-direction:row;flex-wrap:wrap;border:0}}`);
  const o = openOverlay({ title: '3D Parts Studio · design enclosures and parts (mm)', color: 'var(--mint)' });
  o.tools.innerHTML = `<button class="btn on" data-m="translate">Move</button><button class="btn" data-m="rotate">Rotate</button><button class="btn" data-m="scale">Scale</button><button class="btn" data-a="snap">Snap: on</button><button class="btn" data-a="circuit">Import my circuit</button><button class="btn" data-a="stl">Export STL</button><button class="btn" data-a="clear">Clear</button>`;
  const root = el('div', 'p3'); o.body.appendChild(root);
  root.innerHTML = `<div class="side"><h4>Basic shapes</h4>${['box', 'cylinder', 'sphere', 'cone', 'pyramid', 'wedge', 'torus', 'tube', 'half', 'star', 'heart'].map(k => `<button class="p3b" data-s="${k}">${SHAPES[k].name}</button>`).join('')}
    <h4>Enclosure parts</h4>${['enclosure', 'lid', 'plate', 'usface', 'servomount', 'standoff', 'unoplate'].map(k => `<button class="p3b" data-s="${k}">${SHAPES[k].name}</button>`).join('')}
    <h4>Electronics</h4>${MODEL_LIST.map(([k, n]) => `<button class="p3b" data-e="${k}">${n}</button>`).join('')}</div>
    <div class="p3v" id="p3v"></div><div class="side r" id="p3i"></div>`;
  const host = root.querySelector('#p3v'); const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); host.appendChild(r.domElement); r.shadowMap.enabled = true;
  const sc = new THREE.Scene(); sc.background = new THREE.Color('#e9f6ff'); const cam = new THREE.PerspectiveCamera(45, 1, 1, 5000); cam.position.set(160, 150, 200);
  sc.add(new THREE.HemisphereLight('#fff', '#99a', 1.2)); const dl = new THREE.DirectionalLight('#fff', 1.4); dl.position.set(100, 200, 80); dl.castShadow = true; Object.assign(dl.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150 }); sc.add(dl);
  const grid = new THREE.GridHelper(200, 20, '#2ea7ff', '#a9cbe4'); sc.add(grid); const plane = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#d8ecfb' })); plane.rotation.x = -Math.PI / 2; plane.position.y = -.05; plane.receiveShadow = true; sc.add(plane);
  const objs = new THREE.Group(); sc.add(objs);
  const orbit = new OrbitControls(cam, r.domElement); orbit.target.set(0, 10, 0); orbit.enableDamping = true;
  const tc = new TransformControls(cam, r.domElement); tc.setTranslationSnap(1); tc.setRotationSnap(THREE.MathUtils.degToRad(15)); tc.setScaleSnap(.1); sc.add(tc);
  tc.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (!e.value) persist(); }); tc.addEventListener('objectChange', () => inspect());
  let sel = null;
  function make(rec) { let m; if (rec.e) { m = buildModel(rec.e); } else { const S = SHAPES[rec.s]; m = new THREE.Mesh(S.g({ ...S.p, ...(rec.p || {}) }), new THREE.MeshStandardMaterial({ color: rec.c || '#ff5a3c', roughness: .5, metalness: .05 })); m.castShadow = m.receiveShadow = true; }
    m.userData.rec = rec; m.position.fromArray(rec.pos || [0, 0, 0]); m.rotation.set(...(rec.rot || [0, 0, 0])); m.scale.fromArray(rec.sc || [1, 1, 1]); objs.add(m); if (!rec.pos) dropToFloor(m); return m; }
  function dropToFloor(m) { m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); m.position.y -= b.min.y; }
  function select(m) { sel = m; if (m) tc.attach(m); else tc.detach(); inspect(); }
  function persist() { save('p3d:scene', objs.children.map(m => ({ ...m.userData.rec, pos: m.position.toArray(), rot: [m.rotation.x, m.rotation.y, m.rotation.z], sc: m.scale.toArray() }))); }
  function inspect() { const box = root.querySelector('#p3i'); if (!sel) { box.innerHTML = `<h4>Selection</h4><p class="muted" style="font-size:13px">Add a shape or part, then click it to move, rotate or scale it with the handles. Drag empty space to orbit, scroll to zoom.</p><p class="muted" style="font-size:13px">Tip: the ultrasonic face plate and Arduino base plate already have the right hole spacing for real parts.</p><p class="muted" style="font-size:13px">${objs.children.length} objects in the scene.</p>`; return; }
    const rec = sel.userData.rec; const S = rec.s && SHAPES[rec.s];
    box.innerHTML = `<h4>${esc(S ? S.name : MODEL_LIST.find(x => x[0] === rec.e)[1])}</h4>${['x', 'y', 'z'].map((a, i) => `<label>${a.toUpperCase()} (mm)<input type="number" data-pos="${i}" value="${sel.position.getComponent(i).toFixed(1)}"></label>`).join('')}<label>Turn (°)<input type="number" id="ry" value="${Math.round(THREE.MathUtils.radToDeg(sel.rotation.y))}"></label>
      ${S ? Object.keys(S.p).map(k => `<label>${{ w: 'Width', d: 'Depth', h: 'Height', r: 'Radius', t: 'Wall/thick', hole: 'Hole ⌀', s: 'Size' }[k] || k}<input type="number" data-p="${k}" value="${(rec.p || {})[k] ?? S.p[k]}" step="0.5"></label>`).join('') + `<label>Colour<input type="color" id="col" value="${rec.c || '#ff5a3c'}"></label>` : ''}
      <button class="btn" id="dup">Duplicate</button><button class="btn" id="flr">Drop to floor</button><button class="btn c" id="del">Delete</button>`;
    box.querySelectorAll('[data-pos]').forEach(i => i.onchange = () => { sel.position.setComponent(+i.dataset.pos, +i.value); persist(); });
    box.querySelector('#ry').onchange = e => { sel.rotation.y = THREE.MathUtils.degToRad(+e.target.value); persist(); };
    box.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { rec.p = { ...(rec.p || {}), [i.dataset.p]: +i.value }; sel.geometry.dispose(); sel.geometry = S.g({ ...S.p, ...rec.p }); persist(); });
    const col = box.querySelector('#col'); if (col) col.oninput = () => { rec.c = col.value; sel.material.color.set(col.value); persist(); };
    box.querySelector('#dup').onclick = () => { const m = make({ ...JSON.parse(JSON.stringify(rec)), pos: [sel.position.x + 15, sel.position.y, sel.position.z + 15], rot: [sel.rotation.x, sel.rotation.y, sel.rotation.z], sc: sel.scale.toArray() }); popIn(m); select(m); persist(); };
    box.querySelector('#flr').onclick = () => { dropToFloor(sel); inspect(); persist(); };
    box.querySelector('#del').onclick = () => { const m = sel; select(null); objs.remove(m); persist(); inspect(); };
  }
  root.querySelector('.side').addEventListener('click', e => { const b = e.target.closest('.p3b'); if (!b) return; const rec = b.dataset.s ? { s: b.dataset.s, c: ['#ff5a3c', '#2ea7ff', '#1fc497', '#ffbf1f', '#8b5cf6', '#ff4fa3'][objs.children.length % 6] } : { e: b.dataset.e }; const m = make(rec); m.position.x = (Math.random() - .5) * 60; m.position.z = (Math.random() - .5) * 60; popIn(m); select(m); persist(); sfx.pop(); });
  const rc = new THREE.Raycaster(), mp = new THREE.Vector2(); let down = null;
  r.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  r.domElement.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4 || tc.dragging) return; const b = r.domElement.getBoundingClientRect(); mp.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); rc.setFromCamera(mp, cam); const h = rc.intersectObjects(objs.children, true); if (h.length) { let m = h[0].object; while (m.parent !== objs) m = m.parent; select(m); } else select(null); });
  o.tools.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) { tc.setMode(b.dataset.m); o.tools.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); }
    const a = b.dataset.a; if (a === 'snap') { const on = b.textContent.includes('off'); tc.setTranslationSnap(on ? 1 : null); tc.setRotationSnap(on ? THREE.MathUtils.degToRad(15) : null); b.textContent = 'Snap: ' + (on ? 'on' : 'off'); }
    if (a === 'clear') { select(null); objs.clear(); persist(); inspect(); }
    if (a === 'circuit') { const st = getCircuit(); const map = { uno: 'uno', led: 'led', rgb: 'rgbled', resistor: 'resistor', button: 'button', servo: 'servo', ultra: 'ultrasonic', pot: 'pot', buzzer: 'buzzer', battery: 'battery9v', motor: 'motor', lcd: 'lcd', pir: 'pir', ring: 'ring', relay: 'relay', seg7: 'seg7' }; let n = 0; for (const c of st.comps) { const m = make({ e: map[c.type] || 'generic', pos: [c.x * .21 - 60, 0, c.y * .21 - 50] }); dropToFloor(m); popIn(m); n++; } persist(); toast(`Placed ${n} parts from your circuit`, '#1fc497'); }
    if (a === 'stl') { select(null); const dv = new STLExporter().parse(objs, { binary: true }); const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength); saveFile('sparkhaus-part.zip', zipOne('sparkhaus-part.stl', bytes)); } });
  for (const rec of load('p3d:scene', [])) make(rec);
  if (!objs.children.length) { make({ s: 'enclosure', c: '#2ea7ff', pos: [0, 15, 0] }); const u = make({ e: 'uno', pos: [0, 2, 0] }); u.position.y = 3; make({ s: 'usface', c: '#ffbf1f', pos: [0, 14, 60], rot: [Math.PI / 2, 0, 0] }); }
  inspect();
  let alive = true; const ro = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }); ro.observe(host);
  const kd = e => { if (e.target.matches('input')) return; if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { const m = sel; select(null); objs.remove(m); persist(); } if (e.key === 'w') tc.setMode('translate'); if (e.key === 'e') tc.setMode('rotate'); if (e.key === 'r') tc.setMode('scale'); }; addEventListener('keydown', kd);
  (function tick() { if (!alive) return; orbit.update(); r.render(sc, cam); requestAnimationFrame(tick); })();
  o.onClose(() => { alive = false; ro.disconnect(); removeEventListener('keydown', kd); tc.dispose(); orbit.dispose(); r.dispose(); });
}
