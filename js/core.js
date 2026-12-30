// Dasar bersama: noise, material, cahaya, kabut udara, pemahat SDF, penyusun geometri
import * as THREE from 'three';
export { THREE };
export const SUN = new THREE.Vector3(-0.66, 0.55, 0.51).normalize();
export const WORLD = 4096, HALF = 2048, CELL = 4, N = 1024;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- noise ----------
const P = new Uint8Array(512), R0 = rng(7);
{ const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = R0() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const GX = [1, -1, 1, -1, 1.41, -1.41, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1.41, -1.41];
export function noise(x, y, w = 256) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const m = v => ((v % w) + w) % w & 255, x0 = m(X), x1 = m(X + 1), y0 = m(Y), y1 = m(Y + 1);
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (a, b, dx, dy) => { const h = P[P[a] + b] & 7; return GX[h] * dx + GY[h] * dy; };
  return lerp(lerp(g(x0, y0, fx, fy), g(x1, y0, fx - 1, fy), u), lerp(g(x0, y1, fx, fy - 1), g(x1, y1, fx - 1, fy - 1), u), v) * 0.75;
}
export function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s; }
export function ridge(x, y, o = 5) { let s = 0, a = .5, p = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x, y)) * 1.7; const r = n * n * p; s += a * r; p = clamp(r * 1.4); x = x * 2.07 + 31; y = y * 2.07 + 11; a *= .5; } return s; }
export const n3 = (x, y, z) => (noise(x + z * .71, y - z * .37) + noise(y + 40.3, z + x * .31) + noise(z - 21.7 + y * .53, x)) / 2;

// tekstur noise berulang: R halus, G sedang, B kasar, A butiran
export function noiseTexture(S = 512) {
  const d = new Uint8Array(S * S * 4);
  const f = (x, y, b, o) => { let s = 0, a = .6; for (let i = 0; i < o; i++) { s += a * noise(x * b / S + i * 37, y * b / S + i * 11, b); b *= 2; a *= .55; } return s; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    d[i] = clamp(.5 + f(x, y, 4, 5) * .8) * 255; d[i + 1] = clamp(.5 + f(x + 99, y, 16, 4) * .8) * 255;
    d[i + 2] = clamp(.5 + f(x, y + 77, 64, 2) * .9) * 255; d[i + 3] = clamp(1 - Math.abs(f(x, y, 8, 5)) * 2.6) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- uniform bersama ----------
export const U = {
  uTime: { value: 0 }, tNoise: { value: null }, tH: { value: null }, tMask: { value: null }, tStone: { value: null },
  tFar: { value: null }, uFarM: { value: new THREE.Matrix4() }, uPlayer: { value: new THREE.Vector3() }, tCloud: { value: null }
};
const v3 = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
export const SKY = `
const vec3 SUND=${v3(SUN)};
vec3 skyCol(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(vec3(.74,.86,.94),vec3(.42,.67,.92),smoothstep(0.,.22,y));
  c=mix(c,vec3(.13,.36,.74),smoothstep(.12,.95,y));
  float s=max(dot(d,SUND),0.);
  c+=vec3(.20,.13,.04)*pow(s,5.)+vec3(.28,.2,.1)*pow(s,40.);
  c=mix(c,vec3(.60,.74,.88),.35*max(-dot(normalize(d.xz+1e-4),normalize(SUND.xz)),0.)*(1.-smoothstep(0.,.3,y)));
  return min(c,vec3(1.));
}`;
const FOGF = `
vec3 airFog(vec3 c,vec3 fd,vec3 cam,vec3 mistCol,float mist){
  float L=length(fd); fd/=max(L,1e-4);
  float k=fd.y/95.; k=abs(k)<1e-5?1e-5:k;
  float low=.00052*exp(-max(cam.y,0.)/95.)*(1.-exp(-clamp(L*k,-20.,20.)))/k;
  float f=1.-exp(-(max(L-60.,0.)*.00013+low));
  vec3 h=skyCol(normalize(vec3(fd.x,max(fd.y,0.)*.55+.015,fd.z)));
  c=mix(c,h*vec3(.93,.97,1.),f);
  float m=1.-exp(-mist*L*exp(-max(cam.y+fd.y*L*.5-40.,0.)*.014));
  return mix(c,mistCol,m);
}`;
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogV;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogV=mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogV;
${SKY}${FOGF}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb=airFog(gl_FragColor.rgb,(vec4(vFogV,0.)*viewMatrix).xyz,cameraPosition,fogColor,fogDensity);
#endif`;

export const COMMON = `
uniform float uTime; uniform sampler2D tNoise,tMask,tStone; uniform vec3 uPlayer;
vec2 muv(vec2 p){return (p+${HALF}.)/${WORLD}.;}
vec3 grassCol(vec2 p){
  float a=texture2D(tNoise,p/710.).r,b=texture2D(tNoise,p/150.+.3).r,c=texture2D(tNoise,p/37.).g;
  vec3 g=mix(vec3(.050,.112,.024),vec3(.128,.196,.040),smoothstep(.3,.7,a*.6+b*.4));
  g=mix(g,vec3(.27,.255,.075),smoothstep(.56,.78,b*.75+c*.25)*.6);
  float fo=texture2D(tMask,muv(p)).g;
  return mix(g*(.82+.36*c),vec3(.022,.062,.022)*(.7+.7*c),fo*.92);
}
float cloudShade(vec3 p){
  vec2 q=p.xz+SUNH*p.y; float n=texture2D(tNoise,q/2600.+uTime*vec2(.0021,.0007)).r;
  return 1.-.62*smoothstep(.52,.64,n);
}`.replace('SUNH', `vec2(${(-SUN.x / SUN.y).toFixed(3)},${(-SUN.z / SUN.y).toFixed(3)})`);

const lightsChunk = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sunMask;');
// material Lambert dengan bayangan jauh, bayangan awan, dan sisipan shader
let uid = 0;
export function lit(params = {}, o = {}) {
  const m = new THREE.MeshLambertMaterial(params), key = 'k' + uid++;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform highp sampler2D tH;${COMMON}\n${o.vs || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vnorm || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vpos || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        {vec4 w_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        w_=instanceMatrix*w_;
        #endif
        vWP=(modelMatrix*w_).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform highp sampler2DShadow tFar;uniform mat4 uFarM;${COMMON}
      float farShade(vec3 p){vec3 q=(uFarM*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998))))return 1.;
        float e=.00026; return .25*(texture(tFar,q+vec3(e,e*.4,0.))+texture(tFar,q+vec3(-e*.4,e,0.))+texture(tFar,q+vec3(-e,-e*.4,0.))+texture(tFar,q+vec3(e*.4,-e,0.)));}
      ${o.fs || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 glow=vec3(0.);
        ${o.fcol || ''}
        float sunMask=cloudShade(vWP)*farShade(vWP+wn*${(o.bias ?? 2.2).toFixed(2)});`)
      .replace('#include <lights_fragment_begin>', lightsChunk)
      .replace('#include <opaque_fragment>', `outgoingLight+=glow;\n#include <opaque_fragment>`);
    o.patch?.(s);
  };
  return m;
}

// ---------- penyusun geometri dengan warna per-vertex ----------
const C = new THREE.Color();
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, col, col2) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); C.set(col); this.c.push(C.r, C.g, C.b, C.r, C.g, C.b, C.r, C.g, C.b);
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // balok: pusat x,z ; dasar y ; top = skala atas
  box(x, y, z, w, h, d, col = '#8a8780', rot = 0, top = 1) {
    const cs = Math.cos(rot), sn = Math.sin(rot), f = (a, b, yy, k) => { const u = a * w / 2 * k, v = b * d / 2 * k; return [x + u * cs + v * sn, y + yy, z - u * sn + v * cs]; };
    const b = [f(-1, 1, 0, 1), f(1, 1, 0, 1), f(1, -1, 0, 1), f(-1, -1, 0, 1)], t = [f(-1, 1, h, top), f(1, 1, h, top), f(1, -1, h, top), f(-1, -1, h, top)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(b[i], b[j], t[j], t[i], col); }
    if (top > .01) this.quad(t[0], t[1], t[2], t[3], col); this.quad(b[3], b[2], b[1], b[0], col); return this;
  }
  cyl(x, y, z, r0, r1, h, n, col, rot = 0) {
    const f = (i, r, yy) => { const a = rot + i / n * Math.PI * 2; return [x + Math.sin(a) * r, yy, z + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { if (r1 > .01) { this.quad(f(i, r0, y), f(i + 1, r0, y), f(i + 1, r1, y + h), f(i, r1, y + h), col); this.tri([x, y + h, z], f(i, r1, y + h), f(i + 1, r1, y + h), col); } else { this.tri(f(i, r0, y), f(i + 1, r0, y), [x, y + h, z], col); if (r0 > 2) this.tri([x, y, z], f(i + 1, r0, y), f(i, r0, y), col); } } return this;
  }
  // atap pelana sepanjang sumbu z lokal
  roof(x, y, z, w, h, d, col, rot = 0) {
    const cs = Math.cos(rot), sn = Math.sin(rot), f = (u, yy, v) => [x + u * cs + v * sn, y + yy, z - u * sn + v * cs], a = w / 2, b = d / 2;
    this.quad(f(a, 0, b), f(a, 0, -b), f(0, h, -b), f(0, h, b), col); this.quad(f(-a, 0, -b), f(-a, 0, b), f(0, h, b), f(0, h, -b), col);
    this.tri(f(-a, 0, b), f(a, 0, b), f(0, h, b), col); this.tri(f(a, 0, -b), f(-a, 0, -b), f(0, h, -b), col); this.quad(f(-a, 0, -b), f(a, 0, -b), f(a, 0, b), f(-a, 0, b), col); return this;
  }
  // jendela lancip menempel di dinding; ang = arah hadap
  win(x, y, z, w, h, ang, col, off = .5) {
    const cs = Math.cos(ang), sn = Math.sin(ang), f = (u, v) => [x + u * cs + sn * off, y + v, z - u * sn + cs * off], a = w / 2, k = h - w * .9;
    const pts = [f(-a, 0), f(a, 0), f(a, k), f(a * .62, k + w * .5), f(0, h), f(-a * .62, k + w * .5), f(-a, k)];
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], col); return this;
  }
  add(g, m, col) {
    g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); const P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color?.array; C.set(col || '#fff');
    for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); }
    for (let i = 0; i < P.length; i += 3) K ? this.c.push(K[i], K[i + 1], K[i + 2]) : this.c.push(C.r, C.g, C.b); return this;
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
export const xf = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

// ---------- pemahat: SDF -> mesh (surface nets) ----------
// prim: {a,b,ra,rb} kerucut bulat | {e:[rx,ry,rz],a} elipsoid | {x:[hx,hy,hz],a,r,ry,rx,rz} balok ; k = kehalusan sambungan
export function sculpt(prims, cell, warp) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of prims) {
    if (p.x) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ')).invert(); p.m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements; }
    const r = p.x ? Math.hypot(...p.x) + (p.r || 0) : p.e ? Math.max(...p.e) : Math.max(p.ra, p.rb);
    for (const q of [p.a, p.b || p.a]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r); hi[i] = Math.max(hi[i], q[i] + r); }
    p.k ??= .2; if (p.b) { p.d = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]]; p.l = p.d[0] ** 2 + p.d[1] ** 2 + p.d[2] ** 2 || 1e-9; }
  }
  const one = (p, x, y, z) => {
    x -= p.a[0]; y -= p.a[1]; z -= p.a[2];
    if (p.b) { const t = clamp((x * p.d[0] + y * p.d[1] + z * p.d[2]) / p.l); return Math.hypot(x - p.d[0] * t, y - p.d[1] * t, z - p.d[2] * t) - lerp(p.ra, p.rb, t); }
    if (p.e) { const a = Math.hypot(x / p.e[0], y / p.e[1], z / p.e[2]), b = Math.hypot(x / p.e[0] ** 2, y / p.e[1] ** 2, z / p.e[2] ** 2); return b < 1e-6 ? -Math.min(...p.e) : a * (a - 1) / b; }
    const m = p.m, u = Math.abs(m[0] * x + m[4] * y + m[8] * z) - p.x[0], v = Math.abs(m[1] * x + m[5] * y + m[9] * z) - p.x[1], w = Math.abs(m[2] * x + m[6] * y + m[10] * z) - p.x[2];
    return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - (p.r || 0);
  };
  const F = (x, y, z) => { let d = 1e9; for (const p of prims) { const e = one(p, x, y, z); if (p.cut) { d = Math.max(d, -e); continue; } const h = clamp(.5 + .5 * (d - e) / p.k); d = d > 1e8 ? e : lerp(d, e, h) - p.k * h * (1 - h); } return warp ? d + warp(x, y, z) : d; };
  const n = [0, 1, 2].map(i => { lo[i] -= cell * 2; return Math.ceil((hi[i] + cell * 2 - lo[i]) / cell) + 1; }), [X, Y, Z] = n, D = new Float32Array(X * Y * Z), id = (i, j, k) => i + X * (j + Y * k);
  const B = 6;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const d = F(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell), skip = Math.abs(d) > B * cell * 1.7;
    for (let c = k; c < Math.min(k + B, Z); c++) for (let b = j; b < Math.min(j + B, Y); b++) for (let a = i; a < Math.min(i + B, X); a++) D[id(a, b, c)] = skip ? d : F(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
  }
  const V = new Int32Array(X * Y * Z).fill(-1), pos = [], nor = [], col = [], idx = [], e = cell * .5;
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const c = []; let m = 0; for (let q = 0; q < 8; q++) { const v = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(v); if (v < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue; let sx = 0, sy = 0, sz = 0, ct = 0;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) if (!(q & b) && (c[q] < 0) !== (c[q | b] < 0)) { const t = c[q] / (c[q] - c[q | b]); sx += (q & 1) + (b === 1 ? t : 0); sy += (q >> 1 & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0); ct++; }
    const x = lo[0] + (i + sx / ct) * cell, y = lo[1] + (j + sy / ct) * cell, z = lo[2] + (k + sz / ct) * cell;
    V[id(i, j, k)] = pos.length / 3; pos.push(x, y, z);
    const gx = F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; nor.push(gx / l, gy / l, gz / l);
    let bd = 1e9, bc = '#fff'; for (const p of prims) if (!p.cut) { const q = one(p, x, y, z) - (p.pr || 0); if (q < bd) { bd = q; bc = p.c || '#fff'; } } C.set(bc); col.push(C.r, C.g, C.b);
  }
  const ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) for (let a = 0; a < 3; a++) {
    const s = D[id(i, j, k)] < 0, t = D[id(i + ax[a][0], j + ax[a][1], k + ax[a][2])] < 0; if (s === t) continue;
    const u = ax[(a + 1) % 3], v = ax[(a + 2) % 3], g = (p, q) => V[id(i - u[0] * p - v[0] * q, j - u[1] * p - v[1] * q, k - u[2] * p - v[2] * q)];
    const A = g(0, 0), Bq = g(1, 0), Cc = g(1, 1), Dd = g(0, 1); if (A < 0 || Bq < 0 || Cc < 0 || Dd < 0) continue;
    s ? idx.push(A, Bq, Cc, A, Cc, Dd) : idx.push(A, Cc, Bq, A, Dd, Cc);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
// layer: 1 = pelempar bayangan padat, 2 = daun
export function mesh(g, m, { cast = true, receive = true, far = true } = {}) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; if (far) o.layers.enable(1); return o; }
export function inst(g, m, mats, { cast = true, receive = true, layer = 1, colors } = {}) {
  const o = new THREE.InstancedMesh(g, m, mats.length); mats.forEach((q, i) => { o.setMatrixAt(i, q); if (colors) o.setColorAt(i, C.set(colors[i])); }); o.castShadow = cast; o.receiveShadow = receive; if (layer) o.layers.enable(layer); o.computeBoundingSphere(); return o;
}
