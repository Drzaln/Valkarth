// Alur utama: memuat dunia, kontrol, kamera, antarmuka
import { THREE, SUN, U, HALF, clamp, lerp, smooth, rng } from './core.js';
import { makeLand, landTextures, maskTexture, terrain, grass, sky, water, height, normalAt, maskAt, mask, H, PLACES, FOREST, LAKE, CASTLE, MOAT, ROADS } from './land.js';
import { stoneTexture, makeMats, castle, village, wonders, signs, collide, blocked, ground } from './build.js';
import { flora, motes, puffs, lods } from './flora.js';
import { hero, guards, dragon, birds } from './hero.js';
import { sound } from './sound.js';

const $ = id => document.getElementById(id), T = window.__test || {}, KEY = 'valkarth-v1';
let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
const touch = matchMedia('(pointer:coarse)').matches;
const wait = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
const bar = (a, b, txt) => async t => { $('bar').style.transform = `scaleX(${lerp(a, b, t)})`; $('ltxt').textContent = txt; await wait(); };

async function boot() {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch { $('ltxt').textContent = 'Browser ini tidak bisa menjalankan WebGL 2. Coba nyalakan akselerasi perangkat keras atau pakai Chrome/Firefox terbaru.'; return; }
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .4, 9500); scene.fog = new THREE.FogExp2(0, 0); scene.fog.color.setRGB(.36, .50, .44);
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, .90, .72), 4.6), hemi = new THREE.HemisphereLight(new THREE.Color(.50, .68, 1.0), new THREE.Color(.24, .26, .17), 1.85); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const s = sun.shadow.camera; s.left = s.bottom = -62; s.right = s.top = 62; s.near = 10; s.far = 700; } sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
  await document.fonts?.load('600 60px "Grenze Gotisch"').catch(() => { }); await document.fonts?.load('500 40px "Alegreya Sans"').catch(() => { });
  await makeLand(bar(0, .16, 'Mengangkat pegunungan…'));
  stoneTexture(); makeMats(); landTextures(renderer);
  const step2 = bar(.16, .42, 'Menyusun batu Valkarth…'); await step2(0); await castle(scene, step2);
  await wonders(scene, bar(.42, .56, 'Membangunkan ksatria batu…')); const vil = village(scene); signs(scene);
  await flora(scene, bar(.56, .78, 'Menumbuhkan Rimba Ythra…')); guards(scene); maskTexture();
  const lod = terrain(scene), gr = grass(scene); water(scene);
  const skyM = await sky(scene, renderer, bar(.78, .93, 'Meniupkan awan…'), T.sky || 3072);
  const mo = motes(scene), r0 = rng(12), fogs = []; for (let i = 0; i < 26; i++) { const a = r0() * 6.28, d = 260 + r0() * 380; fogs.push([CASTLE.x + Math.sin(a) * d * 1.15, 225 + r0() * 330, CASTLE.z + Math.cos(a) * d * .8 - 90, 60 + r0() * 80, .30 + r0() * .2]); } for (let i = 0; i < 22; i++) { const a = r0() * 6.28; if (Math.cos(a) > .985) continue; fogs.push([Math.sin(a) * 660, 92 + r0() * 60, CASTLE.z + Math.cos(a) * 660, 40 + r0() * 34, .30]); } for (let i = 0; i < 16; i++) { const a = r0() * 6.28, d = 40 + r0() * 240; fogs.push([850 + Math.sin(a) * d, 52 + r0() * 22, -500 + Math.cos(a) * d, 40 + r0() * 30, .28]); } for (let i = 0; i < 20; i++) { const a = r0() * 6.28, d = 150 + r0() * 380; fogs.push([FOREST.x + Math.sin(a) * d, 70 + r0() * 110, FOREST.z + Math.cos(a) * d, 50 + r0() * 45, .26]); } scene.add(puffs(fogs, { wide: '2.3' }));
  scene.add(puffs(vil.smoke.flatMap(s => Array.from({ length: 6 }, (_, i) => [s[0], s[1], s[2], 2.6, .42])), { rise: 1, wide: '1.', col: 'vec3(.82,.85,.88)' }));
  const pl = hero(scene), dr = dragon(scene); birds(scene); const snd = sound();
  await bar(.93, 1, 'Menyalakan matahari…')(0);
  // bayangan jauh: seluruh dunia dirender sekali dari arah matahari
  { const S = T.far || 4096, rt = new THREE.WebGLRenderTarget(S, S, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType) }); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.magFilter = rt.depthTexture.minFilter = THREE.LinearFilter; const c = new THREE.OrthographicCamera(-1650, 1650, 1450, -1450, 100, 6000); c.position.copy(SUN).multiplyScalar(3000); c.lookAt(0, 0, -150); c.updateMatrixWorld(); renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.clear();
    const leaf = (() => { let t; scene.traverse(o => { if (!t && o.isMesh && o.material.alphaTest > 0) t = o.material.map; }); return new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, fog: false }); })();
    for (const [l, m] of [[1, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })], [2, leaf]]) { c.layers.set(l); scene.overrideMaterial = m; renderer.render(scene, c); } scene.overrideMaterial = null; renderer.setRenderTarget(null); renderer.autoClear = true; renderer.shadowMap.autoUpdate = true; U.tFar.value = rt.depthTexture; U.uFarM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); }

  // ---------- keadaan ----------
  const p = new THREE.Vector3(0, 0, 893), vel = new THREE.Vector3(), keys = {}, dirV = new THREE.Vector3(), found = new Set(save.found || []);
  let yaw = 0, pitch = -.02, zoom = 5.6, face = Math.PI, onG = true, mode = 'title', region = null, regT = 0, q = save.q ?? 1, px = 1, near = null, jy = null, wantJump = 0, camD = 5.6, clock = 0, stepPh = 0, turn = 0, fov = 62, sens = 1, wGrand = 0;
  if (save.p) { p.set(...save.p); yaw = save.yaw || 0; } p.y = ground(p.x, p.z, 999);
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ p: [p.x, p.y, p.z].map(v => +v.toFixed(1)), yaw: +yaw.toFixed(2), found: [...found], q, mute: !snd.on })); } catch { } }; if (save.mute) snd.mute(true);
  const Q = [{ g: .38, px: 1, s: 1024 }, { g: .72, px: 1.25, s: 2048 }, { g: 1, px: 2, s: 2048 }];
  const applyQ = () => { gr.quality(Q[q].g); px = Math.min(devicePixelRatio || 1, Q[q].px); if (sun.shadow.mapSize.x !== Q[q].s) { sun.shadow.mapSize.set(Q[q].s, Q[q].s); sun.shadow.map?.dispose(); sun.shadow.map = null; } size(); document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', b.dataset.q == q)); };
  const size = () => { renderer.setPixelRatio(px); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); mo.uS.value = innerHeight * px; }; addEventListener('resize', size);
  const tp = (x, z, y = 0) => { p.set(x, 0, z); p.y = ground(x, z, 999); vel.set(0, 0, 0); yaw = y; pitch = .02; face = y + Math.PI; pl.root.position.copy(p); pl.root.rotation.y = face; pl.reset(); };

  // ---------- masukan ----------
  const setMode = m => { mode = m; document.body.dataset.mode = m; for (const k in keys) keys[k] = false; jy = null; if (m !== 'play') { try { document.exitPointerLock?.(); } catch { } } if (m === 'map') drawMap(); (m === 'pause' ? $('resume') : m === 'map' ? $('mapx') : null)?.focus({ preventScroll: true }); };
  const lock = () => { if (touch) return; try { const r = $('c').requestPointerLock?.(); r?.catch?.(() => { }); } catch { } };
  const play = () => { snd.start(); setMode('play'); lock(); };
  let locked = false, drag = null, lockAt = 0; document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (locked) lockAt = performance.now(); else if (was && mode === 'play') setMode('pause'); });
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (mode === 'play' && /^(Space|Arrow|Tab)/.test(k)) e.preventDefault(); if (e.repeat) return; if (mode === 'play') { keys[k] = true; if (k === 'Space') wantJump = .15; if (k === 'KeyM') setMode('map'); if (k === 'Escape' || k === 'KeyP') setMode('pause'); if (k === 'KeyF') full(); } else if (mode === 'map' && (k === 'KeyM' || k === 'Escape')) play(); else if (mode === 'pause' && (k === 'Escape' || k === 'KeyP')) play(); });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const look = (dx, dy, s) => { yaw -= dx * s; pitch = clamp(pitch - dy * s, -1.15, .95); }; const cv = $('c');
  addEventListener('mousemove', e => { if (mode === 'play' && locked && performance.now() - lockAt > 80 && Math.abs(e.movementX) < 300) look(e.movementX, e.movementY, .0022); });
  cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; if (e.pointerType === 'mouse') { if (!locked) { lock(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; } return; } if (e.clientX < innerWidth * .45 && !jy) { jy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; $('joy').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; $('nub').style.transform = ''; } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => { if (jy?.id === e.pointerId) { const x = e.clientX - jy.x, y = e.clientY - jy.y, l = Math.hypot(x, y), k = Math.min(1, 52 / (l || 1)); jy.dx = x * k / 52; jy.dy = y * k / 52; $('nub').style.transform = `translate(${x * k}px,${y * k}px)`; } else if (drag?.id === e.pointerId && !locked) { look(e.clientX - drag.x, e.clientY - drag.y, e.pointerType === 'mouse' ? .0045 : .0055); drag.x = e.clientX; drag.y = e.clientY; } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (jy?.id === e.pointerId) { jy = null; $('joy').style.display = 'none'; } if (drag?.id === e.pointerId) drag = null; });
  addEventListener('wheel', e => { if (mode === 'play') zoom = clamp(zoom * Math.exp(e.deltaY * .001), 2.6, 16); }, { passive: true }); $('jump').addEventListener('pointerdown', () => { wantJump = .15; });
  const full = () => { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => { }); } catch { } };
  $('start').onclick = play; $('resume').onclick = play; $('mapx').onclick = play; $('bmap').onclick = () => setMode('map'); $('bpause').onclick = () => setMode('pause'); $('full').onclick = full; $('restart').onclick = () => { tp(0, 893, 0); play(); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { q = +b.dataset.q; applyQ(); persist(); }); const mu = () => { $('mute').textContent = snd.on ? 'Suara: nyala' : 'Suara: mati'; }; $('mute').onclick = () => { snd.mute(snd.on); mu(); persist(); }; mu();

  // ---------- peta ----------
  let base; const M0 = 1750, S = 900, toM = (x, z) => [(x + M0) / (2 * M0) * S, (z + M0) / (2 * M0) * S];
  function drawMap() {
    const c = $('map'), g = c.getContext('2d'); if (!base) { base = document.createElement('canvas'); base.width = base.height = S; const b = base.getContext('2d'), im = b.createImageData(S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S * 2 * M0 - M0, z = j / S * 2 * M0 - M0, h = height(x, z), n = normalAt(x, z), sh = clamp(.80 + (n.x * -.6 + n.z * -.35) * .75, .35, 1.15), wat = (h < LAKE.y && Math.hypot(x - LAKE.x, z - LAKE.z) < 420), f = maskAt(x, z, 1), hi = smooth(120, 420, h), cn = (h % 24) < 1.0 && !wat ? .9 : 1; let c0 = [lerp(214, 150, f), lerp(194, 158, f), lerp(148, 108, f)]; c0 = c0.map((v, k) => lerp(v, [178, 164, 142][k], hi)); if (wat) c0 = [96, 128, 132]; if (maskAt(x, z, 0) > .5) c0 = [126, 82, 44]; const k = (j * S + i) * 4; im.data.set([c0[0] * sh * cn, c0[1] * sh * cn, c0[2] * sh * cn, 255], k); } b.putImageData(im, 0, 0); b.strokeStyle = '#5b2f1c'; b.lineWidth = 4; b.beginPath(); b.arc(...toM(0, -1050), 450 / (2 * M0) * S, 0, 7); b.stroke(); }
    g.drawImage(base, 0, 0); g.textAlign = 'center'; for (const f of PLACES) { const [x, y] = toM(f.x, f.z), k = found.has(f.id); g.fillStyle = k ? '#7a1019' : '#4a3a28'; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.fill(); g.font = '600 29px "Grenze Gotisch",serif'; g.lineWidth = 6; g.strokeStyle = 'rgba(236,220,182,.85)'; g.lineJoin = 'round'; const t = k ? f.name : '?'; g.strokeText(t, clamp(x, 130, S - 130), y - 17); g.fillText(t, clamp(x, 130, S - 130), y - 17); }
    const [x, y] = toM(p.x, p.z); g.save(); g.translate(x, y); g.rotate(-yaw); g.fillStyle = '#1a1210'; g.strokeStyle = '#f3e3b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -17); g.lineTo(11, 12); g.lineTo(0, 5); g.lineTo(-11, 12); g.closePath(); g.stroke(); g.fill(); g.restore();
    $('list').replaceChildren(...PLACES.map(f => { const b = document.createElement('button'), k = found.has(f.id); b.textContent = k ? f.name : 'Belum ditemukan'; b.disabled = !k; b.onclick = () => { tp(...f.tp); play(); }; return b; })); $('count').textContent = `${found.size} dari ${PLACES.length} tempat ditemukan`;
  }

  // ---------- kompas ----------
  const cc = $('comp'), cg = cc.getContext('2d'); let cw = 0; const comp = () => { const w = cc.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cw !== w * d) { cw = cc.width = w * d; cc.height = 44 * d; } cg.setTransform(d, 0, 0, d, 0, 0); cg.clearRect(0, 0, w, 44); cg.textAlign = 'center'; cg.shadowColor = 'rgba(10,18,30,.75)'; cg.shadowBlur = 5; const ang = a => { let k = a - yaw; k = Math.atan2(Math.sin(k), Math.cos(k)); return -k; }, W = 1.35; const put = (a, fn) => { const k = ang(a); if (Math.abs(k) < W) { cg.globalAlpha = 1 - Math.pow(Math.abs(k) / W, 2); fn(w / 2 + k / W * w / 2); } }; for (let i = 0; i < 24; i++) put(i / 24 * 6.2832, x => { cg.fillStyle = '#fff'; cg.fillRect(x - .5, 9, 1, i % 6 ? 5 : 0); });['U', 'B', 'S', 'T'].forEach((t, i) => put(i * Math.PI / 2, x => { cg.fillStyle = '#fff'; cg.font = '700 19px "Alegreya Sans",sans-serif'; cg.fillText(t, x, 19); })); for (const f of PLACES) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 60) continue; put(Math.atan2(-(f.x - p.x), -(f.z - p.z)), x => { cg.fillStyle = found.has(f.id) ? '#ffd27a' : '#dfe8ee'; cg.beginPath(); cg.moveTo(x, 25); cg.lineTo(x + 4, 30); cg.lineTo(x, 35); cg.lineTo(x - 4, 30); cg.fill(); }); } cg.globalAlpha = 1; };

  // ---------- simulasi ----------
  const tgt = new THREE.Vector3(), cp = new THREE.Vector3(), fw = new THREE.Vector3(), o = new THREE.Vector3(); let lookT = new THREE.Vector3();
  function sim(dt) {
    let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); let run = keys.ShiftLeft || keys.ShiftRight; if (jy) { ix = jy.dx; iz = jy.dy; run = Math.hypot(ix, iz) > .93; } const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    const gy = ground(p.x, p.z, p.y), n = normalAt(p.x, p.z, o), wet = (Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < 420 ? LAKE.y : -99) - p.y, max = (run ? 10.5 : 4.4) * (wet > .3 ? lerp(1, .45, clamp(wet)) : 1), s = Math.sin(yaw), c = Math.cos(yaw), wx = (ix * c + iz * s) * max, wz = (iz * c - ix * s) * max, a = 1 - Math.exp(-dt * (onG ? 9 : 2.2)); vel.x += (wx - vel.x) * a; vel.z += (wz - vel.z) * a;
    let up = 0; const sp = Math.hypot(vel.x, vel.z); if (sp > .1 && gy - p.y > -.1 && height(p.x, p.z) > gy - .2) up = clamp(-(n.x * vel.x + n.z * vel.z) / sp / n.y, 0, 3); const k = up > .8 ? clamp(1.35 - up * .42, .18, 1) : 1;
    p.x += vel.x * dt * k; p.z += vel.z * dt * k; collide(p, .34); const e = Math.hypot(p.x, p.z); if (e > 1720) { p.x *= 1720 / e; p.z *= 1720 / e; }
    wantJump -= dt; if (wantJump > 0 && onG) { vel.y = 6.4; onG = false; wantJump = 0; } let g = ground(p.x, p.z, p.y); if (wet > 1.15 || (g < p.y && LAKE.y - g > 1.25 && Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < 420)) g = Math.max(g, LAKE.y - 1.25);
    if (onG && p.y - g < .75) { p.y += (g - p.y) * (1 - Math.exp(-dt * 26)); vel.y = 0; if (p.y < g - .4) p.y = g - .4; } else { onG = false; vel.y -= 17 * dt; p.y += vel.y * dt; if (p.y <= g) { p.y = g; if (vel.y < -4) snd.step(false, true); vel.y = 0; onG = true; } }
    if (l > .1) { const w = Math.atan2(vel.x, vel.z); let d = Math.atan2(Math.sin(w - face), Math.cos(w - face)); turn = lerp(turn, d * 6, .2); face += d * (1 - Math.exp(-dt * 11)); } else turn *= .9;
    pl.root.position.copy(p); pl.root.rotation.y = face; const spd = sp * k; pl.update(dt, { speed: spd, air: !onG, wind: lerp(.55, 1.5, clamp((p.y - 40) / 150)) * (region?.id === 'rimba' ? .35 : 1), y0: g, turn }); if (onG && spd > .6) { const q = Math.floor(pl.step() / Math.PI); if (q !== stepPh) { stepPh = q; snd.step(maskAt(p.x, p.z, 2) > .4 || p.y > height(p.x, p.z) + .3, run); } } return spd;
  }
  function camera(dt, spd) {
    const gate = smooth(270, 150, Math.hypot(p.x, (p.z + 500) * .8)); wGrand = lerp(wGrand, Math.max(gate, region?.id === 'raksasa' ? .7 : region?.id === 'rimba' ? .55 : 0), 1 - Math.exp(-dt * .9)); const f = 58 + wGrand * 14 + smooth(5, 10, spd) * 6; fov = lerp(fov, f, 1 - Math.exp(-dt * 3)); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const h = 1.62 - Math.max(0, pitch) * .5; tgt.set(p.x, p.y + h, p.z); if (lookT.distanceTo(tgt) > 6) lookT.copy(tgt); lookT.x = tgt.x; lookT.z = tgt.z; lookT.y += (tgt.y - lookT.y) * (1 - Math.exp(-dt * 14)); const cy = Math.cos(pitch); fw.set(-Math.sin(yaw) * cy, Math.sin(pitch), -Math.cos(yaw) * cy); const sd = .5 * clamp(zoom / 6), rx = Math.cos(yaw) * sd, rz = -Math.sin(yaw) * sd; let D = zoom; for (let t = .5; t <= zoom; t += .25) { const x = lookT.x + rx - fw.x * t, y = lookT.y - fw.y * t, z = lookT.z + rz - fw.z * t; if (blocked(x, y, z, .25)) { D = Math.max(.7, t - .4); break; } } camD = D < camD ? D : lerp(camD, D, 1 - Math.exp(-dt * 4)); cp.set(lookT.x + rx - fw.x * camD, lookT.y - fw.y * camD, lookT.z + rz - fw.z * camD); const gy = ground(cp.x, cp.z, p.y + 1) + .38; if (cp.y < gy) cp.y = gy; const wl = Math.hypot(cp.x - LAKE.x, cp.z - LAKE.z) < 420 ? LAKE.y + .3 : -99; if (cp.y < wl) cp.y = wl; cam.position.copy(cp); cam.lookAt(cp.x + fw.x * 50, cp.y + fw.y * 50, cp.z + fw.z * 50); pl.root.visible = camD > 1.0; pl.cape.visible = camD > 1.9;
  }
  const showReg = r => { $('rn').textContent = r.name; $('rs').textContent = r.sub; const b = $('reg'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); };
  function regions(dt) { let r = null; for (const f of PLACES) if (Math.hypot(p.x - f.x, p.z - f.z) < f.r) r = f; if (r?.id === 'kota' && p.z > -600) r = PLACES[5]; if (r !== region) { region = r; regT = .8; } if (regT > 0 && (regT -= dt) <= 0 && region && region !== near) { near = region; const n = !found.has(region.id); found.add(region.id); showReg(region); persist(); } }

  applyQ(); pl.root.position.copy(p); pl.root.rotation.y = face; pl.root.updateMatrixWorld(true); renderer.compile(scene, cam);
  let last = performance.now(), acc = 0, cnt = 0, sv = 0, mist = 0;
  function frame(now) {
    const raw = (now - last) / 1000; last = now; const dt = clamp(raw, .001, .05); if (mode !== 'pause' && mode !== 'map') clock += dt; U.uTime.value = clock;
    let spd = 0; if (mode === 'play') { spd = sim(dt); regions(dt); camera(dt, spd); if ((sv += dt) > 4) { sv = 0; persist(); } } else if (mode === 'title') { pl.update(dt, { speed: 0, air: false, wind: 1.35, y0: p.y }); const a = Math.sin(clock * .06) * .10; if (save.p) camera(dt, 0); else { pitch = .085; const w = innerWidth > innerHeight ? 1 : 0; cam.position.set(p.x - 1.4 * w + a * 9, p.y + 1.35, p.z + 7.4); cam.lookAt(p.x - 12 * w + a * 6, p.y + 9.5, p.z - 45); } }
    if (mode !== 'pause' && mode !== 'map') dr.update(dt, p, yaw, () => snd.roar(dr.obj.position.distanceTo(p)));
    vil.sails.rotation.z = clock * .55; U.uPlayer.value.copy(p); cam.updateMatrixWorld(); cam.getWorldDirection(dirV); const L = Math.hypot(dirV.x, dirV.z) || 1; dirV.x /= L; dirV.z /= L; gr.update(cam.position, dirV); lod(cam.position); for (const f of lods) f(cam.position);
    const fd = Math.hypot(cam.position.x - FOREST.x, cam.position.z - FOREST.z), fo = 1 - smooth(330, 540, fd); mist = fo; scene.fog.density = fo * .0030; skyM.uniforms.mist.value = fo * .42; skyM.uniforms.mistC.value.copy(scene.fog.color); mo.uF.value = smooth(.3, .8, fo); hemi.intensity = lerp(1.85, 1.9, fo);
    const st = 124 / sun.shadow.mapSize.x * 4, cx = p.x + dirV.x * 34, cz = p.z + dirV.z * 34; sun.target.position.set(Math.round(cx / st) * st, Math.round(p.y / st) * st, Math.round(cz / st) * st); sun.position.copy(sun.target.position).addScaledVector(SUN, 380);
    if (mode !== 'title') comp(); snd.update(clock, { high: clamp((p.y - 60) / 140), speed: spd, forest: fo, water: smooth(420, 40, Math.hypot(p.x - 1085, p.z - 265)) , birds: .3 + fo });
    renderer.render(scene, cam);
    // resolusi menyesuaikan kecepatan perangkat
    if (raw < .25 && !T.fix) { acc += raw; if (++cnt >= 45) { const m = acc / cnt, cap = Math.min(devicePixelRatio || 1, Q[q].px), o = px; if (m > 1 / 38) px = Math.max(.5, px * .87); else if (m < 1 / 57 && px < cap) px = Math.min(cap, px * 1.06); if (Math.abs(o - px) > .01) size(); acc = cnt = 0; } }
    if (!T.manual) requestAnimationFrame(frame);
  }
  window.game = { scene, tp, frame, dr, info: () => renderer.info.render, get p() { return p; }, keys, cam, set(o) { if ('yaw' in o) yaw = o.yaw; if ('pitch' in o) pitch = o.pitch; if ('zoom' in o) zoom = o.zoom; }, play, setMode, T, H };
  frame(performance.now()); await bar(1, 1, 'Siap')(1); document.body.dataset.mode = 'title'; $('start').focus({ preventScroll: true }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('pause'); });
}
boot().catch(e => { console.error(e); $('ltxt').textContent = 'Dunia gagal dimuat: ' + e.message; });
