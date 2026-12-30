// Bangunan: kastil, jembatan, patung, desa, akuaduk, papan penunjuk, plus tabrakan
import { THREE, SUN, U, Geo, lit, mesh, inst, xf, sculpt, rng, clamp, lerp, smooth, noise, n3 } from './core.js';
import { height, stamp, CASTLE, PLACES } from './land.js';

// ---------- tabrakan ----------
const cells = new Map(), key = (i, j) => i * 4096 + j, S = 32;
const put = (c, r) => { for (let i = Math.floor((c.x - r) / S); i <= Math.floor((c.x + r) / S); i++) for (let j = Math.floor((c.z - r) / S); j <= Math.floor((c.z + r) / S); j++) { const k = key(i, j); cells.has(k) || cells.set(k, []); cells.get(k).push(c); } };
export const circle = (x, z, r, y0 = -99, y1 = 999) => put({ x, z, r, y0, y1 }, r + 2);
export const wall = (x, z, w, d, rot = 0, y0 = -99, y1 = 999) => put({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(rot), s: Math.sin(rot), y0, y1 }, Math.hypot(w, d) / 2 + 2);
const near = (x, z) => cells.get(key(Math.floor(x / S), Math.floor(z / S))) || [];
export function collide(p, rad) {
  for (let k = 0; k < 2; k++) for (const c of near(p.x, p.z)) {
    if (p.y > c.y1 - .5 || p.y + 1.7 < c.y0) continue; const dx = p.x - c.x, dz = p.z - c.z;
    if (c.r) { const d = Math.hypot(dx, dz), m = c.r + rad; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } continue; }
    const u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c, a = c.hw + rad - Math.abs(u), b = c.hd + rad - Math.abs(v); if (a <= 0 || b <= 0) continue;
    let nu = u, nv = v; if (a < b) nu = Math.sign(u || 1) * (c.hw + rad); else nv = Math.sign(v || 1) * (c.hd + rad); p.x = c.x + nu * c.c + nv * c.s; p.z = c.z - nu * c.s + nv * c.c;
  }
}
export function blocked(x, y, z, r = .3) { for (const c of near(x, z)) { if (y > c.y1 || y < c.y0) continue; const dx = x - c.x, dz = z - c.z; if (c.r ? Math.hypot(dx, dz) < c.r + r : Math.abs(dx * c.c - dz * c.s) < c.hw + r && Math.abs(dx * c.s + dz * c.c) < c.hd + r) return true; } return false; }
const plats = [];
export function ground(x, z, y) { let h = height(x, z); for (const f of plats) { const q = f(x, z); if (q !== null && q > h && q < y + 1.3) h = q; } return h; }

// ---------- material ----------
export function stoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rng(3); g.fillStyle = '#6d6d6d'; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 16; j++) { let x = -r() * 40; while (x < 512) { const w = 34 + r() * 46, v = 165 + r() * 75 | 0; for (const o of [0, 512, -512]) { g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x + 1.5 + o, j * 32 + 1.5, w - 3, 29); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 2 + o, j * 32 + 2, w - 4, 3); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2 + o, j * 32 + 27, w - 4, 3); } x += w; } }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; U.tStone.value = t;
}
const STONE = (scale, moss, base) => `
  vec3 an=abs(wn); vec2 q=an.y>.65?vWP.xz:(an.x>an.z?vWP.zy:vWP.xy);
  float b1=texture2D(tStone,q/${scale}).r, m1=texture2D(tNoise,q/63.).r, m2=texture2D(tNoise,q/17.).g, sk=texture2D(tNoise,vec2(q.x/26.,q.y/310.)).g;
  vec3 k=diffuseColor.rgb*(.42+.72*b1)*(.62+.75*m1); k=mix(k,k*vec3(.62,.66,.72),smoothstep(.45,.7,sk)*.75*(1.-an.y));
  float ms=smoothstep(.50,.72,m2*.55+m1*.35+wn.y*.06+${moss}); k=mix(k,vec3(.05,.095,.025)*(.6+m2),ms*.8);
  k*=mix(.55,1.,smoothstep(0.,26.,vWP.y-${base})); diffuseColor.rgb=k;`;
export const mats = {};
export function makeMats() {
  const vc = { vertexColors: true };
  mats.castle = lit(vc, { fcol: STONE('14.', '-.04', '188.'), bias: 1.6 });
  mats.statue = lit(vc, { fcol: `float v1=texture2D(tNoise,vec2(vWP.x+vWP.z,vWP.y)/23.).r,v2=texture2D(tNoise,vec2(vWP.x-vWP.z,vWP.y*.6)/6.).g,v3=texture2D(tNoise,vWP.xz/31.).r;
    vec3 k=diffuseColor.rgb*(.45+.8*v1)*(.7+.6*v2); k*=.8+.4*texture2D(tNoise,vec2(vWP.x+vWP.z,vWP.y*.2)/41.).g; k=mix(k,vec3(.055,.11,.022)*(.6+v2),smoothstep(.42,.72,wn.y*.62+v3*.5-.08)); diffuseColor.rgb=k;`, bias: 1.6 });
  mats.plain = lit(vc, { fcol: `float v2=texture2D(tNoise,(abs(wn.x)>abs(wn.z)?vWP.zy:vWP.xy)*vec2(1.,.3)/2.2).b; diffuseColor.rgb*=.68+.62*v2;`, bias: .6 });
  mats.win = lit({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { fcol: `glow=diffuseColor.rgb*step(.25,diffuseColor.r)*1.5; if(diffuseColor.r<.25){vec3 vd=normalize(vWP-cameraPosition);diffuseColor.rgb+=vec3(.10,.16,.24)*pow(1.-abs(dot(vd,wn)),2.);}`, bias: 1.6 });
  mats.flag = lit({ side: THREE.DoubleSide, map: bannerTexture(), alphaTest: .5 }, { vpos: `{vec3 a=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float d=-position.y; float w=sin(position.y*7.-uTime*2.1+a.x*.3)*.5+sin(position.y*13.-uTime*3.3+position.x*5.+a.x)*.25; transformed.z+=w*d*.13; transformed.x+=sin(uTime*.9+a.x)*d*d*.03;}`, bias: 1.2 });
}
const G1 = '#c4b596', G2 = '#a6977b', G3 = '#d3c6a8', SLATE = '#2f3a4a', DARKW = '#16202e', LITW = '#f0a448';

// patung raja berkerudung, tinggi 10
const kingPrims = () => {
  const c = '#9a9994', p = []; const add = o => p.push({ c, ...o });
  add({ a: [0, .4, .1], b: [0, 5.2, 0], ra: 2.0, rb: 1.25, k: .3 });
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, r = 1.95; add({ a: [Math.sin(a) * r, .1, Math.cos(a) * r * .9 + .1], b: [Math.sin(a) * 1.0, 5.4, Math.cos(a) * .85], ra: .34, rb: .14, k: .28 }); }
  add({ e: [1.75, 1.6, 1.15], a: [0, 6.6, 0], k: .5 }); add({ a: [-1.55, 7.35, 0], b: [1.55, 7.35, 0], ra: .72, rb: .72, k: .45 });
  add({ a: [0, 7.6, .1], b: [0, 8.55, .22], ra: .62, rb: .66, k: .35 }); add({ e: [.98, 1.15, 1.0], a: [0, 8.65, .02], k: .3 }); add({ a: [0, 8.6, -.5], b: [0, 6.2, -1.1], ra: .75, rb: .5, k: .5 });
  add({ e: [.56, .78, .7], a: [0, 8.5, .95], cut: 1 }); add({ e: [.42, .55, .4], a: [0, 8.42, .55], k: .1 });
  for (let i = -2; i <= 2; i++) add({ a: [Math.sin(i * .5) * .95, 9.4, Math.cos(i * .5) * .85], b: [Math.sin(i * .5) * 1.12, 10.2 - Math.abs(i) * .16, Math.cos(i * .5) * .95], ra: .15, rb: .04, k: .06 });
  for (const s of [-1, 1]) { add({ e: [.85, .7, .9], a: [s * 1.9, 7.45, 0], k: .15 }); add({ a: [s * 1.95, 7.1, .1], b: [s * 1.75, 5.5, .95], ra: .56, rb: .46, k: .2 }); add({ a: [s * 1.75, 5.5, .95], b: [s * .3, 5.35, 1.95], ra: .52, rb: .34, k: .2 }); add({ a: [s * 1.7, 5.4, 1.0], b: [s * 1.9, 3.0, .9], ra: .5, rb: .12, k: .35 }); }
  add({ x: [.30, 2.65, .1], a: [0, 2.7, 2.15], r: .04, k: .05 }); add({ x: [1.15, .16, .16], a: [0, 5.05, 2.15], r: .05, k: .05 }); add({ a: [0, 5.1, 2.15], b: [0, 6.2, 2.15], ra: .16, rb: .16, k: .05 }); add({ e: [.3, .3, .3], a: [0, 6.35, 2.15], k: .05 });
  return p;
};
// ksatria berlutut, tinggi ~10 (menghadap +z)
const knightPrims = () => {
  const c = '#8f918f', p = []; const add = o => p.push({ c, ...o });
  add({ e: [1.7, 1.25, 1.35], a: [0, 3.0, -.7], k: .5 }); add({ a: [0, 3.1, -.6], b: [0, 5.6, .35], ra: 1.25, rb: 1.75, k: .5 }); add({ e: [2.15, 1.35, 1.4], a: [0, 6.1, .45], k: .4 });
  for (let i = 0; i < 4; i++) add({ e: [1.55 - i * .08, .16, 1.32], a: [0, 3.7 + i * .5, -.25 + i * .18], k: .12 });
  // kaki kanan berdiri, kaki kiri berlutut
  add({ a: [1.0, 2.9, -.3], b: [1.55, 3.5, 2.6], ra: 1.0, rb: .78, k: .35 }); add({ e: [.85, .8, .8], a: [1.55, 3.55, 2.75], k: .12 }); add({ a: [1.55, 3.3, 2.7], b: [1.6, .7, 2.35], ra: .72, rb: .55, k: .15 }); add({ a: [1.6, .35, 2.0], b: [1.65, .3, 3.5], ra: .55, rb: .42, k: .2 });
  add({ a: [-1.0, 2.8, -.3], b: [-1.4, .85, 1.7], ra: 1.0, rb: .8, k: .35 }); add({ e: [.85, .8, .85], a: [-1.4, .8, 1.8], k: .12 }); add({ a: [-1.4, .6, 1.5], b: [-1.4, .4, -1.7], ra: .7, rb: .5, k: .2 }); add({ a: [-1.4, .4, -1.7], b: [-1.4, .5, -2.3], ra: .45, rb: .5, k: .2 });
  // kepala tertunduk + helm
  add({ a: [0, 6.8, .8], b: [0, 7.6, 1.35], ra: .7, rb: .65, k: .3 }); add({ e: [.92, 1.1, 1.05], a: [0, 8.0, 1.6], k: .2 }); add({ x: [.62, .5, .3], a: [0, 7.55, 2.35], r: .16, rx: .5, k: .22 }); add({ x: [.62, .07, .5], a: [0, 7.98, 2.62], rx: .5, cut: 1 }); add({ x: [.06, .42, .4], a: [0, 7.45, 2.75], rx: .5, cut: 1 });
  add({ x: [.09, .75, 1.0], a: [0, 8.9, 1.15], r: .06, rx: .35, k: .12 }); for (const s of [-1, 1]) { add({ a: [s * .75, 8.6, 1.4], b: [s * 1.75, 9.5, 1.0], ra: .3, rb: .2, k: .15 }); add({ a: [s * 1.75, 9.5, 1.0], b: [s * 1.95, 10.7, 1.5], ra: .2, rb: .05, k: .1 }); }
  // lengan ke gagang pedang
  for (const s of [-1, 1]) { add({ e: [.98, .52, 1.05], a: [s * 2.2, 7.0, .35], k: .08 }); add({ e: [.95, .42, 1.0], a: [s * 2.5, 6.6, .4], k: .06 }); add({ e: [.86, .38, .92], a: [s * 2.68, 6.2, .45], k: .05 }); add({ a: [s * 1.75, 7.4, .2], b: [s * 3.0, 7.75, .1], ra: .2, rb: .05, k: .15 }); add({ a: [s * 2.5, 6.2, .45], b: [s * 2.25, 4.9, 2.2], ra: .56, rb: .46, k: .2 }); add({ e: [.56, .54, .58], a: [s * 2.25, 4.85, 2.2], k: .1 }); add({ a: [s * 2.3, 4.9, 2.25], b: [s * .35, 5.55, 3.9], ra: .52, rb: .34, k: .15 }); add({ e: [.5, .42, .5], a: [s * .25, 5.6 + s * .35, 4.0], k: .15 }); }
  // pedang tertancap
  add({ x: [.42, 2.6, .11], a: [0, 1.9, 4.05], r: .05, k: .05 }); add({ x: [1.05, .15, .2], a: [0, 4.45, 4.05], r: .08, k: .08 }); add({ a: [0, 4.6, 4.05], b: [0, 6.5, 4.05], ra: .2, rb: .2, k: .08 }); add({ e: [.38, .38, .38], a: [0, 6.75, 4.05], k: .05 });
  // jubah batu di punggung
  for (let i = -4; i <= 4; i++) add({ a: [i * .42, 6.7, -.65 - Math.cos(i * .3) * .25], b: [i * .78, .2, -2.6 - Math.cos(i * .33) * 1.3 + (i % 2) * .3], ra: .34, rb: .46, k: .4 });
  return p;
};
export function kingGeo() { return sculpt(kingPrims(), .13); }

function banner() { return new THREE.PlaneGeometry(1, 1, 6, 30).translate(0, -.5, 0); }
export function bannerTexture() { // lambang Valkarth: mahkota retak di atas cincin
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'), gd = g.createLinearGradient(0, 0, 0, 1024); gd.addColorStop(0, '#33285e'); gd.addColorStop(1, '#181330');
  const P = d => { g.beginPath(); g.moveTo(d, d); g.lineTo(256 - d, d); g.lineTo(256 - d, 930 - d); g.lineTo(192, 1010 - d * 1.5); g.lineTo(128, 930 - d); g.lineTo(64, 1010 - d * 1.5); g.lineTo(d, 930 - d); g.closePath(); }; g.fillStyle = '#c1912f'; P(0); g.fill(); g.fillStyle = gd; P(14); g.fill(); g.strokeStyle = '#c1912f'; g.lineWidth = 3; P(24); g.stroke();
  g.fillStyle = g.strokeStyle = '#dcae49'; g.lineWidth = 13; g.beginPath(); g.ellipse(128, 440, 64, 92, 0, .25, 6.03); g.stroke(); g.beginPath(); g.moveTo(74, 400); g.lineTo(64, 300); g.lineTo(98, 350); g.lineTo(128, 262); g.lineTo(158, 350); g.lineTo(192, 300); g.lineTo(182, 400); g.closePath(); g.fill(); g.beginPath(); g.moveTo(128, 424); g.lineTo(148, 462); g.lineTo(128, 505); g.lineTo(108, 462); g.fill(); for (let i = 0; i < 3; i++) g.fillRect(70 + i * 10, 640 + i * 34, 116 - i * 20, 9);
  const r = rng(5); for (let i = 0; i < 1600; i++) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(0,0,0,${r() * .13})`; g.fillRect(r() * 256, r() * 1024, 2, 10 + r() * 90); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// di atas pelataran, kastil diregangkan supaya terasa menjulang
const TALL = y => y > CASTLE.y + 26 ? CASTLE.y + 26 + (y - CASTLE.y - 26) * 1.3 : y;
export async function castle(scene, step) {
  const g = new Geo(), w = new Geo(), r = rng(11), X = 0, Y = CASTLE.y, Z = -800, R = 300, flags = [], K0 = CASTLE.S, tz = z => CASTLE.z0 + (z - CASTLE.z0) * K0, ty = y => Y + (y - Y) * K0;
  // dirancang di ruang lokal, lalu seluruhnya diperbesar K0 kali
  const st = (x, z, q, ch, v, so) => stamp(x * K0, tz(z), q * K0, ch, v, so), ci = (x, z, q) => circle(x * K0, tz(z), q * K0), wa = (x, z, a, b, rot = 0, y0, y1) => wall(x * K0, tz(z), a * K0, b * K0, rot, y0 === undefined ? undefined : ty(y0), y1 === undefined ? undefined : ty(y1)), pp = f => plats.push((x, z) => { const q = f(x / K0, CASTLE.z0 + (z - CASTLE.z0) / K0); return q === null ? null : ty(q); });
  const lamp = () => r() < .3 ? LITW : DARKW;
  const merlons = (ax, az, bx, bz, y, s = 1, col = G3) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, L / (6 * s) | 0), rot = Math.atan2(-(bz - az), bx - ax); for (let i = 0; i < n; i++) { const t = (i + .5) / n; g.box(lerp(ax, bx, t), y, lerp(az, bz, t), 3.4 * s, 4 * s, 2 * s, col, rot); } };
  const ring = (x, z, y, rad, n, s = 1) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.box(x + Math.sin(a) * rad, y, z + Math.cos(a) * rad, 3 * s, 4 * s, 1.8 * s, G3, a); } };
  const rtower = (x, z, y, rad, h, roof, o = {}) => { // menara bundar bertingkat
    const n = o.n || 14, c = o.c || G1; g.cyl(x, y - 14, z, rad * 1.28, rad, 24, n, G2); g.cyl(x, y, z, rad, rad * .95, h, n, c); for (const t of [.38, .7]) g.cyl(x, y + h * t, z, rad * 1.05, rad * 1.05, 1.6, n, G3);
    g.cyl(x, y + h - 6, z, rad * .95, rad * 1.24, 6, n, G2); g.cyl(x, y + h, z, rad * 1.24, rad * 1.24, 3, n, G1); ring(x, z, y + h + 3, rad * 1.14, Math.round(rad * 1.1), Math.min(1, rad / 16));
    if (roof) { g.cyl(x, y + h + 2, z, rad * .86, rad * .86, 9, n, G2); g.cyl(x, y + h + 11, z, rad * 1.12, 0, roof, n, SLATE); g.cyl(x, y + h + 9 + roof, z, .5, .1, 9, 4, '#c79a3c'); }
    for (let k = 0; k < h / 17 - 1; k++) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + k * .5; w.win(x + Math.sin(a) * rad * .965, y + 14 + k * 17, z + Math.cos(a) * rad * .965, 1.7, 5.6, a, lamp(), .5); }
  };
  const stower = (x, z, y, s, h, o = {}) => { // menara persegi gotik dengan penopang sudut
    let yy = y, ss = s; const lv = o.lv || 3; for (let l = 0; l < lv; l++) { const hh = h * (l === 0 ? .5 : .5 / (lv - 1)); g.box(x, yy - (l ? 0 : 14), z, ss, hh + (l ? 0 : 14), ss, l % 2 ? G2 : G1, 0, .985);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { g.box(x + a * ss * .5, yy - (l ? 0 : 14), z + b * ss * .5, ss * .16, hh * 1.03 + (l ? 0 : 14), ss * .16, G3, 0, .9); g.cyl(x + a * ss * .5, yy + hh * 1.03, z + b * ss * .5, ss * .09, 0, ss * .42, 4, SLATE, .785); }
      g.box(x, yy + hh - 2, z, ss * 1.07, 3, ss * 1.07, G3); const n = Math.max(2, ss / 11 | 0);
      for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) for (let k = 0; k < hh / 24 - .6; k++) { const a = f * Math.PI / 2, u = ((i + .5) / n - .5) * ss * .78; w.win(x + Math.sin(a) * ss * .497 + Math.cos(a) * u, yy + 9 + k * 24, z + Math.cos(a) * ss * .497 - Math.sin(a) * u, 3, 14, a, lamp(), .55); }
      yy += hh; ss *= .82; } if (o.spire) { g.cyl(x, yy, z, ss * .62, ss * .5, 8, 8, G2, .39); g.cyl(x, yy + 8, z, ss * .66, 0, o.spire, 8, SLATE, .39); g.cyl(x, yy + 5 + o.spire, z, .8, .1, 16, 4, '#c79a3c'); } return yy;
  };
  // tembok keliling
  const n = 14, off = Math.PI / n, V = [...Array(n)].map((_, i) => { const a = off + i * 2 * Math.PI / n; return [X + Math.sin(a) * R, Z + Math.cos(a) * R]; });
  for (let i = 0; i < n; i++) {
    const A = V[i], B = V[(i + 1) % n], mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, L = Math.hypot(B[0] - A[0], B[1] - A[1]), rot = Math.atan2(mx - X, mz - Z), gate = i === n - 1, nx = Math.sin(rot), nz = Math.cos(rot);
    if (!gate) {
      g.box(mx, Y - 16, mz, L, 96, 14, G1, rot); g.box(mx + nx * 3, Y - 40, mz + nz * 3, L * 1.02, 42, 26, G2, rot, .94); g.box(mx, Y - 16, mz, L, 30, 21, G2, rot, .93); g.box(mx, Y + 74, mz, L, 3, 18, G3, rot); wa(mx, mz, L, 16, rot);
      merlons(A[0] + nx * 8, A[1] + nz * 8, B[0] + nx * 8, B[1] + nz * 8, Y + 80);
      for (let k = -2; k <= 2; k++) { const u = k * L / 5.4, bx = mx + nz * u, bz = mz - nx * u; g.box(bx + nx * 8, Y - 16, bz + nz * 8, 5, 84, 7, G2, rot, .8); w.win(bx + nz * 11 + nx * 7, Y + 44, bz - nx * 11 + nz * 7, 1.8, 9, rot, lamp(), .6); }
    }
    rtower(A[0], A[1], Y, 19 + (i % 3 === 1 ? 5 : 0), 112 + (i * 7 % 5) * 13, i % 3 === 1 ? 0 : 58 + (i % 2) * 14); ci(A[0], A[1], 25);
  }
  await step(.25);
  // gerbang
  const gz = Z + R * Math.cos(off), gw = 32, gh = 80; for (const s of [-1, 1]) { const tx = X + s * 38; const top = stower(tx, gz, Y, 44, 178, { spire: 66, lv: 3 }); wa(tx, gz, 46, 48); flags.push([X + s * 38, Y + 128, gz + 23.6, 17, 78]); }
  { const sh = new THREE.Shape(); const a = gw / 2, q = gh * .62; sh.moveTo(-19, 0); sh.lineTo(-19, 142); sh.lineTo(19, 142); sh.lineTo(19, 0); sh.lineTo(a, 0); sh.lineTo(a, q); sh.quadraticCurveTo(a, gh * .88, 0, gh); sh.quadraticCurveTo(-a, gh * .88, -a, q); sh.lineTo(-a, 0); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: 34, bevelEnabled: false, curveSegments: 10 }); g.add(e, xf(X, Y, gz - 17), G1);
    for (let k = 1; k < 4; k++) { const f = 1 + k * .045, s2 = new THREE.Shape(), A2 = a * f + k * .6, H2 = gh + k * 2.6, Q2 = q + k; s2.moveTo(-A2 - 1.6, 0); s2.lineTo(-A2 - 1.6, Q2); s2.quadraticCurveTo(-A2 - 1.6, H2 * .9 + 1, 0, H2 + 2.4); s2.quadraticCurveTo(A2 + 1.6, H2 * .9 + 1, A2 + 1.6, Q2); s2.lineTo(A2 + 1.6, 0); s2.lineTo(A2, 0); s2.lineTo(A2, Q2); s2.quadraticCurveTo(A2, H2 * .89, 0, H2); s2.quadraticCurveTo(-A2, H2 * .89, -A2, Q2); s2.lineTo(-A2, 0); g.add(new THREE.ExtrudeGeometry(s2, { depth: 3.4 - k * .8, bevelEnabled: false, curveSegments: 10 }), xf(X, Y, gz + 17 + .01), k % 2 ? G3 : G2); }
    for (let i = -3; i <= 3; i++) w.win(X + i * 5, Y + 101, gz + 17, 3, 21 - Math.abs(i) * 2.2, 0, LITW, .6); g.box(X, Y + 96, gz + 18, 40, 3, 6, G3); g.box(X, Y + 142, gz, 42, 4, 42, G3); merlons(X - 19, gz + 20, X + 19, gz + 20, Y + 146);
    // jeruji terangkat
    for (let i = -7; i <= 7; i++) { g.box(X + i * 2.1, Y + 47, gz + 6, .5, 32, .5, '#26282c'); g.cyl(X + i * 2.1, Y + 47, gz + 6, .01, .4, 0.1, 4, '#26282c'); } for (let i = 0; i < 7; i++) g.box(X, Y + 49 + i * 4, gz + 6, 31, .5, .6, '#26282c'); }
  const wood = new Geo(); for (const s of [-1, 1]) { const px = X + s * 16, rot = s * 1.32; for (let i = 0; i < 8; i++) { const u = (i + .5) * 1.95, dx = -s * u * Math.cos(1.32), dz = -u * Math.sin(1.32); wood.box(px + dx, Y, gz - 17 + dz, 1.85, 46 + Math.sin(i / 8 * 1.5) * 20, 1.5, i % 2 ? '#4a3524' : '#54402c', rot); } for (const y of [6, 22, 38]) wood.box(px - s * 7.8 * Math.cos(1.32), Y + y, gz - 17 - 7.8 * Math.sin(1.32), 15.8, 1.6, 2.1, '#2a2c30', rot); wa(px - s * 2, gz - 25, 3, 15, s * -.2); }
  // pelataran dan jalan utama
  pp((x, z) => { const d = Math.hypot(x - X, z - Z); return d < 154 ? (d < 128 ? Y + 26 : Math.abs(x - X) < 24 ? null : Y + 13) : null; });
  pp((x, z) => Math.abs(x - X) < 21 && z > Z + 118 && z < Z + 190 ? Y + 26 * clamp((Z + 190 - z) / 62) : null);
  g.cyl(X, Y - 2, Z, 156, 154, 15, 48, G2); g.cyl(X, Y + 13, Z, 129, 128, 13, 48, G3);
  for (let i = 0; i < 52; i++) { const h = 26 * (1 - i / 52); g.box(X, Y - 1, Z + 128 + i * 1.19 + .6, 42, h + 1, 1.2, i % 2 ? G1 : G3); } for (const s of [-1, 1]) { g.box(X + s * 23, Y - 1, Z + 158, 4, 30, 66, G2); wa(X + s * 23, Z + 158, 4, 66); }
  for (const c of [[154, 7], [128, 20]]) for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; if (Math.cos(a) > .97) continue; if (c[1] === 7) continue; g.box(X + Math.sin(a) * c[0] * .985, Y + 26, Z + Math.cos(a) * c[0] * .985, 7.6, 2.2, 1.1, G3, a); }
  await step(.45);
  // istana: badan utama
  const K = Y + 26; g.box(X, K - 4, Z - 6, 128, 104, 104, G1); wa(X, Z - 6, 130, 106); g.box(X, K + 96, Z - 6, 134, 5, 110, G3); for (const s of [-1, 1]) merlons(X - 66, Z - 6 + s * 54, X + 66, Z - 6 + s * 54, K + 101); for (const s of [-1, 1]) merlons(X + s * 66, Z - 60, X + s * 66, Z + 48, K + 101);
  for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 2) continue; const bx = X + i * 12; g.box(bx, K - 4, Z + 49, 4.4, 92, 9, G2, 0, .7); g.cyl(bx, K + 84, Z + 49, 2.6, 0, 16, 4, SLATE, .785); w.win(bx - 6 * Math.sign(i), K + 14, Z + 46, 5, 34, 0, r() < .5 ? LITW : DARKW, .6); w.win(bx - 6 * Math.sign(i), K + 58, Z + 46, 4, 24, 0, lamp(), .6); }
  for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) { g.box(X + s * 67, K - 4, Z - 6 + i * 15, 9, 92, 4.4, G2, 0, .7); w.win(X + s * 64, K + 16, Z - 13 + i * 15, 5, 40, s * Math.PI / 2, lamp(), .6); }
  // muka katedral
  g.box(X, K - 4, Z + 50, 38, 128, 18, G1); g.roof(X, K + 124, Z + 50, 42, 40, 20, SLATE); for (const s of [-1, 1]) { stower(X + s * 26, Z + 52, K, 17, 176, { spire: 52, lv: 3 }); wa(X + s * 26, Z + 52, 20, 20); } wa(X, Z + 50, 38, 20);
  { const z0 = Z + 59.2; w.win(X, K, z0, 17, 42, 0, '#1a130e', .3); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) g.box(X + s * (9.6 + k * 1.7), K, z0 + 2 - k * .5, 1.2, 33 + k * 2, 3, k % 2 ? G2 : G3); g.box(X, K + 46, z0 + 1, 36, 2.4, 4, G3);
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, b = (i + 1) / 40 * 6.283, c = [X, K + 82, z0 + .7], q = (t, rr) => [X + Math.cos(t) * rr, K + 82 + Math.sin(t) * rr / 1.3, z0 + .7]; w.tri(c, q(a, 13), q(b, 13), i % 5 === 0 ? '#1d1512' : i % 5 < 3 ? '#f5b04c' : '#e0673a'); for (let e = 0; e < 1; e++) g.box(X + Math.cos(a) * 14.2, K + 81.3 + Math.sin(a) * 14.2 / 1.3, z0 + .6, 2.6, 1.5, 2.4, G3); } }
  // menara agung
  stower(X, Z - 14, K + 96, 58, 214, { spire: 128, lv: 4 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { rtower(X + a * 34, Z - 14 + b * 34, K + 96, 7.5, 96, 40, { n: 10 }); for (let k = 0; k < 7; k++) g.box(X + a * (31 - k * 1.6), K + 150 + k * 7, Z - 14 + b * (31 - k * 1.6), 4, 5, 4, G3, .785); }
  for (const [tx, tz, h, rad, rf] of [[-78, 30, 168, 15, 66], [80, 22, 206, 16, 74], [-84, -52, 232, 20, 0], [78, -62, 176, 15, 66], [-30, -84, 196, 14, 70], [36, -88, 172, 17, 0], [-104, -10, 104, 11, 46], [106, -20, 122, 14, 0]]) { rtower(X + tx, Z + tz, K, rad, h, rf); ci(X + tx, Z + tz, rad * 1.3); }
  // jembatan antar menara
  const span = (a, b, y, s = 5) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), rot = Math.atan2(-dz, dx), cx = X + (a[0] + b[0]) / 2, cz = Z + (a[1] + b[1]) / 2; g.box(cx, y, cz, L, 3, s, G3, rot); g.box(cx, y + 3, cz, L, 1.6, s, G2, rot); for (let i = 0; i < 8; i++) { const t = (i + .5) / 8, k = Math.pow(Math.abs(t - .5) * 2, 2) * 12; g.box(X + a[0] + dx * t, y - k, Z + a[1] + dz * t, L / 8, k + .2, s * .8, G2, rot); } };
  span([80, 22], [106, -20], K + 92); span([-78, 30], [-104, -10], K + 84); span([-84, -52], [-30, -84], K + 128, 6); span([36, -88], [78, -62], K + 112, 6); span([-78, 30], [-84, -52], K + 140, 6); span([80, 22], [78, -62], K + 146, 6); span([-78, 30], [-28, -2], K + 158, 5); span([80, 22], [28, -2], K + 184, 5);
  for (const s of [-1, 1]) { flags.push([X + s * 48, K + 92, Z + 56, 11, 60]); flags.push([X + s * 14, K + 118, Z + 60.2, 5, 26]); }
  await step(.6);
  // jembatan batu melintasi jurang
  const b0 = Z + 337, b1 = Z + 500, bl = b1 - b0, bw = 28; { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 100); sh.lineTo(bl, 100); sh.lineTo(bl, 0); const m = 3, pw = 13, aw = (bl - pw * (m + 1)) / m; for (let i = m - 1; i >= 0; i--) { const u = pw + i * (aw + pw); sh.lineTo(u + aw, 0); sh.lineTo(u + aw, 58); sh.quadraticCurveTo(u + aw, 82, u + aw / 2, 93); sh.quadraticCurveTo(u, 82, u, 58); sh.lineTo(u, 0); } sh.closePath(); g.add(new THREE.ExtrudeGeometry(sh, { depth: bw, bevelEnabled: false, curveSegments: 8 }), new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(X + bw / 2, Y - 100 + .4, b0), G1);
    for (const s of [-1, 1]) { g.box(X + s * (bw / 2 - .4), Y, (b0 + b1) / 2, 1.6, 2.6, bl, G3); wa(X + s * (bw / 2 - .4), (b0 + b1) / 2, 1.6, bl, 0, Y - 4, Y + 9); for (let i = 0; i <= 8; i++) { const zz = b0 + i / 8 * bl; g.box(X + s * (bw / 2), Y - (i % 8 ? 40 : 20), zz, 4.2, i % 8 ? 48 : 30, 5, G2, 0, .96); g.box(X + s * (bw / 2), Y + 7.5, zz, 5, 1.4, 6, G3); if (i % 2 === 0) { g.cyl(X + s * bw / 2, Y + 8.9, zz, .5, .4, 13, 6, '#2c2e33'); g.box(X + s * bw / 2, Y + 20, zz, .7, .7, .7, '#2c2e33'); flags.push([X + s * (bw / 2 - 2.4), Y + 21.6, zz, 4.2, 11]); g.box(X + s * (bw / 2 - 2.4), Y + 21.6, zz, 5.4, .4, .4, '#2c2e33'); } } }
    pp((x, z) => Math.abs(x - X) < bw / 2 && z > b0 - 2 && z < b1 + 2 ? Y + .4 : null); }
  // penjaga batu di kiri-kanan gerbang
  const kg = kingGeo(); await step(.8);
  for (const s of [-1, 1]) { const kx = X + s * 52, kz = gz + 40; g.box(kx, Y - 6, kz, 32, 20, 26, G2, 0, .94); g.box(kx, Y + 14, kz, 31, 2.5, 25, G3); wa(kx, kz, 33, 27); const k = mesh(kg, mats.statue); k.position.set(kx * K0, ty(Y + 16), tz(kz)); k.scale.setScalar(7.6 * K0); k.rotation.y = -s * .12; scene.add(k); }
  // rumah-rumah kota di dalam tembok
  const hs = [house(1), house(2), house(3)], hm = [[], [], []]; for (let ringR = 176; ringR < 276; ringR += 18) { const c = Math.floor(ringR * 6.283 / 17); for (let i = 0; i < c; i++) { const a = i / c * 6.283 + r() * .03, hx = X + Math.sin(a) * ringR, hz = Z + Math.cos(a) * ringR; if (Math.abs(hx - X) < 27 && hz > Z || r() < .1) continue; const s = 1.15 + r() * .55; hm[r() * 3 | 0].push(xf(hx * K0, Y, tz(hz), a + (r() < .5 ? 0 : Math.PI / 2) + (r() - .5) * .2, [s, s * (.9 + r() * .6), s])); wall(hx * K0, tz(hz), 10 * s, 10 * s, a); } }
  hm.forEach((m, i) => { scene.add(inst(hs[i][0], mats.plain, m)); });
  for (let z = -640; z < -470; z += 2) for (let x = -20; x <= 20; x += 2) st(x, z, 2, 2); for (let a = 0; a < 6.28; a += .012) for (let q = 160; q < 294; q += 3) st(X + Math.sin(a) * q, Z + Math.cos(a) * q, 2, 2, 255, 1); for (let x = -70; x <= 70; x += 2) for (let z = -506; z < -452; z += 2) st(x, z, 2, 2);
  // air mancur alun-alun
  for (const s of [-1, 1]) { const fx = X + s * 15, fz = Z + 236; g.cyl(fx, Y - 1, fz, 4.6, 4.6, 1.9, 16, G3); g.cyl(fx, Y + .9, fz, 4.1, 4.1, .06, 16, '#24465a'); g.cyl(fx, Y, fz, .6, .45, 2.8, 8, G2); g.cyl(fx, Y + 2.7, fz, .4, 1.7, .6, 12, G3); ci(fx, fz, 4.9); }
  for (const q of [g, w, wood]) { for (let i = 1; i < q.p.length; i += 3) q.p[i] = ty(TALL(q.p[i])); for (let i = 0; i < q.p.length; i += 3) { q.p[i] *= K0; q.p[i + 2] = tz(q.p[i + 2]); } }
  scene.add(mesh(g.build(), mats.castle), mesh(w.build(), mats.win, { cast: false, far: false }), mesh(wood.build(), mats.plain));
  const f = inst(banner(), mats.flag, flags.map(([x, y, z, a, b]) => xf(x * K0, ty(TALL(y)), tz(z), 0, [a * K0 * (b > 20 ? 1.12 : 1), b * K0 * (b > 20 ? 1.35 : 1), a * K0]))); f.frustumCulled = false; scene.add(f);
  await step(1); return kg;
}

// ---------- rumah desa ----------
export function house(seed) {
  const r = rng(seed * 77), g = new Geo(), W = 7 + r() * 1.5, D = 9 + r() * 2.5, h = 5.6 + r() * 1.4, pl = ['#c9b995', '#b7a684', '#cfc4a8'][seed % 3], tim = '#3d2a1c', rf = ['#4a3f3a', '#5a3a2c', '#3f444c'][seed % 3], ov = .7;
  g.box(0, -2, 0, W + .4, 3.4, D + .4, '#77756e'); g.box(0, 1.4, 0, W, h - 1.4, D, pl); g.box(0, h * .54, 0, W + .7, .35, D + .7, tim); g.box(0, h - .3, 0, W + .5, .4, D + .5, tim);
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * W / 2, 1.2, b * D / 2, .42, h - 1.2, .42, tim);
  for (const s of [-1, 1]) { for (const u of [-.22, .22]) { g.box(u * W, 1.4, s * D / 2, .26, h - 1.4, .3, tim); } for (let i = -1; i <= 1; i++) g.box(s * W / 2, 1.4, i * D * .25, .3, h - 1.4, .26, tim); g.box(-W * .36, 2.2, s * (D / 2 + .06), 1.1, 1.3, .12, r() < .6 ? '#e8a24a' : '#1f2b38'); g.box(W * .36, 2.2, s * (D / 2 + .06), 1.1, 1.3, .12, '#1f2b38'); for (const z of [-.13, .13]) g.box(s * (W / 2 + .06), h * .54 + .8, z * D * 1.9, .12, 1.2, 1, '#e0a050'); }
  g.box(0, .2, D / 2 + .1, 1.6, 2.6, .25, '#5b3f28'); g.box(0, 2.8, D / 2 + .1, 2, .3, .4, tim); g.box(0, -.6, D / 2 + .9, 2.4, .9, 1.4, '#77756e');
  const rh = W * .95; g.roof(0, h, 0, W + ov * 2 + .6, rh, D + ov * 2, rf); g.roof(0, h - .28, 0, W + ov * 2 + .2, rh, D + ov * 2 - .5, tim); g.box(W * .24, h + 1, -D * .22, 1.2, rh + 1, 1.2, '#6f6c66'); g.box(W * .24, h + rh + 1.8, -D * .22, 1.5, .4, 1.5, '#55524d');
  if (seed % 2) { g.box(W / 2 + 1, h * .54, D * .1, 2.4, h * .46, 3.4, pl); g.roof(W / 2 + 1, h, D * .1, 3.8, 2.2, 4, rf, Math.PI / 2); }
  return [g.build(), W, D];
}
export function village(scene) {
  const r = rng(21), hs = [house(4), house(5), house(6)], m = [[], [], []], smoke = [], spots = [[24, 300, -1.7], [28, 362, -1.4], [52, 322, 3.0], [58, 374, 3.14], [84, 326, 3.3], [92, 380, 3.0], [-26, 292, 1.5], [-30, 352, 1.7], [-58, 340, 3.14], [-62, 294, 0], [-92, 344, 3.1], [-34, 384, 1.6], [30, 402, -1.6], [120, 330, 3.2], [118, 390, 3.1], [-24, 258, 1.4], [16, 262, -1.7]];
  for (const [x, z, a] of spots) { const k = r() * 3 | 0, s = 1 + r() * .22, y = height(x, z); m[k].push(xf(x, y, z, a, s)); wall(x, z, hs[k][1] * s + .6, hs[k][2] * s + .6, a); stamp(x, z, 6, 2, 130, 2); if (r() < .7) smoke.push([x + Math.cos(a) * 1.8, y + 15 * s, z - Math.sin(a) * 1.8]); }
  m.forEach((q, i) => scene.add(inst(hs[i][0], mats.plain, q)));
  // kincir angin di bukit kecil
  const wx = 150, wz = 262, y = height(wx, wz), g = new Geo(); g.cyl(0, -2, 0, 6.4, 4.6, 20, 10, '#a79c86'); g.cyl(0, 17.5, 0, 5.4, 5.2, 1, 10, '#3d2a1c'); g.cyl(0, 18.5, 0, 5.4, 0, 7.5, 10, '#4a3f3a'); g.box(0, 0, 6, 2, 3.4, 1, '#4b3422'); for (const [a, h] of [[0, 9], [2, 12], [4, 7]]) g.box(Math.sin(a) * 5.2, h, Math.cos(a) * 5.2, 1.2, 1.8, .5, '#1f2b38', a); g.box(0, 18.6, 5.5, .8, .8, 4, '#3d2a1c'); const wm = mesh(g.build(), mats.plain); wm.position.set(wx, y, wz); wm.rotation.y = 2.4; scene.add(wm); circle(wx, wz, 6.6);
  const s = new Geo(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, q = new Geo(); q.box(0, 0, 0, .4, 15, .4, '#3d2a1c'); q.box(1.2, 2.5, 0, 2.3, 12, .1, '#d9cfb4'); for (let k = 0; k < 7; k++) q.box(1.1, 2.6 + k * 1.95, .05, 2.6, .16, .2, '#3d2a1c'); s.add(q.build(), new THREE.Matrix4().makeRotationZ(a)); } const sails = mesh(s.build(), mats.plain, { far: false }); sails.position.set(0, 19, 7.8); wm.add(sails);
  // sumur, pagar, gerobak
  const p = new Geo(), at = (x, z) => height(x, z); { const x = 13, z = 316, h = at(x, z); p.cyl(x, h - 1, z, 1.5, 1.5, 2, 10, '#807d76'); p.cyl(x, h + .9, z, 1.2, 1.2, .12, 10, '#16222c'); for (const s of [-1, 1]) p.box(x + s * 1.3, h, z, .2, 3.4, .2, '#3d2a1c'); p.roof(x, h + 3.2, z, 3.4, 1.1, 2.4, '#4a3f3a'); circle(x, z, 1.7); }
  for (const [x0, z0, x1, z1] of [[-110, 372, -48, 368], [-48, 368, -44, 400], [70, 300, 134, 304], [134, 304, 138, 352], [-90, 268, -44, 262]]) { const L = Math.hypot(x1 - x0, z1 - z0), n = L / 3 | 0, a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n), h = at(x, z); p.box(x, h - .4, z, .2, 1.7, .2, '#5a4532', i); if (i < n) for (const y of [.5, 1]) p.box(x + (x1 - x0) / n / 2, (h + at(lerp(x0, x1, (i + 1) / n), lerp(z0, z1, (i + 1) / n))) / 2 + y, z + (z1 - z0) / n / 2, 3.1, .13, .1, '#6b533c', a); } }
  { const x = -12, z = 309, h = at(x, z); p.box(x, h + .9, z, 2, .15, 3.6, '#5a4532', .5); for (const s of [-1, 1]) p.box(x + s * .95, h + 1, z - s * .5, .1, .7, 3.6, '#6b533c', .5); for (const q of [[-1.1, .3], [1.1, -.9]]) { const c = new THREE.TorusGeometry(.65, .09, 6, 18); p.add(c, xf(x + q[0], h + .7, z + q[1], .5 + Math.PI / 2), '#3d2a1c'); } for (let i = 0; i < 5; i++) p.cyl(x - .4 + (i % 2) * .8, h + 1, z - 1 + i * .5, .38, .3, .8, 8, '#8a6a42'); circle(x, z, 1.9); }
  for (const [x, z] of [[8, 300], [-9, 344], [40, 344], [20, 338]]) { const h = at(x, z); p.cyl(x, h - .2, z, .5, .42, 1.2, 9, '#6b4a2c'); p.cyl(x + .9, h - .2, z + .3, .4, .36, .9, 9, '#7a5836'); circle(x, z, .6); }
  scene.add(mesh(p.build(), mats.plain, { far: false })); return { sails, smoke };
}

// ---------- akuaduk kuno, reruntuhan, ksatria ----------
export async function wonders(scene, step) {
  const g = new Geo(), r = rng(9), c = '#a09b8c', c2 = '#8b8779', a0 = [250, -345], a1 = [815, 60], n = 15, dx = a1[0] - a0[0], dz = a1[1] - a0[1], L = Math.hypot(dx, dz) / n, rot = Math.atan2(-dz, dx), top = 132;
  const arch = (() => { const s = new THREE.Shape(), a = L / 2; s.moveTo(-a, 0); s.lineTo(-a, 34); s.lineTo(a, 34); s.lineTo(a, 0); s.lineTo(a - 5, 0); s.quadraticCurveTo(a - 5, 17, 0, 25); s.quadraticCurveTo(-a + 5, 17, -a + 5, 0); return new THREE.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -4.5); })();
  for (let i = 0; i <= n; i++) { const x = a0[0] + dx * i / n, z = a0[1] + dz * i / n, y = height(x, z), br = [5, 6, 11, 14].includes(i), h = top - 34 - y; g.box(x, y - 8, z, 10, (br && i !== 6 ? h * (.35 + r() * .4) : h) + 8, 12, c2, rot, .93); g.box(x, y - 4, z, 14, 10, 16, c, rot, .9); wall(x, z, 13, 15, rot); if (!br || i === 6) g.box(x, top - 37, z, 12, 3, 13, c, rot);
    if (i < n && !br && ![5, 6, 11, 14].includes(i + 1)) { const mx = x + dx / n / 2, mz = z + dz / n / 2; g.add(arch, xf(mx, top - 34, mz, rot), c); g.box(mx, top, mz, L, 2, 11, c2, rot); for (const s of [-1, 1]) g.box(mx + Math.sin(rot) * s * 5, top + 2, mz + Math.cos(rot) * s * 5, L, 2.4, 1.2, c, rot); }
    else if (i < n) for (let k = 0; k < 7; k++) { const t = r(), bx = x + dx / n * t + (r() - .5) * 26, bz = z + dz / n * t + (r() - .5) * 26, s = 2.5 + r() * 7; g.box(bx, height(bx, bz) - s * .3, bz, s * 1.5, s, s, r() < .5 ? c : c2, r() * 6, .85); circle(bx, bz, s * .72, -99, height(bx, bz) + s * .7); } }
  // lingkaran reruntuhan kuil di padang rumput
  for (const [rx, rz, rr, k, hh] of [[-250, 40, 26, 10, 17], [260, 560, 20, 8, 13], [-330, 560, 30, 12, 21], [-60, -190, 0, 0, 0]]) { const y = height(rx, rz); for (let i = 0; i < k; i++) { const a = i / k * 6.283, x = rx + Math.sin(a) * rr, z = rz + Math.cos(a) * rr, yy = height(x, z), h = r() < .4 ? hh * (.25 + r() * .5) : hh; g.box(x, yy - 1, z, 3.6, 2.2, 3.6, c2, a); g.cyl(x, yy + 1, z, 1.35, 1.1, h, 10, c, a); circle(x, z, 1.9); if (h === hh) { g.box(x, yy + 1 + h, z, 3.4, 1.4, 3.4, c2, a); if (r() < .75) { const b = a + 3.1416 / k, q = rr * Math.cos(3.1416 / k); g.box(rx + Math.sin(b) * q, yy + h + 2.4, rz + Math.cos(b) * q, 2 * rr * Math.sin(3.1416 / k) + 2, 2.4, 3, c, b); } } } if (k) { g.cyl(rx, y - 1.4, rz, rr * .55, rr * .5, 2, 24, c2); stamp(rx, rz, rr * .5, 2); plats.push((x, z) => Math.hypot(x - rx, z - rz) < rr * .5 ? y + .6 : null); } }
  scene.add(mesh(g.build(), mats.castle)); await step(.3);
  const kg = sculpt(knightPrims(), .115, (x, y, z) => n3(x * 1.7, y * 1.7, z * 1.7) * .035 + Math.max(0, n3(x * .6 + 9, y * .6, z * .6) - .28) * .5), k = mesh(kg, mats.statue), s = 21; const kx = 850, kz = -500, ky = height(kx, kz) - 9; k.scale.setScalar(s); k.position.set(kx, ky, kz); k.rotation.y = -.42; scene.add(k);
  const R = (x, z) => [kx + (x * Math.cos(-.42) + z * Math.sin(-.42)) * s, kz + (-x * Math.sin(-.42) + z * Math.cos(-.42)) * s]; for (const [x, z, q] of [[1.6, 2.6, .8], [-1.4, 1.8, .9], [-1.4, 0, .9], [-1.4, -1.8, .7], [0, -.9, 1.9], [0, -3, 1.6], [-2, -3, 1.3], [2, -3, 1.3], [0, 4.05, .5]]) { const [a, b] = R(x, z); circle(a, b, q * s); }
  await step(1);
}

// ---------- papan penunjuk ----------
export function signs(scene) {
  const g = new Geo(), dist = (a, b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.08; return d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 50) * 50 + ' m'; };
  const Pp = Object.fromEntries(PLACES.map(p => [p.id, p])), S = [
    [5.5, 884, [['desa', [20, 800]]]], [6, 322, [['jembatan', [-20, 250]], ['rimba', [-120, 316]], ['danau', [120, 345]], ['bukit', [15, 410]]]], [23, 12, [['jembatan', [0, -100]], ['raksasa', [150, 0]], ['desa', [0, 110]]]],
    [-430, 232, [['rimba', [-560, 210]], ['desa', [-300, 280]]]], [570, 278, [['danau', [680, 285]], ['desa', [440, 303]]]], [652, -290, [['raksasa', [760, -410]], ['jembatan', [540, -200]]]], [9, -300, [['kota', [0, -420]], ['desa', [-8, -200]]]]];
  const planks = S.flatMap(s => s[2].map(a => [s, a])), cv = document.createElement('canvas'), W = 1024, h = 156; cv.width = W; cv.height = h * planks.length * 2; const c = cv.getContext('2d'); c.textBaseline = 'middle';
  const pos = [], uv = [], nor = [], idx = []; let row = 0; const rows = planks.length * 2;
  for (const [x, z, arms] of S) {
    const y = height(x, z); g.cyl(x, y - 1, z, .17, .13, 2.6 + arms.length * .56, 7, '#4b3725'); { const ty = y + 1.75 + arms.length * .56, ra = Math.atan2(-(arms[0][1][1] - z), arms[0][1][0] - x) + Math.PI / 2; g.roof(x, ty, z, 1.5, .62, 1.7, '#4a3a2c', ra); g.roof(x, ty + .09, z, 1.62, .66, 1.5, '#6a5640', ra); g.box(x, ty - .22, z, .12, .12, 1.3, '#3d2a1c', ra); } for (let i = 0; i < 4; i++) g.box(x + Math.sin(i * 1.7) * .35, y - .15, z + Math.cos(i * 1.7) * .35, .45, .4, .4, '#77756e', i); circle(x, z, .35);
    arms.forEach(([id, to], i) => {
      const a = Math.atan2(-(to[1] - z), to[0] - x), yy = y + 1.45 + (arms.length - 1 - i) * .56, m = new THREE.Matrix4().makeRotationY(a).setPosition(x, yy, z), b = new Geo(), Lp = 2.35, tilt = (i % 2 ? -.02 : .025);
      const sh = new THREE.Shape(); sh.moveTo(-.35, -.2); sh.lineTo(Lp, -.21); sh.lineTo(Lp + .28, 0); sh.lineTo(Lp, .21); sh.lineTo(-.35, .2); b.add(new THREE.ExtrudeGeometry(sh, { depth: .09, bevelEnabled: false }).translate(0, 0, .14).rotateZ(tilt), null, i % 2 ? '#6e5136' : '#7b5c3e'); g.add(b.build(), m);
      const t = Pp[id], d = dist([x, z], [t.x, t.z]);
      for (const f of [0, 1]) { const cy = row * h + h / 2; c.fillStyle = '#1c120a'; c.font = '600 96px "Grenze Gotisch",serif'; c.textAlign = f ? 'right' : 'left'; c.fillText(t.name, f ? W - 20 : 20, cy + 4, 740); c.font = '700 62px "Alegreya Sans",sans-serif'; c.textAlign = f ? 'left' : 'right'; c.fillText(d, f ? 20 : W - 20, cy + 6);
        const zz = f ? .135 : .235, k = pos.length / 3, q = f ? [[Lp - .02, -.18], [.02, -.18], [.02, .18], [Lp - .02, .18]] : [[.02, -.18], [Lp - .02, -.18], [Lp - .02, .18], [.02, .18]]; for (const [u, v] of q) { const p = new THREE.Vector3(u, v, zz).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt).applyMatrix4(m); pos.push(p.x, p.y, p.z); const N = new THREE.Vector3(0, 0, f ? -1 : 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), a); nor.push(N.x, N.y, N.z); }
        const v0 = 1 - (row + 1) / rows, v1 = 1 - row / rows; uv.push(0, v0, 1, v0, 1, v1, 0, v1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); row++; }
    });
  }
  scene.add(mesh(g.build(), mats.plain, { far: false })); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); scene.add(mesh(tg, lit({ map: t, transparent: true, depthWrite: false }, { bias: .5 }), { cast: false, far: false }));
}
