// Bentuk dunia: ketinggian, jalan, wilayah, terrain, rumput, air, langit
import { THREE, SUN, WORLD, HALF, CELL, N, U, clamp, lerp, smooth, noise, fbm, ridge, rng, lit, SKY, COMMON, noiseTexture } from './core.js';

export const CASTLE = { x: 0, z: -1050, y: 190, R: 450, S: 1.5, z0: -300 }, LAKE = { x: 880, z: 260, r: 250, y: 15 }, FOREST = { x: -930, z: 130, r: 500 }, MOAT = 2;
export const PLACES = [
  { id: 'bukit', name: 'Bukit Awal Senja', sub: 'Tempat para pengembara memulai', x: 0, z: 900, r: 150, tp: [0, 893, 0] },
  { id: 'desa', name: 'Desa Hollowmere', sub: 'Asap tungku di persimpangan jalan', x: 60, z: 330, r: 150, tp: [0, 352, 0] },
  { id: 'rimba', name: 'Rimba Ythra', sub: 'Pohon-pohon yang lebih tua dari kerajaan', x: FOREST.x, z: FOREST.z, r: 470, tp: [-452, 218, 1.6] },
  { id: 'danau', name: 'Danau Cermin Lune', sub: 'Air yang jatuh dari dunia atas', x: LAKE.x, z: LAKE.z, r: 330, tp: [585, 285, -1.5] },
  { id: 'raksasa', name: 'Ksatria Tertidur', sub: 'Ia berlutut, dan tak pernah bangkit', x: 850, z: -500, r: 240, tp: [640, -292, -.75] },
  { id: 'jembatan', name: 'Gerbang Valkarth', sub: 'Dibangun untuk sesuatu yang lebih besar dari manusia', x: 0, z: -440, r: 175, tp: [0, -285, 0] },
  { id: 'kota', name: 'Kota Takhta Valkarth', sub: 'Tiga ratus tahun tanpa raja', x: 0, z: -1040, r: 440, tp: [0, -690, 0] },
];
export const ROADS = [
  [[0, 915], [30, 790], [-36, 650], [24, 490], [0, 330]],
  [[0, 330], [-40, 190], [30, 20], [-14, -150], [0, -250], [0, -302]],
  [[0, 330], [-200, 312], [-420, 224], [-640, 205], [-790, 150], [-880, 170]],
  [[0, 330], [180, 356], [360, 300], [500, 300], [632, 276]],
  [[30, 20], [240, -30], [470, -150], [660, -310], [748, -400]],
  [[0, -548], [0, -640], [0, -800]],
].map(r => new THREE.CatmullRomCurve3(r.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'));

const SP = [[-520, 0], [-260, 0], [-150, -14], [20, 30], [190, -40]];
const spur = z => { for (let i = 0; i < 4; i++) if (z <= SP[i + 1][0]) { const t = smooth(SP[i][0], SP[i + 1][0], z); return lerp(SP[i][1], SP[i + 1][1], t); } return -40; };
export function rawHeight(x, z) {
  const e = Math.hypot(x, z);
  let h = 30 + fbm(x / 780 + 3.1, z / 780, 3) * 84 + fbm(x / 260, z / 260 + 8, 2) * 17 + noise(x / 55, z / 55) * 1.5;
  h = Math.max(h, 20 + (h - 20) * .25);
  let d = Math.hypot(x, z - 900); h = lerp(h, 84, (1 - smooth(40, 300, d)) * .95);
  d = Math.hypot(x - 40, z - 330); h = lerp(h, 34, 1 - smooth(110, 260, d));
  if (e > 1500) h += smooth(1500, 3600, e) * (fbm(x / 1300 + 9, z / 1300, 3) * 150 + 25);
  const m = smooth(4600, 7600, e); if (m > 0) h += m * Math.max(0, ridge(x / 1900 + 5, z / 1900 + 2, 5) * 900 - 130);
  // pegunungan hanya siluet kecil di cakrawala
  // danau dan tebing air terjun
  d = Math.hypot(x - LAKE.x, (z - LAKE.z) * .92) + fbm(x / 120, z / 120, 3) * 55; h = lerp(h, 3, 1 - smooth(185, 300, d));
  const cl = smooth(1118, 1158, x + fbm(x / 90, z / 90, 4) * 85 - Math.abs(z - LAKE.z) * .12) * (1 - smooth(330, 560, Math.abs(z - LAKE.z)));
  h += cl * (165 + fbm(x / 160, z / 160, 3) * 50);
  // hutan
  d = Math.hypot(x - FOREST.x, z - FOREST.z); const f = 1 - smooth(330, 560, d); h = lerp(h, 30 + fbm(x / 130, z / 130, 3) * 17, f * .9);
  // dataran ksatria
  d = Math.hypot(x - 850, z + 500); h = lerp(h, 46, (1 - smooth(120, 330, d)) * .9);
  // kastil di atas bukit batu, dengan punggungan rumput yang menanjak menuju jembatan
  d = Math.hypot(x - CASTLE.x, z - CASTLE.z); const Y = CASTLE.y, dn = d + fbm(x / 110, z / 110, 4) * 80 * smooth(526, 560, d) + 8;
  h = lerp(h, 46, (1 - smooth(740, 1150, d)) * .8); h = lerp(h, 100, 1 - smooth(570, 960, dn));
  h = Math.max(h, lerp(h, Y, 1 - smooth(528, 585, dn) * .82 - smooth(565, 625, dn) * .18));
  if (z > -520 && z < 190) { const c = spur(z), t = clamp((z + 282) / 440), hs = lerp(Y + .3, 44, t * t * .25 + t * .75), w = Math.abs(x - c) - lerp(26, 60, t) + noise(x / 45, z / 45) * 12, q = hs - Math.max(0, w) * lerp(1.05, .42, t) - Math.max(0, -316 - z) * 2.4; h = Math.max(h, q); const k = clamp(.5 + (q - h + 6) / 12); h += k * (1 - k) * 4; }
  if (d < 524) h = Y;
  return h;
}
export const H = new Float32Array((N + 1) * (N + 1)), mask = new Uint8Array(2048 * 2048 * 4);
export function height(x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - .001), v = clamp((z + HALF) / CELL, 0, N - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (N + 1) + i;
  const h00 = H[k], h10 = H[k + 1], h01 = H[k + N + 1], h11 = H[k + N + 2];
  return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
export function normalAt(x, z, o = new THREE.Vector3()) { return o.set(height(x - 3, z) - height(x + 3, z), 6, height(x, z - 3) - height(x, z + 3)).normalize(); }
const mi = (x, z) => ((clamp((z + HALF) / 2 | 0, 0, 2047)) * 2048 + clamp((x + HALF) / 2 | 0, 0, 2047)) * 4;
export const maskAt = (x, z, c) => mask[mi(x, z) + c] / 255;
export function stamp(x, z, r, c, val = 255, soft = 3) {
  for (let q = z - r - soft; q <= z + r + soft; q += 2) for (let p = x - r - soft; p <= x + r + soft; p += 2) { const d = Math.hypot(p - x, q - z), v = val * (1 - smooth(r - soft, r + soft, d)), i = mi(p, q) + c; if (v > mask[i]) mask[i] = v; }
}
export async function makeLand(step) {
  for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = rawHeight(i * CELL - HALF, j * CELL - HALF); if (j % 64 === 0) await step(j / N); }
  // ratakan tanah di bawah jalan
  const w = new Float32Array(H.length), t = new Float32Array(H.length);
  for (const c of ROADS) {
    const n = c.getLength() / 2 | 0, pts = c.getSpacedPoints(n), hs = pts.map(p => height(p.x, p.z));
    const s = hs.map((_, i) => { let a = 0, k = 0; for (let q = -10; q <= 10; q++) { const v = hs[i + q]; if (v !== undefined) { a += v; k++; } } return a / k; });
    pts.forEach((p, i) => {
      stamp(p.x, p.z, 2.6 + noise(i / 9, 3) * .8, 0, 255, 2.2);
      const I = Math.round((p.x + HALF) / CELL), J = Math.round((p.z + HALF) / CELL);
      for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const k = (J + b) * (N + 1) + I + a, d = Math.hypot((I + a) * CELL - HALF - p.x, (J + b) * CELL - HALF - p.z), f = 1 - smooth(5, 15, d); if (f > w[k]) { w[k] = f; t[k] = s[i]; } }
    });
  }
  for (let i = 0; i < H.length; i++) if (w[i] > 0) H[i] = lerp(H[i], t[i], w[i]);
  for (let j = 0; j < 2048; j++) for (let i = 0; i < 2048; i++) {
    const x = i * 2 - HALF, z = j * 2 - HALF, k = (j * 2048 + i) * 4, d = Math.hypot(x - FOREST.x, z - FOREST.z);
    if (d < 640) mask[k + 1] = 255 * (1 - smooth(380, 540, d + noise(x / 60, z / 60) * 90));
  }
  await step(1);
}
export function landTextures(renderer) {
  U.tNoise.value = noiseTexture();
  const S = N + 1, d = new Float32Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, l = H[k - (i > 0)], r = H[k + (i < N)], u = H[k - (j > 0 ? S : 0)], v = H[k + (j < N ? S : 0)], nx = l - r, nz = u - v, q = 1 / Math.hypot(nx, 8, nz); d.set([H[k], nx * q, nz * q, 0], k * 4); }
  const fl = renderer.extensions.has('OES_texture_float_linear');
  let t; if (fl) t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.FloatType); else { const h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]); t = new THREE.DataTexture(h, S, S, THREE.RGBAFormat, THREE.HalfFloatType); }
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.tH.value = t;
}
export function maskTexture() { const t = new THREE.DataTexture(mask, 2048, 2048); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.tMask.value = t; }

const TERR = {
  bias: 2.6, fcol: `
  vec2 p=vWP.xz; vec4 mk=texture2D(tMask,muv(p)); float nd=texture2D(tNoise,p/9.).g,ns=texture2D(tNoise,p/2.3).b,nl=texture2D(tNoise,p/120.).r;
  float dist=length(vWP-cameraPosition);
  vec3 c=grassCol(p)*mix(1.,.82+.36*ns,exp(-dist*.02));
  // batu di lereng curam
  vec2 rq=vec2((abs(wn.x)>abs(wn.z)?vWP.z:vWP.x),vWP.y);
  float r1=texture2D(tNoise,rq/vec2(90.,48.)).a,r2=texture2D(tNoise,rq/vec2(19.,9.)).r,r3=texture2D(tNoise,rq/vec2(260.,170.)).r;
  vec3 rock=mix(vec3(.105,.095,.082),vec3(.30,.275,.235),r1*.45+r2*.55)*(.7+.6*r3);
  float moss=smoothstep(.45,.62,r3+wn.y*.25); rock=mix(rock,vec3(.055,.105,.025),moss*.55*smoothstep(900.,300.,vWP.y));
  float st=smoothstep(.86,.72,wn.y+(nd-.5)*.16+(nl-.5)*.1); 
  float hi=smoothstep(330.,520.,vWP.y+nl*120.); float wd=smoothstep(.50,.60,texture2D(tNoise,p/1900.).r*.55+texture2D(tNoise,p/330.).r*.45)*smoothstep(1500.,2300.,length(p)); c=mix(c,vec3(.028,.060,.026)*(.7+.7*nd),wd*.85); c=mix(c,vec3(.10,.125,.055),hi*.8); st=max(st,hi*smoothstep(.93,.80,wn.y));
  c=mix(c,rock,st);
  float snow=smoothstep(330.,520.,vWP.y+(nl-.5)*240.+(r2-.5)*120.)*smoothstep(.45,.72,wn.y); c=mix(c,vec3(.74,.80,.88),snow);
  float sand=smoothstep(18.2,15.6,vWP.y+nd*1.6)*step(length(p-vec2(${LAKE.x}.,${LAKE.z}.)),420.); c=mix(c,vec3(.23,.20,.14)*(.7+.5*nd),sand);
  // jalan tanah
  float rd=smoothstep(.30,.62,mk.r+(nd-.5)*.55+(ns-.5)*.3); vec3 dirt=mix(vec3(.17,.12,.075),vec3(.34,.255,.165),clamp(nl*.4+nd*.35+ns*.35-.05,0.,1.)); float pb=texture2D(tNoise,p/1.1).b; dirt*=.82+.36*pb; dirt=mix(dirt,dirt*1.35,smoothstep(.66,.74,pb)*exp(-dist*.05)); dirt=mix(dirt,grassCol(p)*.8,smoothstep(.95,.7,mk.r)*.45); c=mix(c,dirt,rd);
  // pelataran batu
  if(mk.b>.01){vec3 pv=texture2D(tStone,p/14.).rgb*vec3(.36,.355,.34); c=mix(c,pv*(.7+.6*nl),smoothstep(.4,.6,mk.b+(nd-.5)*.3));}
  diffuseColor.rgb=c;` };
export function terrain(scene) {
  const mat = lit({}, TERR), Q = 64, chunks = [], steps = [1, 2, 4, 8, 16], V = Q + 1, idx = steps.map(s => {
    const a = [], q = (i, j) => j * V + i, sk = (e, i) => V * V + e * V + i;
    for (let j = 0; j < Q; j += s) for (let i = 0; i < Q; i += s) a.push(q(i, j), q(i, j + s), q(i + s, j), q(i + s, j), q(i, j + s), q(i + s, j + s));
    for (let i = 0; i < Q; i += s) { const f = (A, B, a1, b1) => a.push(A, B, a1, B, b1, a1, A, a1, B, B, a1, b1); f(q(i, 0), q(i + s, 0), sk(0, i), sk(0, i + s)); f(q(i, Q), q(i + s, Q), sk(1, i), sk(1, i + s)); f(q(0, i), q(0, i + s), sk(2, i), sk(2, i + s)); f(q(Q, i), q(Q, i + s), sk(3, i), sk(3, i + s)); }
    return new THREE.BufferAttribute(new Uint16Array(a), 1);
  });
  for (let cz = 0; cz < N / Q; cz++) for (let cx = 0; cx < N / Q; cx++) {
    const pos = new Float32Array((V * V + 4 * V) * 3), nor = new Float32Array(pos.length); let lo = 1e9, hi = -1e9;
    const put = (k, i, j, dy) => { const gi = cx * Q + i, gj = cz * Q + j, g = gj * (N + 1) + gi, h = H[g]; lo = Math.min(lo, h); hi = Math.max(hi, h); pos.set([gi * CELL - HALF, h - dy, gj * CELL - HALF], k * 3); const nx = H[g - (gi > 0)] - H[g + (gi < N)], nz = H[g - (gj > 0 ? N + 1 : 0)] - H[g + (gj < N ? N + 1 : 0)], q = 1 / Math.hypot(nx, 8, nz); nor.set([nx * q, 8 * q, nz * q], k * 3); };
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) put(j * V + i, i, j, 0);
    for (let i = 0; i < V; i++) { put(V * V + i, i, 0, 14); put(V * V + V + i, i, Q, 14); put(V * V + 2 * V + i, 0, i, 14); put(V * V + 3 * V + i, Q, i, 14); }
    const A = new THREE.BufferAttribute(pos, 3), B = new THREE.BufferAttribute(nor, 3), c = new THREE.Vector3((cx + .5) * Q * CELL - HALF, (lo + hi) / 2, (cz + .5) * Q * CELL - HALF);
    const gs = idx.map(ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', A); g.setAttribute('normal', B); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(c, Math.hypot(Q * CELL * .71, (hi - lo) / 2 + 14)); return g; });
    const m = new THREE.Mesh(gs[2], mat); m.receiveShadow = true; m.layers.enable(1); m.userData = { gs, c }; scene.add(m); chunks.push(m);
  }
  // pegunungan jauh
  const A = 420, B = 70, p = [], ix = []; for (let j = 0; j <= B; j++) { const r = 1880 + 6900 * Math.pow(j / B, 1.5); for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, ins = Math.max(Math.abs(x), Math.abs(z)) < HALF + 20; p.push(x, rawHeight(x, z) - (ins ? 40 : 0), z); if (i < A && j < B) { const k = j * (A + 1) + i; ix.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const far = new THREE.Mesh(g, lit({ side: THREE.DoubleSide }, TERR)); scene.add(far);
  return cam => { for (const m of chunks) { const d = Math.max(0, m.userData.c.distanceTo(cam) - 180), l = d < 260 ? 0 : d < 640 ? 1 : d < 1400 ? 2 : 3; m.geometry = m.userData.gs[l]; } };
}

// ---------- rumput ----------
export function grass(scene) {
  const layers = [], r = rng(5);
  const blade = (n, w, h, seg) => { const p = [], ix = []; for (let b = 0; b < n; b++) { const a = r() * 6.28, ox = (r() - .5) * w * 9 * (n > 1), oz = (r() - .5) * w * 9 * (n > 1), hh = h * (.65 + r() * .5), ln = .25 + r() * .45, s = p.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg, ww = w * (1 - t * t * .96) * .5, bx = Math.sin(a) * ln * t * t * hh, bz = Math.cos(a) * ln * t * t * hh; for (const q of i === seg ? [0] : [-1, 1]) p.push(ox + bx + Math.cos(a) * ww * q, t * hh, oz + bz - Math.sin(a) * ww * q); } for (let i = 0; i < seg; i++) { const k = s + i * 2; if (i === seg - 1) ix.push(k, k + 1, k + 2); else ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } return [p, ix]; };
  const add = (count, L, n, w, h, seg, kind = 0, inn = 0) => {
    const [p, ix] = kind ? flower() : blade(n, w, h, seg), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
    const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * L, r() * L, r(), r()], i * 4); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count;
    const uC = { value: new THREE.Vector2() };
    const m = lit({ side: THREE.DoubleSide }, {
      uniforms: { uC }, bias: .8,
      vs: `attribute vec4 aO; uniform vec2 uC; varying vec4 vG; varying vec2 vR;
      vec3 gP; vec3 gN;`,
      vnorm: `
      vec2 q=aO.xy+${L.toFixed(1)}*floor((uC-aO.xy)/${L.toFixed(1)}+.5); vec4 hh=texture2D(tH,(q+${HALF}.+${CELL / 2}.)/(${WORLD}.+${CELL}.)); vec4 mk=texture2D(tMask,muv(q));
      gN=vec3(hh.y,sqrt(max(0.,1.-hh.y*hh.y-hh.z*hh.z)),hh.z);
      float big=texture2D(tNoise,q/95.).r, t=position.y;
      vec2 e=abs(q-uC)/${(L / 2).toFixed(1)}; float ed=1.-smoothstep(.78,1.,max(e.x,e.y));
      float ok=ed*smoothstep(.5,2.3,distance(q,cameraPosition.xz))*${inn ? `smoothstep(${(inn * .55).toFixed(1)},${inn.toFixed(1)},distance(q,cameraPosition.xz))*` : ''}step(mk.r+aO.w*.35,.42)*step(mk.b,.2)*step(mk.a,.2)*step(aO.w,1.02-mk.g*.55)*smoothstep(.72,.86,gN.y)*step(${LAKE.y + 1.2},hh.x)*step(hh.x,260.);
      ${kind ? `float pt=smoothstep(.50,.60,texture2D(tNoise,q/60.+.17).g*.5+texture2D(tNoise,q/210.).r*.5); ok*=step(1.-aO.w,pt*.95)*(1.-mk.g*.8);` : ''}
      float sc=ok*(.65+aO.z*.6)*(.62+.85*smoothstep(.3,.7,big));
      float an=aO.z*6.283; mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an)); vec3 b=position*sc; b.xz=R*b.xz;
      vec2 wd=vec2(.86,.5); float gu=texture2D(tNoise,q/150.-wd*uTime*.055).r, fl=texture2D(tNoise,q/23.-wd*uTime*.16).g;
      float wi=smoothstep(.38,.72,gu)*1.05+(fl-.45)*.75; float bend=wi*b.y*b.y*${(kind ? .5 : .62 / Math.max(h, .5)).toFixed(2)};
      b.xz+=wd*bend; b.y-=abs(bend)*.35;
      vec2 pd=q-uPlayer.xz; float pl=length(pd); float pu=(1.-smoothstep(.25,1.15,pl))*step(abs(hh.x-uPlayer.y),1.6); b.xz+=pd/max(pl,.05)*pu*b.y*.9; b.y*=1.-pu*.6;
      gP=vec3(q.x,hh.x-.06,q.y)+b; vG=vec4(q,t,wi); vR=vec2(aO.z,big);
      objectNormal=normalize(gN+vec3(wd.x*wi*.35,0.,wd.y*wi*.35));`,
      vpos: `transformed=gP;`,
      fs: `varying vec4 vG; varying vec2 vR;`,
      fcol: kind ? `
      vec3 fc=vR.x<.34?vec3(.09,.17,.72):vR.x<.6?vec3(.78,.76,.68):vR.x<.82?vec3(.80,.52,.06):vec3(.45,.10,.42);
      diffuseColor.rgb=vG.z>.30?fc:vec3(.05,.12,.02); normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);`
        : `
      vec3 gc=grassCol(vG.xy); float tp=clamp(vG.z/${h.toFixed(2)},0.,1.);
      vec3 cc=gc*mix(.5,1.7,tp*tp*.6+tp*.4); cc=mix(cc,cc*vec3(1.35,1.18,.75),vR.x*.5*tp); cc+=vec3(.10,.115,.04)*max(vG.w-.35,0.)*tp;
      diffuseColor.rgb=cc; normal=normalize((viewMatrix*vec4(normalize(wn+vec3(0.,.0,0.)),0.)).xyz); if(!gl_FrontFacing){vec3 w2=(vec4(normal,0.)*viewMatrix).xyz; normal=normalize((viewMatrix*vec4(w2.x,abs(w2.y),w2.z,0.)).xyz);wn=(vec4(normal,0.)*viewMatrix).xyz;}
      vec3 vd=normalize(vWP-cameraPosition); glow=cc*pow(max(dot(vd,vec3(${SUN.x},${SUN.y},${SUN.z})),0.),3.)*tp*1.2;` });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; scene.add(me); layers.push({ me, g, count, L, uC });
  };
  const flower = () => { const p = [], ix = [], st = (x, z, h) => { const k = p.length / 3; p.push(x - .012, 0, z, x + .012, 0, z, x, h, z); ix.push(k, k + 1, k + 2); for (let i = 0; i < 5; i++) { const a = i * 1.257, b = a + .7, q = p.length / 3; p.push(x, h, z, x + Math.cos(a) * .058, h + .03, z + Math.sin(a) * .058, x + Math.cos(b) * .058, h + .03, z + Math.sin(b) * .058); ix.push(q, q + 1, q + 2); } }; st(0, 0, .55); st(.16, .1, .42); st(-.12, .15, .48); st(.05, -.17, .38); return [p, ix]; };
  add(52000, 44, 5, .034, .58, 2); add(46000, 120, 5, .075, .66, 2, 0, 15); add(46000, 360, 5, .26, .80, 1, 0, 46); add(9500, 90, 0, 0, 1, 1, 1);
  return { update(cam, dir) { for (const l of layers) l.uC.value.set(cam.x + dir.x * l.L * .38, cam.z + dir.z * l.L * .38); }, quality(q) { for (const l of layers) l.g.instanceCount = l.count * q | 0; } };
}

// ---------- langit ----------
export async function sky(scene, renderer, step, W = 3072) {
  const Hh = W / 4, rt = new THREE.WebGLRenderTarget(W, Hh, { depthBuffer: false }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
  const bake = new THREE.ShaderMaterial({
    depthTest: false, blending: THREE.NoBlending, uniforms: {}, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv; const vec3 S=vec3(${SUN.x},${SUN.y},${SUN.z});
    float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
    float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float den(vec3 p,bool hi){float y=(p.y-1100.)/1500.; if(y<0.||y>1.)return 0.; vec3 q=p/1500.; float cov=vn(vec3(p.xz/5200.+4.,1.5));
      float n=vn(q)*.5+vn(q*2.1+7.)*.27; n+=vn(q*4.7+3.)*.14; if(hi)n+=vn(q*10.)*.07+vn(q*21.)*.035; else n+=.05;
      float pr=smoothstep(0.,.07,y)*mix(1.,.0,pow(y,.8)); return clamp((n*pr*1.25+cov*.42-.80)*5.,0.,1.);}
    void main(){float a=vUv.x*6.28318,y=vUv.y*vUv.y;y=max(y,.0008);float c=sqrt(1.-y*y);vec3 d=vec3(cos(a)*c,y,sin(a)*c);
      vec3 col=vec3(0.);float T=1.; float R=150000.; // kelengkungan bumi agar awan turun ke cakrawala
      float b=R*y; float t0=sqrt(b*b+2.*R*1100.+1100.*1100.)-b,t1=min(sqrt(b*b+2.*R*2600.+2600.*2600.)-b,t0+9000.);
      if(t0<26000.){float n=70.,dt=(t1-t0)/n,t=t0+dt*h31(vec3(gl_FragCoord.xy,1.));
        for(int i=0;i<70;i++){vec3 p=d*t;p.y+=dot(p.xz,p.xz)/(2.*R);float q=den(p,true);
          if(q>.01){float l=0.;l+=den(p+S*90.,true)*90.;l+=den(p+S*240.,false)*200.;l+=den(p+S*560.,false)*380.;float sh=exp(-l*.0052);float hy=clamp((p.y-1100.)/1100.,0.,1.);
            vec3 cc=mix(vec3(.50,.62,.78),vec3(.78,.85,.93),hy); cc=mix(cc,vec3(1.04,1.01,.96),sh); cc=mix(cc,vec3(.76,.86,.94),1.-exp(-t/19000.));
            float al=1.-exp(-q*dt*.0075); col+=T*al*cc; T*=1.-al; if(T<.02)break;} t+=dt;}
        float fd=smoothstep(26000.,17000.,t0); col*=fd; T=mix(1.,T,fd);}
      gl_FragColor=vec4(col,1.-T);}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bake), s = new THREE.Scene(), c = new THREE.Camera(); q.frustumCulled = false; s.add(q);
  rt.scissorTest = true; const T = 24, ac = renderer.autoClear; renderer.autoClear = false; for (let i = 0; i < T; i++) { rt.scissor.set(Math.floor(i * W / T), 0, Math.ceil(W / T) + 1, Hh); renderer.setRenderTarget(rt); renderer.render(s, c); renderer.setRenderTarget(null); if (i % 2) await step(i / T); } rt.scissorTest = false; renderer.autoClear = ac;
  U.tCloud.value = rt.texture;
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...{ mist: { value: 0 }, mistC: { value: new THREE.Color() } } }, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD;uniform sampler2D tCloud;uniform float uTime,mist;uniform vec3 mistC;${SKY}${CLOUDF}
    void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float s=dot(d,SUND);c=mix(c,vec3(1.,.97,.88),smoothstep(.99965,.9998,s));vec4 k=clouds(d);c=c*(1.-k.a)+k.rgb;c+=vec3(1.,.85,.6)*(pow(max(s,0.),900.)*.5+pow(max(s,0.),90.)*.14);
    c=mix(c,mistC,mist*exp(-max(d.y,0.)*2.2)); gl_FragColor=vec4(c,1.);}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); dome.frustumCulled = false; dome.renderOrder = 5; scene.add(dome); return m;
}
const CLOUDF = `vec4 clouds(vec3 d){if(d.y<.001)return vec4(0.);float u=atan(d.z,d.x)/6.28318+uTime*.00012;return textureLod(tCloud,vec2(u,sqrt(d.y)),0.);}`;

// ---------- air ----------
export function water(scene) {
  const mk = (geo, y, lake) => {
    const m = new THREE.ShaderMaterial({
      fog: true, transparent: true, uniforms: { ...U, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
      vertexShader: `varying vec3 vW;varying vec3 vFogV;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vFogV=mv.xyz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vW;uniform highp sampler2D tH;uniform sampler2D tCloud;${COMMON}
      #include <fog_pars_fragment>
      ${CLOUDF}
      float hf(vec2 p){return texture2D(tH,(p+${HALF + CELL / 2}.)/${WORLD + CELL}.).x;}
      void main(){vec2 p=vW.xz;vec3 V=vW-cameraPosition;float L=length(V);V/=L;float dp=vW.y-hf(p);
        vec2 a=texture2D(tNoise,p/19.+uTime*vec2(.012,.007)).rg,b=texture2D(tNoise,p/7.-uTime*vec2(.017,.011)).gr,c=texture2D(tNoise,p/73.+uTime*.004).rg;
        vec2 w=(a+b-1.)*.10+(c-.5)*.08; w*=1./(1.+L*.004); vec3 n=normalize(vec3(w.x,1.,w.y)); vec3 r=reflect(V,n); r.y=abs(r.y)+.004;
        vec3 sk=skyCol(r); vec4 k=clouds(r); sk=sk*(1.-k.a)+k.rgb;
        float t=6.,hit=0.; vec3 q; for(int i=0;i<16;i++){q=vW+r*t; float e=hf(q.xz); if(q.y<e){hit=1.;break;} t*=1.42; if(t>1500.)break;}
        if(hit>.5){float f=1.-exp(-t*.0011); vec3 gc=pow(grassCol(q.xz)*1.6+vec3(.02,.03,.03),vec3(.4545)); gc=mix(gc,vec3(.36,.40,.41),.45); sk=mix(gc*.82,skyCol(vec3(r.x,.03,r.z)),f);}
        float fr=.04+.96*pow(1.-max(dot(-V,n),0.),4.5);
        vec3 deep=mix(vec3(.20,.46,.44),vec3(.035,.17,.22),1.-exp(-dp*.32)); vec3 col=mix(deep,sk,clamp(fr+.10,0.,1.));
        col+=vec3(1.,.94,.8)*pow(max(dot(r,SUND),0.),420.)*1.4*cloudShade(vW);
        float fo=smoothstep(1.1,.0,dp+(a.x-.5)*1.5)*.55; ${lake ? `float wf=smoothstep(60.,8.,min(distance(p,vec2(1088.,215.)),distance(p,vec2(1092.,318.))))*(.4+.9*b.x); fo=max(fo,wf*.8);` : ''} col=mix(col,vec3(.93,.97,.98),fo*smoothstep(.35,.6,b.y+.1));
        gl_FragColor=vec4(col,smoothstep(0.,.5,dp)*mix(.78,1.,smoothstep(0.,3.,dp)+fr));
        #include <fog_fragment>
      }` }); const o = new THREE.Mesh(geo, m); o.position.y = y; o.renderOrder = 6; scene.add(o); return m;
  };
  const d = new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2); mk(d, LAKE.y, true).name = 'lake'; scene.children.at(-1).position.set(LAKE.x, LAKE.y, LAKE.z);
}
