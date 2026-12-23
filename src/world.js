// The temple: everything here is modelled in code, there are no downloaded models or photographs.
// One unit is one metre. The guest walks from +z (the lamp) to -z (the tank).
import * as T from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import letters from './letters.json';

const LAMP = [0, 0, 41]; // the lamp the guest lights; light spreads outward from here
const WATER = -1.4;
const TANK = -78;
const PAINT = ['#127d7a', '#c23a2a', '#e0971c', '#b72a62', '#35782f', '#1f548f', '#e3c795'];
const STONE = '#8f7763', GRANITE = '#6f5f55', GOLD = '#e8a531', MARIGOLD = '#f58a12', YELLOW = '#ffc21a', JASMINE = '#fff3da', LEAF = '#3f8a2e', ROSE = '#c4183c';

let seed = 7;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

/* ---------- Kit: pushes coloured primitives into one big mesh ---------- */
class Kit {
  constructor() { this.parts = []; this.stack = [new T.Matrix4()]; }
  in(p, r, s, fn) { // nested transform
    const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
    this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(); this.stack.pop();
  }
  add(geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0], mat = 0, glow = 0) { // mat 0 paint/stone, 1 gold, 2 petals and cloth
    const g = geo.flat ??= geo.index ? geo.toNonIndexed() : geo;
    const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...(Array.isArray(s) ? s : [s, s, s]))).premultiply(this.stack.at(-1));
    const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), P = g.attributes.position, N = g.attributes.normal;
    // 0 lime plaster, 1 brass, 2 silk, 3 granite, 4 petals, 5 leaf, 6 elephant hide, 7 palm frond
    const kind = mat === 0 ? (color === STONE || color === GRANITE || color === '#5d4a40' || color === '#c2a78c' ? 3 : color === '#6f6660' || color === '#7a6e67' ? 6 : 0)
      : mat === 2 ? (g.userData.flower ? 4 : geo === BLADE ? (color === '#1d4a35' ? 7 : 5) : 2) : mat;
    const UV = g.attributes.uv?.array, PA = P.array, NA = N.array, e = m.elements, f = nm.elements;
    const c = new T.Color(color), k = 1 + rnd(-0.09, 0.09), flip = m.determinant() < 0, r0 = c.r * k, g0 = c.g * k, b0 = c.b * k;
    // plain array maths into one block per shape: this loop is most of the load time
    const n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), am = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const j = flip ? i - (i % 3) + (i % 3 ? 3 - (i % 3) : 0) : i, x = PA[j * 3], y = PA[j * 3 + 1], z = PA[j * 3 + 2], u = NA[j * 3], v = NA[j * 3 + 1], w = NA[j * 3 + 2];
      const t = i * 3;
      pos[t] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[t + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[t + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = f[0] * u + f[3] * v + f[6] * w, ny = f[1] * u + f[4] * v + f[7] * w, nz = f[2] * u + f[5] * v + f[8] * w, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nor[t] = nx / l; nor[t + 1] = ny / l; nor[t + 2] = nz / l;
      col[t] = r0; col[t + 1] = g0; col[t + 2] = b0;
      am[i * 4] = kind; am[i * 4 + 1] = glow; if (UV) { am[i * 4 + 2] = UV[j * 2]; am[i * 4 + 3] = UV[j * 2 + 1]; }
    }
    this.parts.push([pos, nor, col, am]);
  }
  build() {
    const g = new T.BufferGeometry();
    ['position', 'normal', 'color', 'aMat'].forEach((name, i) => {
      const all = new Float32Array(this.parts.reduce((sum, p) => sum + p[i].length, 0));
      let at = 0;
      for (const p of this.parts) { all.set(p[i], at); at += p[i].length; }
      g.setAttribute(name, new T.BufferAttribute(all, i < 3 ? 3 : 4));
    });
    this.parts = null;
    return g;
  }
}

/* ---------- Primitives ---------- */
// phones get rounder shapes with fewer sides: invisible at that size, and much quicker to build (same test as main.js)
const LOW = matchMedia('(max-width: 760px), (max-height: 520px)').matches;
const lathe = (pts, n = 12) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), LOW ? Math.min(n, Math.max(8, Math.round(n * 0.6))) : n);
const flat = (g) => { const f = g.index ? g.toNonIndexed() : g.clone(); f.computeVertexNormals(); return f; };
const BOX = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const CYL = new T.CylinderGeometry(1, 1, 1, LOW ? 8 : 12).translate(0, 0.5, 0);
const OCT = flat(new T.CylinderGeometry(1, 1, 1, 8).rotateY(Math.PI / 8).translate(0, 0.5, 0));
const BALL = new T.SphereGeometry(1, LOW ? 12 : 20, LOW ? 8 : 14);
const BEAD = new T.SphereGeometry(1, 7, 5);
const petalled = (detail) => { const g = flat(new T.IcosahedronGeometry(1, detail)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.28 * Math.sin(x * 11) * Math.sin(y * 13 + 1) * Math.sin(z * 9 + 2) - (Math.abs(x * y * z) > 0.12 ? 0.2 : 0); p.setXYZ(i, x * k, y * k * 0.8, z * k); } g.computeVertexNormals(); g.userData.flower = true; return g; };
const FLOWERS = [petalled(1), petalled(0)];
const TAPER = flat(new T.CylinderGeometry(0.707 * 0.8, 0.707, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)); // unit pyramid slab
const LEDGE = flat(new T.CylinderGeometry(0.707, 0.707 * 0.86, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)); // flares outward
const KUTA = lathe([[0.5, 0], [0.62, 0.08], [0.66, 0.26], [0.55, 0.5], [0.3, 0.68], [0.1, 0.76], [0.13, 0.84], [0.05, 0.93], [0, 1.1]], 10);
const KALASAM = lathe([[0.3, 0], [0.16, 0.08], [0.16, 0.16], [0.42, 0.34], [0.46, 0.5], [0.3, 0.68], [0.12, 0.76], [0.2, 0.84], [0.08, 0.94], [0.1, 1.04], [0.03, 1.2], [0, 1.6]], 14);
const PLAIN_FIGURE = lathe([[0.2, 0], [0.24, 0.2], [0.17, 0.42], [0.26, 0.62], [0.24, 0.7], [0.08, 0.74], [0.13, 0.82], [0.13, 0.92], [0.09, 1.0], [0.05, 1.15], [0, 1.25]], 7);
const CARVED_FIGURE = (() => {
  const body = lathe([[0.2, 0], [0.25, 0.05], [0.19, 0.3], [0.11, 0.47], [0.21, 0.63], [0.15, 0.7], [0.05, 0.74], [0, 0.74]], 8);
  const head = new T.SphereGeometry(0.11, 8, 6).translate(0, 0.83, 0), crown = new T.ConeGeometry(0.1, 0.3, 8).translate(0, 1.03, 0);
  const arm = (s) => [new T.CapsuleGeometry(0.045, 0.22, 2, 5).rotateZ(s * 0.5).translate(s * 0.26, 0.53, 0.02), new T.CapsuleGeometry(0.038, 0.2, 2, 5).rotateZ(-s * 0.9).translate(s * 0.25, 0.37, 0.1)];
  return mergeGeometries([body, head, crown, ...arm(1), ...arm(-1)]);
})();
const SHALA = (() => { // horseshoe barrel vault along x, one unit long
  const s = new T.Shape(); s.moveTo(-0.42, 0); s.bezierCurveTo(-0.72, 0.3, -0.5, 0.78, 0, 1); s.bezierCurveTo(0.5, 0.78, 0.72, 0.3, 0.42, 0); s.closePath();
  return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
})();
const KUDU = (() => { const s = new T.Shape(); s.moveTo(-0.5, 0); s.bezierCurveTo(-0.62, 0.5, -0.3, 0.7, 0, 1); s.bezierCurveTo(0.3, 0.7, 0.62, 0.5, 0.5, 0); s.closePath(); return new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false, curveSegments: 4 }); })();
const BLADE = (() => { // drooping banana or palm leaf, one unit long
  const g = new T.PlaneGeometry(1, 1, 2, LOW ? 6 : 9).rotateX(-Math.PI / 2).translate(0, 0, 0.5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), x = p.getX(i); p.setXYZ(i, x * Math.sin(Math.PI * Math.min(1, z * 0.92 + 0.06)) * 0.9, 0.55 * z - 0.95 * z * z - Math.abs(x) * 0.18, z * (1 - 0.18 * z)); }
  g.computeVertexNormals(); return g;
})();

const petalRing = (n, r, y, len, wid, tilt) => Array.from({ length: n }, (_, i) => {
  const g = new T.SphereGeometry(1, 7, 5); g.scale(wid, 0.018, len / 2); g.translate(0, 0, len / 2); g.rotateX(-tilt); g.translate(0, y, r); g.rotateY((i / n) * Math.PI * 2); return g;
});
const vilakku = (seg, n) => {
  const body = lathe([[0, 0], [0.36, 0], [0.38, 0.035], [0.33, 0.055], [0.34, 0.08], [0.24, 0.115], [0.21, 0.15], [0.11, 0.19], [0.085, 0.23], [0.12, 0.255], [0.12, 0.28], [0.07, 0.3], [0.065, 0.34], [0.135, 0.37], [0.14, 0.4], [0.065, 0.43], [0.052, 0.47], [0.075, 0.49], [0.05, 0.51], [0.048, 0.62], [0.1, 0.66], [0.125, 0.7], [0.1, 0.74], [0.055, 0.77], [0.075, 0.8], [0.055, 0.83], [0.048, 0.93], [0.09, 0.97], [0.11, 1.0], [0.055, 1.04], [0.07, 1.08], [0.14, 1.11], [0.27, 1.14], [0.33, 1.2], [0.345, 1.26], [0.325, 1.265], [0.3, 1.23], [0.09, 1.2], [0.06, 1.25], [0.06, 1.3], [0.11, 1.34], [0.115, 1.37], [0.05, 1.41], [0.04, 1.46], [0.07, 1.48], [0.03, 1.5], [0, 1.5]], seg);
  const neck = new T.TubeGeometry(new T.CatmullRomCurve3([[0, 1.54, 0.05], [0, 1.62, 0.14], [0, 1.72, 0.11], [0, 1.76, 0.04], [0, 1.83, 0.06], [0, 1.84, 0.12]].map((p) => new T.Vector3(...p))), 20, 0.026, 7);
  const birdBody = new T.SphereGeometry(1, 12, 9).scale(0.075, 0.07, 0.11).translate(0, 1.55, -0.01);
  const head = new T.SphereGeometry(0.035, 8, 6).translate(0, 1.84, 0.11), beak = new T.ConeGeometry(0.018, 0.08, 6).rotateX(Math.PI / 2).translate(0, 1.835, 0.175), crest = new T.ConeGeometry(0.014, 0.07, 5).translate(0, 1.9, 0.09);
  const tail = Array.from({ length: 7 }, (_, i) => { const g = new T.SphereGeometry(1, 7, 5).scale(0.022, 0.13, 0.008).translate(0, 0.12, 0); g.rotateZ((i - 3) * 0.3); g.rotateX(-0.45); g.translate(0, 1.55, -0.09); return g; });
  const wings = [-1, 1].map((x) => new T.SphereGeometry(1, 8, 6).scale(0.018, 0.05, 0.1).rotateX(0.35).translate(x * 0.078, 1.575, -0.03));
  return mergeGeometries([body, neck, birdBody, head, beak, crest, ...tail, ...wings, ...petalRing(n, 0.17, 0.1, 0.17, 0.038, -0.45), ...petalRing(n, 0.15, 1.13, 0.17, 0.034, 0.42), ...petalRing(8, 0.05, 1.31, 0.1, 0.03, 0.5)]);
};

export function createWorld(canvas, { small, calm }) {
  const LAMP_BODY = vilakku(small ? 28 : 30, small ? 12 : 18), Models = window.Models;
  const FLOWER = FLOWERS[small ? 1 : 0], FIGURE = small ? PLAIN_FIGURE : CARVED_FIGURE;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = T.LinearSRGBColorSpace; // the shaders do their own tone curve
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 700);
  const U = { uTime: { value: 0 }, uWave: { value: 0 }, uSky: { value: 0.1 }, uPx: { value: 800 }, uFire: { value: 0 } };

  /* ---------- Lamps: every flame in the temple is one point ---------- */
  const lamps = { court: [], hall: [], tank: [] };
  const flame = (set, x, y, z, size = 0.5, kind = 1) => lamps[set].push(x, y, z, size, rnd(), kind); // kind 1 flame, 0 bulb, 2 floats on water
  const at = (kit, p) => { const v = new T.Vector3(...p).applyMatrix4(kit.stack.at(-1)); return [v.x, v.y, v.z]; };

  /* ---------- Props ---------- */
  const string = (k, a, b, sag, colors, r = 0.09) => { // flower garland between two points
    const A = new T.Vector3(...a), B = new T.Vector3(...b), n = Math.max(3, Math.round((A.distanceTo(B) + sag) / (r * 1.7)));
    for (let i = 0; i <= n; i++) { const t = i / n; k.add(FLOWER, colors[Math.floor(i / 3) % colors.length], [A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t - sag * 4 * t * (1 - t), A.z + (B.z - A.z) * t], r * rnd(0.9, 1.15), [rnd(3), rnd(3), 0], 2); }
  };
  const mango = (k, a, b, n) => { for (let i = 0; i <= n; i++) { const t = i / n; k.add(BLADE, LEAF, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], [0.22, 0.5, 0.5], [1.25, rnd(-0.2, 0.2), 0], 2); } };
  const banana = (k, x, y, z, h = 3.4) => {
    k.add(CYL, '#7fa04a', [x, y, z], [0.13, h * 0.72, 0.13]);
    for (let i = 0; i < 7; i++) k.add(BLADE, i % 2 ? '#4f9c35' : '#6fb545', [x, y + h * (0.66 + i * 0.015), z], [0.62, 1.5, 1.5], [-0.55 + (i % 3) * 0.12, i * 0.9 + x, 0], 2);
    for (let i = 0; i < 26; i++) k.add(BEAD, '#8fae3a', [x + 0.2 * Math.cos(i * 2.4), y + h * 0.62 - i * 0.022, z + 0.2 * Math.sin(i * 2.4)], [0.05, 0.1, 0.05]);
  };
  const palm = (k, x, z, h) => {
    const lean = rnd(-0.12, 0.12);
    for (let i = 0; i < 9; i++) k.add(CYL, '#4a3a30', [x + lean * i * i * 0.12, (h / 9) * i, z], [0.2 - i * 0.008, h / 9 + 0.1, 0.2 - i * 0.008], [0, 0, -lean * 0.4]);
    for (let i = 0; i < 15; i++) k.add(BLADE, '#1d4a35', [x + lean * 9.7, h, z], [0.9, 4.4, rnd(3.8, 4.8)], [rnd(-0.35, 0.25), i * 0.838, 0], 2);
  };
  const lampStand = (k, set, x, y, z, s, n = 5, seg = 14, size = 0.5) => { // kuthuvilakku
    k.add(LAMP_BODY, GOLD, [x, y, z], s, [0, 0, 0], 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      k.add(BALL, GOLD, [x + Math.cos(a) * 0.32 * s, y + 1.225 * s, z + Math.sin(a) * 0.32 * s], [0.075 * s, 0.03 * s, 0.075 * s], [0, 0, 0], 1);
      flame(set, ...at(k, [x + Math.cos(a) * 0.36 * s, y + 1.3 * s, z + Math.sin(a) * 0.36 * s]), size);
    }
  };
  /* ---------- Gopuram: painted tower, tier on tier of shrines and figures ---------- */
  const gopuram = (k, set, tiers, bulbs) => {
    const W = 17, D = 9, gate = 2.3;
    for (const s of [-1, 1]) {
      const cx = s * (gate + (W / 2 - gate) / 2), w = W / 2 - gate;
      k.add(BOX, GRANITE, [cx, 0, 0], [w + 0.5, 0.9, D + 0.7]); k.add(BOX, STONE, [cx, 0.9, 0], [w + 0.2, 0.35, D + 0.35]); k.add(BOX, GRANITE, [cx, 1.25, 0], [w, 5.9, D]);
      for (const z of [-1, 1]) {
        for (let i = 0; i < 5; i++) { const x = s * (gate + 0.35 + i * ((w - 0.7) / 4)); k.add(OCT, STONE, [x, 1.25, z * (D / 2 + 0.08)], [0.2, 5, 0.2]); k.add(TAPER, STONE, [x, 6.3, z * (D / 2 + 0.1)], [0.75, 0.6, 0.7], [Math.PI, 0, 0]); k.add(BOX, STONE, [x, 1.25, z * (D / 2 + 0.08)], [0.55, 0.7, 0.4]); }
        for (let i = 0; i < 2; i++) { const x = s * (gate + 0.35 + (i * 2 + 1) * ((w - 0.7) / 4)); k.add(BOX, '#3a2a26', [x, 2, z * (D / 2)], [0.8, 3, 0.1]); k.add(FIGURE, PAINT[(i + 2 + s) % 7], [x, 2.05, z * (D / 2 + 0.15)], [1.25, 1.75, 1]); k.add(KUDU, GOLD, [x, 4.6, z * (D / 2) - 0.05], [1.1, 0.8, 0.9], [0, 0, 0], 1); }
        k.add(BOX, GOLD, [s * (gate + 0.08), 0, z * (D / 2 + 0.05)], [0.22, 6.5, 0.3], [0, 0, 0], 1);
      }
    }
    k.add(BOX, GRANITE, [0, 6.4, 0], [gate * 2 + 0.4, 0.8, D]); for (const z of [-1, 1]) k.add(BOX, GOLD, [0, 6.35, z * (D / 2 + 0.05)], [gate * 2 + 0.4, 0.18, 0.3], [0, 0, 0], 1);
    for (let i = 0; i < 4; i++) k.add(BOX, STONE, [0, 6.1, (i - 1.5) * 2.2], [gate * 2, 0.32, 0.45]);
    let y = 7.15, w = W, d = D;
    for (let i = 0; i < tiers; i++) {
      const h = 3.5 - i * 0.17, W2 = w - 1.45, D2 = d - 0.85;
      // cornice with kudu arches and a string of lamps
      k.add(LEDGE, PAINT[(i + 5) % 7], [0, y, 0], [w + 0.7, 0.22, d + 0.7]); k.add(TAPER, STONE, [0, y + 0.22, 0], [w + 0.8, 0.34, d + 0.8]); k.add(BOX, PAINT[(i + 1) % 7], [0, y + 0.5, 0], [w - 0.1, 0.16, d - 0.1]);
      for (const z of [-1, 1]) {
        const n = Math.round(w / 1.05);
        for (let j = 0; j < n; j++) k.add(KUDU, j % 2 ? GOLD : PAINT[(i + j) % 7], [-w / 2 + (j + 0.5) * (w / n), y + 0.2, z * (d / 2 + 0.33) - 0.1], [0.5, 0.45, 0.7], [0, 0, 0], j % 2);
        for (let j = 0; j <= bulbs; j++) flame(set, ...at(k, [-w / 2 - 0.35 + (j / bulbs) * (w + 0.7), y + 0.16, z * (d / 2 + 0.5)]), 0.34, 0);
      }
      for (const x of [-1, 1]) for (let j = 1; j < bulbs / 2; j++) flame(set, ...at(k, [x * (w / 2 + 0.45), y + 0.16, -d / 2 + (j / (bulbs / 2)) * d]), 0.34, 0);
      // wall, central window, shrines
      const by = y + 0.62; k.add(TAPER, '#c9a98a', [0, by, 0], [W2 - 0.5, h - 0.55, D2 - 0.4]);
      for (const z of [-1, 1]) {
        const f = z * (D2 / 2);
        k.add(BOX, '#1c0a08', [0, by + 0.1, f - z * 0.12], [1.35 - i * 0.07, h * 0.62, 0.3]); k.add(BOX, '#ffb54a', [0, by + 0.12, f - z * 0.02], [0.95 - i * 0.05, h * 0.5, 0.12], [0, 0, 0], 0, 1.3);
        for (const s of [-1, 1]) { k.add(OCT, PAINT[i % 7], [s * (0.85 - i * 0.04), by, f + z * 0.1], [0.13, h * 0.68, 0.13]); k.add(FIGURE, PAINT[(i + 3 + s) % 7], [s * (1.32 - i * 0.05), by, f + z * 0.16], [1.25, h * 0.52, 1.1]); }
        k.add(SHALA, PAINT[(i + 3) % 7], [0, by + h * 0.68, f - z * 0.05], [2.5 - i * 0.12, h * 0.36, 1.1]); k.add(KALASAM, GOLD, [0, by + h * 1.02, f - z * 0.05], 0.36, [0, 0, 0], 1);
        const span = W2 / 2 - 1.9 + i * 0.05, n = Math.max(2, Math.round(span / 1.12));
        for (const s of [-1, 1]) for (let j = 0; j < n; j++) {
          const x = s * (1.95 + (j + 0.5) * (span / n)), a = (j + i) % 2, c = PAINT[(i * 2 + j) % 7];
          k.add(BOX, c, [x, by, f - z * 0.1], [0.62, h * 0.56, 0.62]); k.add(BOX, STONE, [x, by + h * 0.54, f - z * 0.08], [0.88, 0.13, 0.84]);
          if (a) k.add(KUTA, PAINT[(i + j + 4) % 7], [x, by + h * 0.58, f - z * 0.05], [0.78, h * 0.32, 0.78]); else k.add(SHALA, PAINT[(i + j + 2) % 7], [x, by + h * 0.58, f - z * 0.05], [0.86, h * 0.27, 0.72]);
          k.add(FIGURE, PAINT[(j * 3 + i + 1) % 7], [x, by + 0.02, f + z * 0.3], [0.95, h * 0.42, 0.8]);
          k.add(FIGURE, PAINT[(j + i * 3 + 5) % 7], [x + s * span / n / 2, by, f + z * 0.08], [0.8, h * 0.36, 0.7]);
        }
      }
      for (const x of [-1, 1]) for (let j = 0, n = Math.max(2, Math.round(D2 / 1.3)); j < n; j++) { const z = -D2 / 2 + (j + 0.5) * (D2 / n), f = x * (W2 / 2 - 0.1); k.add(BOX, PAINT[(i + j) % 7], [f, by, z], [0.62, h * 0.56, 0.7]); k.add(j % 2 ? KUTA : SHALA, PAINT[(i + j + 3) % 7], [f, by + h * 0.56, z], [0.8, h * 0.3, 0.8], [0, j % 2 ? 0 : Math.PI / 2, 0]); k.add(FIGURE, PAINT[(i + j + 5) % 7], [f + x * 0.4, by, z], [0.9, h * 0.42, 0.9]); }
      y += h; w = W2; d = D2;
    }
    // barrel roof with its row of gold pots
    k.add(TAPER, '#c9a98a', [0, y, 0], [w, 0.9, d]); k.add(LEDGE, PAINT[1], [0, y + 0.8, 0], [w + 0.5, 0.25, d + 0.5]);
    const R = d * 1.05; k.add(SHALA, PAINT[0], [0, y + 1.05, 0], [w * 1.02, R, R]);
    for (let i = 0; i < 8; i++) k.add(SHALA, i % 2 ? GOLD : PAINT[3], [-w * 0.47 + i * (w * 0.94 / 7), y + 1.03, 0], [0.16, R * 1.025, R * 1.035], [0, 0, 0], i % 2);
    for (const s of [-1, 1]) { k.add(SHALA, GOLD, [s * w * 0.53, y + 1.02, 0], [0.18, R * 1.14, R * 1.18], [0, 0, 0], 1); k.add(SHALA, PAINT[1], [s * w * 0.55, y + 1.1, 0], [0.18, R * 0.86, R * 0.86]); k.add(FIGURE, GOLD, [s * w * 0.57, y + 1.15, 0], [1.3, R * 0.55, 1.6], [0, 0, 0], 1); }
    for (const z of [-1, 1]) for (let i = 0; i < 5; i++) k.add(KUDU, i === 2 ? GOLD : PAINT[(i + 2) % 7], [(i - 2) * w * 0.2, y + 1.15, z * R * 0.5 - 0.1], [i === 2 ? 1.3 : 0.8, i === 2 ? 1.5 : 0.95, 0.8], [0, 0, 0], i === 2 ? 1 : 0);
    for (let i = 0; i < 7; i++) { const x = (i - 3) * (w * 0.92 / 6.4); k.add(KALASAM, '#ffc447', [x, y + 1.0 + R, 0], 0.95, [0, 0, 0], 1); flame(set, ...at(k, [x, y + 2.65 + R, 0]), 0.5, 0); }
  };

  /* ---------- Courtyard ---------- */
  const court = new Kit();
  gopuram(court, 'court', 7, small ? 22 : 34);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { // stone lamp towers
      const z = 34 - i * 7, x = s * 9.6;
      court.add(BOX, GRANITE, [x, 0, z], [1.5, 0.5, 1.5]); court.add(BOX, STONE, [x, 0.5, z], [1.1, 0.35, 1.1]); court.add(OCT, GRANITE, [x, 0.8, z], [0.24, 4.4, 0.24]);
      for (let r = 0; r < 5; r++) { const R = 0.78 - r * 0.1, y = 1.6 + r * 0.8; court.add(lathe([[0.2, 0], [1, 0.12], [1.04, 0.2], [0.2, 0.2]], 16), r % 2 ? STONE : GRANITE, [x, y, z], [R, 0.9, R]); for (let j = 0; j < 9; j++) flame('court', x + Math.cos(j * 0.698) * R * 0.92, y + 0.28, z + Math.sin(j * 0.698) * R * 0.92, 0.46); }
      court.add(KALASAM, GOLD, [x, 5.2, z], 0.6, [0, 0, 0], 1);
      if (i < 4) string(court, [x, 4.9, z], [x, 4.9, z - 7], 1.1, [MARIGOLD, MARIGOLD, JASMINE, YELLOW], 0.13);
    }
    court.add(BOX, GRANITE, [s * 5.4, 0, 6.9], [2.7, 0.3, 4.7]); court.add(BOX, STONE, [s * 5.4, 0.3, 6.9], [2.45, 0.2, 4.4]);
    string(court, [s * 6.7, 0.55, 9.2], [s * 4.1, 0.55, 9.2], 0.18, [MARIGOLD, YELLOW, JASMINE], 0.11);
    banana(court, s * 2.75, 0, 5.4, 5);
    // striped temple wall
    for (let i = 0; i < 34; i++) court.add(BOX, i % 2 ? '#b8322a' : '#f0dcc0', [s * (9 + i * 1.2), 0, 0], [1.2, 5.2, 1]);
    court.add(BOX, STONE, [s * 29, 5.2, 0], [41, 0.4, 1.5]); for (let i = 0; i < 40; i++) flame('court', s * (9.2 + i), 5.75, 0.6, 0.42, 0);
    for (let i = 0; i < 12; i++) palm(court, s * rnd(12, 36), rnd(-16, 22), rnd(9, 15));
  }
  for (let j = 0; j < 9; j++) { const x = -2.2 + j * 0.55; string(court, [x, 6.3, 4.85], [x + 0.01, 6.3 - (1 + Math.abs(j - 4) * 0.42), 4.85], 0, [MARIGOLD, JASMINE, MARIGOLD, ROSE], 0.1); }
  mango(court, [-2.3, 6.3, 4.95], [2.3, 6.3, 4.95], 26); string(court, [-2.4, 6.35, 4.95], [2.4, 6.35, 4.95], 0, [MARIGOLD, YELLOW], 0.13);
  // the lamp towers fall outside a narrow screen, so two lamps stand beside the names; sideways they would hide the letters, so they go
  const beside = LOW && new Kit(), lit = [lamps.court.length / 6];
  if (LOW) for (const x of [-1, 1]) lampStand(beside, 'court', x * 3.35, 0, 27.5, 1.7, 5, 28, 0.6);
  lit.push(lamps.court.length / 6);
  lampStand(court, 'court', ...LAMP, 1, 5, 56, 0.52);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; flame('court', Math.cos(a) * 6.55, 0.14, 13.5 + Math.sin(a) * 6.55, 0.4); court.add(BEAD, '#9c4a24', [Math.cos(a) * 6.55, 0.03, 13.5 + Math.sin(a) * 6.55], [0.13, 0.05, 0.13]); }

  /* ---------- Pillared hall ---------- */
  const hall = new Kit();
  const SHAFT = lathe([[0.3, 0], [0.33, 0.05], [0.25, 0.1], [0.27, 0.5], [0.25, 0.9], [0.34, 0.95], [0.3, 1]], 16);
  const pillar = (x, z, i, detail) => {
    hall.in([x, 0, z], [0, 0, 0], 1, () => {
      const a = PAINT[i % 7], b = PAINT[(i + 3) % 7];
      hall.add(BOX, GRANITE, [0, 0, 0], [1.15, 0.35, 1.15]); hall.add(TAPER, STONE, [0, 0.35, 0], [1.05, 0.25, 1.05]); hall.add(BOX, STONE, [0, 0.55, 0], [0.8, 0.95, 0.8]);
      hall.add(SHAFT, GRANITE, [0, 1.5, 0], [1.08, 1.5, 1.08]); hall.add(BOX, STONE, [0, 3, 0], [0.74, 0.8, 0.74]); hall.add(SHAFT, GRANITE, [0, 3.8, 0], [1, 1.3, 1]); hall.add(BOX, STONE, [0, 5.1, 0], [0.72, 0.5, 0.72]);
      for (const [y, h] of [[0.55, 0.95], [3, 0.8]]) for (let f = 0; f < 4; f++) hall.in([0, y, 0], [0, f * Math.PI / 2, 0], 1, () => { hall.add(BOX, '#5d4a40', [0, 0.1, 0.36], [0.5, h - 0.2, 0.05]); hall.add(FIGURE, detail ? '#c2a78c' : STONE, [0, 0.12, 0.41], [0.8, h * 0.6, 0.35]); });
      hall.add(LEDGE, a, [0, 5.6, 0], [1, 0.3, 1]); hall.add(LEDGE, b, [0, 5.9, 0], [1.35, 0.3, 1.35]);
      for (const s of [-1, 1]) { hall.add(BOX, a, [s * 0.95, 6.1, 0], [1.1, 0.45, 0.5]); hall.add(BOX, a, [0, 6.1, s * 0.95], [0.5, 0.45, 1.1]); hall.add(KUTA, YELLOW, [s * 1.35, 6.12, 0], [0.32, 0.5, 0.32], [Math.PI, 0, 0]); hall.add(KUTA, YELLOW, [0, 6.12, s * 1.35], [0.32, 0.5, 0.32], [Math.PI, 0, 0]); }
    });
  };
  for (let i = 0; i < 7; i++) {
    const z = -8 - i * 6;
    for (const s of [-1, 1]) {
      pillar(s * 3.6, z, i, true); pillar(s * 8, z, i + 2, false);
      hall.add(BOX, GOLD, [s * 3.08, 2.35, z], [0.36, 0.06, 0.12], [0, 0, 0], 1); hall.add(KUTA, GOLD, [s * 2.86, 2.62, z], [0.34, 0.22, 0.34], [Math.PI, 0, 0], 1); flame('hall', s * 2.86, 2.76, z, 0.6);
      hall.add(BOX, '#b5402f', [s * 3.6, 6.55, z - 3], [0.7, 0.65, 6]); hall.add(BOX, GOLD, [s * 3.24, 6.62, z - 3], [0.04, 0.12, 6], [0, 0, 0], 1);
      // garlands between the pillars, a colour for each ceremony
      const c = i < 3 ? [MARIGOLD, YELLOW, MARIGOLD, YELLOW, JASMINE] : [JASMINE, JASMINE, ROSE, JASMINE, '#e85a8c'];
      if (i < 6) { string(hall, [s * 3.35, 5.7, z], [s * 3.35, 5.7, z - 6], 1.15, c, 0.12); for (let j = 1; j < 6; j++) { const y = 5.7 - 1.15 * 4 * (j / 6) * (1 - j / 6); string(hall, [s * 3.35, y, z - j], [s * 3.35, y - 0.9 + Math.abs(j - 3) * 0.16, z - j], 0, [JASMINE, c[0]], 0.075); } }
    }
    hall.add(BOX, '#7c2b22', [0, 6.55, z], [18, 0.6, 0.7]); string(hall, [-3.3, 6.5, z + 0.4], [3.3, 6.5, z + 0.4], 0.75, i < 3 ? [YELLOW, MARIGOLD] : [JASMINE, ROSE], 0.11);
    // hanging lamp on a chain
    if (i < 6) { hall.add(CYL, GOLD, [0, 4.6, z - 3], [0.02, 2.6, 0.02], [0, 0, 0], 1); hall.add(lathe([[0, 0], [0.12, 0.05], [0.42, 0.12], [0.46, 0.2], [0.1, 0.18], [0.06, 0.4], [0.12, 0.46], [0, 0.6]], 18), GOLD, [0, 4.1, z - 3], 1, [0, 0, 0], 1); for (let j = 0; j < 7; j++) flame('hall', Math.cos(j * 0.9) * 0.44, 4.4, z - 3 + Math.sin(j * 0.9) * 0.44, 0.44); }
  }
  hall.add(BOX, '#6d5647', [0, 7.4, -27], [19.5, 0.5, 43]);
  for (const s of [-1, 1]) { hall.add(BOX, GRANITE, [s * 9.6, 0, -27], [0.5, 7.4, 43]); for (let i = 0; i < 20; i++) { const z = -6.5 - i * 2.1; hall.add(BOX, PAINT[i % 7], [s * 9.4, 7.9, z], [1, 0.8, 1]); hall.add(i % 2 ? KUTA : SHALA, PAINT[(i + 3) % 7], [s * 9.4, 8.7, z], [1.1, 0.9, 1.1], [0, Math.PI / 2, 0]); flame('hall', s * 9.95, 7.85, z, 0.42, 0); } }
  // Nalangu: a brass urli of marigolds, turmeric and kumkum
  hall.in([2.15, 0, -17], [0, 0, 0], 1, () => {
    hall.add(BOX, '#a3123a', [0, 0, 0], [2.3, 0.28, 2.3], [0, 0.4, 0], 2); hall.add(BOX, GOLD, [0, 0.02, 0], [2.36, 0.1, 2.36], [0, 0.4, 0], 1);
    hall.add(lathe([[0, 0], [0.55, 0.02], [0.95, 0.2], [1.1, 0.42], [1.22, 0.46], [1.2, 0.5], [1.05, 0.46], [0.9, 0.36], [0, 0.34]], 40), GOLD, [0, 0.28, 0], 0.9, [0, 0, 0], 1);
    for (let i = 0; i < 230; i++) { const r = Math.sqrt(i / 230) * 0.86, a = i * 2.39996; hall.add(FLOWER, r < 0.24 ? ROSE : r < 0.42 ? JASMINE : r < 0.64 ? YELLOW : MARIGOLD, [Math.cos(a) * r, 0.72, Math.sin(a) * r], 0.068, [i, i * 2, 0], 2); }
    const heap = lathe([[0, 0], [0.26, 0], [0.2, 0.1], [0.08, 0.27], [0, 0.32]], 18), dish = lathe([[0, 0], [0.24, 0], [0.33, 0.07], [0.3, 0.06], [0, 0.03]], 24);
    [[-1.15, 1.05, '#f7a80c'], [-0.4, 1.5, '#c5152f'], [0.45, 1.5, '#f7a80c']].forEach(([x, z, c]) => { hall.add(dish, GOLD, [x, 0, z], 1.1, [0, 0, 0], 1); hall.add(heap, c, [x, 0.04, z], 0.95, [0, 0, 0], 2); });
    lampStand(hall, 'hall', -0.95, 0, -1.4, 1.25, 5, 24, 0.5); lampStand(hall, 'hall', 1.05, 0, -1.2, 1.05, 5, 24, 0.5);
  });
  // Nichayathartham: seer plates with silk, coconuts and fruit
  hall.in([-2.15, 0, -33], [0, 0, 0], 1, () => {
    hall.add(BOX, '#0f5f57', [0, 0, 0], [2.6, 0.26, 2], [0, -0.4, 0], 2); hall.add(BOX, GOLD, [0, 0.02, 0], [2.66, 0.1, 2.06], [0, -0.4, 0], 1);
    const plate = lathe([[0, 0], [0.5, 0], [0.62, 0.1], [0.58, 0.09], [0.48, 0.03], [0, 0.03]], 32);
    [[-0.62, 0.3, 0], [0.62, 0.05, 1], [0.1, -0.7, 2], [-0.35, 1.25, 3], [0.95, 1.2, 4]].forEach(([x, z, t]) => {
      const y = z > 1 ? 0 : 0.27; hall.add(plate, GOLD, [x, y, z], 1, [0, 0, 0], 1);
      if (t < 2) for (let i = 0; i < 4; i++) { hall.add(BOX, [['#b0103f', '#0c7a63', '#e8a015', '#7a1238'], ['#d6447c', '#1f6fae', '#f2b134', '#a3123a']][t][i], [x, y + 0.05 + i * 0.1, z], [0.72 - i * 0.03, 0.085, 0.46], [0, 0.3 + i * 0.05, 0], 2); hall.add(BOX, GOLD, [x, y + 0.055 + i * 0.1, z], [0.12, 0.082, 0.475], [0, 0.3 + i * 0.05, 0], 1); }
      if (t === 2) { for (let i = 0; i < 5; i++) hall.add(BALL, '#6d4427', [x + Math.cos(i * 1.257) * 0.27, y + 0.18, z + Math.sin(i * 1.257) * 0.27], [0.16, 0.19, 0.16]); hall.add(KALASAM, GOLD, [x, y + 0.05, z], 0.55, [0, 0, 0], 1); }
      if (t === 3) for (let i = 0; i < 16; i++) hall.add(BALL, i % 3 ? '#f08a1c' : '#c22a2a', [x + Math.cos(i * 2.4) * (i < 10 ? 0.36 : 0.18), y + (i < 10 ? 0.13 : 0.3), z + Math.sin(i * 2.4) * (i < 10 ? 0.36 : 0.18)], 0.125);
      if (t === 4) for (let i = 0; i < 90; i++) { const r = Math.sqrt(i / 90) * 0.46; hall.add(FLOWER, i % 5 ? JASMINE : ROSE, [x + Math.cos(i * 2.4) * r, y + 0.1 + (0.46 - r) * 0.3, z + Math.sin(i * 2.4) * r], 0.065, [i, i, 0], 2); }
    });
    lampStand(hall, 'hall', 1.2, 0, -1.25, 1.2, 5, 24, 0.5); lampStand(hall, 'hall', -1.15, 0, -1.15, 1.4, 5, 24, 0.5);
  });

  /* ---------- Temple tank with the wedding mandapam on its island ---------- */
  const tank = new Kit();
  for (let i = 0; i < 4; i++) { // stepped banks
    const h = 23.4 - i * 0.6, y = -0.4 * (i + 1);
    for (const s of [-1, 1]) { tank.add(BOX, i % 2 ? STONE : GRANITE, [0, y - 0.6, TANK + s * (h + 0.6)], [h * 2 + 2.4, 1, 1.2]); tank.add(BOX, i % 2 ? STONE : GRANITE, [s * (h + 0.6), y - 0.6, TANK], [1.2, 1, h * 2 + 1.2]); }
    if (i < 3) for (let j = 0; j < (small ? 40 : 64); j++) { const u = -h + (j + 0.5) * (h * 2 / (small ? 40 : 64)); for (const s of [-1, 1]) { if (Math.abs(u) > 2.4 || s < 0) flame('tank', u, y + 0.55, TANK + s * (h + 0.4), 0.42); flame('tank', s * (h + 0.4), y + 0.55, TANK + u, 0.42); } }
  }
  tank.add(BOX, STONE, [0, -1.8, -63], [4, 1.7, 17]);
  for (const s of [-1, 1]) { tank.add(BOX, GRANITE, [s * 1.95, -0.1, -63], [0.25, 0.3, 17]); for (let j = 0; j < 15; j++) flame('tank', s * 1.95, 0.32, -55.5 - j, 0.5); }
  tank.add(BOX, GRANITE, [0, -1.8, TANK], [14.5, 1.75, 14.5]); tank.add(TAPER, STONE, [0, -0.05, TANK], [13.8, 0.3, 13.8]); tank.add(BOX, '#a3322a', [0, 0.2, TANK], [11.2, 0.4, 11.2]); tank.add(BOX, GOLD, [0, 0.42, TANK], [11.3, 0.1, 11.3], [0, 0, 0], 1);
  for (let i = 0; i < 3; i++) tank.add(BOX, STONE, [0, 0, TANK + 6.3 - i * 0.3], [3, 0.2 + i * 0.13, 0.5]);
  tank.in([0, 0.55, TANK], [0, 0, 0], 1, () => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      tank.add(BOX, '#8e1d2c', [x * 4.4, 0, z * 4.4], [0.95, 0.7, 0.95]); tank.add(BOX, GOLD, [x * 4.4, 0.62, z * 4.4], [1.05, 0.14, 1.05], [0, 0, 0], 1);
      tank.add(SHAFT, GOLD, [x * 4.4, 0.7, z * 4.4], [1.15, 4.1, 1.15], [0, 0, 0], 1); tank.add(LEDGE, PAINT[1], [x * 4.4, 4.75, z * 4.4], [1.3, 0.4, 1.3]);
      for (let i = 0; i < 40; i++) tank.add(FLOWER, [MARIGOLD, JASMINE, YELLOW][Math.floor(i / 4) % 3], [x * 4.4 + Math.cos(i * 0.62) * 0.42, 0.9 + i * 0.095, z * 4.4 + Math.sin(i * 0.62) * 0.42], 0.11, [i, 0, i], 2);
      banana(tank, x * 5.2, -0.15, z * 5.3, 4.6);
    }
    tank.add(LEDGE, GOLD, [0, 5.1, 0], [10.6, 0.3, 10.6], [0, 0, 0], 1); tank.add(TAPER, '#b0203a', [0, 5.4, 0], [11.2, 0.6, 11.2]);
    for (let f = 0; f < 4; f++) tank.in([0, 0, 0], [0, f * Math.PI / 2, 0], 1, () => {
      for (let j = 0; j < 11; j++) tank.add(KUDU, j % 2 ? GOLD : PAINT[(j + f) % 7], [-4.9 + j * 0.98, 5.35, 5.3], [0.62, 0.6, 0.9], [0, 0, 0], j % 2);
      for (let j = 0; j <= 26; j++) flame('tank', ...at(tank, [-5.3 + j * 0.41, 5.2, 5.45]), 0.36, 0);
      mango(tank, [-4, 5.05, 5.05], [4, 5.05, 5.05], 40); string(tank, [-4.2, 5.05, 5.1], [4.2, 5.05, 5.1], 0, [MARIGOLD, YELLOW], 0.13);
      for (let j = 0; j < 4; j++) string(tank, [-4.1 + j * 2.05, 5, 5.05], [-2.05 + j * 2.05, 5, 5.05], 0.75, [JASMINE, JASMINE, ROSE], 0.09);
      for (let t = 0; t < 3; t++) { // small painted tower above
        const w = 9 - t * 2.3, y = 5.95 + t * 1.55, n = 5 - t;
        if (!f) { tank.add(TAPER, '#d8b48c', [0, y, 0], [w, 1.4, w]); tank.add(LEDGE, PAINT[(t + 2) % 7], [0, y + 1.2, 0], [w - 0.7, 0.35, w - 0.7]); }
        for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * (w * 0.86 / n); tank.add(BOX, PAINT[(j + t * 2) % 7], [x, y, w * 0.45], [0.75, 0.75, 0.6]); tank.add(j % 2 ? SHALA : KUTA, j % 2 ? PAINT[(j + 4) % 7] : GOLD, [x, y + 0.72, w * 0.45], [0.9, 0.7, 0.8], [0, 0, 0], j % 2 ? 0 : 1); tank.add(FIGURE, PAINT[(j + t + 5) % 7], [x, y, w * 0.45 + 0.4], [0.9, 0.62, 0.8]); }
      }
    });
    tank.add(KUTA, GOLD, [0, 10.4, 0], [3.9, 2.7, 3.9], [0, 0, 0], 1); tank.add(KALASAM, '#ffc447', [0, 13.0, 0], 1.25, [0, 0, 0], 1); flame('tank', 0, 15.8, TANK, 0.8, 0);
    // thiruvachi halo, silk backdrop and the couple's seat
    tank.add(BOX, '#8c0f33', [0, 0, -3.9], [7.6, 4.8, 0.12], [0, 0, 0], 2);
    for (let i = 0; i < 21; i++) string(tank, [-3.7 + i * 0.37, 4.9, -3.75], [-3.7 + i * 0.37, 4.9 - 1.1 - 2.4 * Math.abs(Math.sin(i * 0.314 + Math.PI / 2)) , -3.75], 0, i % 2 ? [JASMINE] : [MARIGOLD, YELLOW], 0.085);
    tank.add(new T.TorusGeometry(1.95, 0.17, 10, 60, Math.PI * 1.32), GOLD, [0, 2.15, -3.3], 1, [0, 0, -Math.PI * 0.16], 1); tank.add(new T.TorusGeometry(1.62, 0.07, 8, 60, Math.PI * 1.32), '#ffcf5a', [0, 2.15, -3.25], 1, [0, 0, -Math.PI * 0.16], 1);
    for (let i = 0; i < 25; i++) { const a = -Math.PI * 0.16 + (i / 24) * Math.PI * 1.32; tank.add(KUTA, '#ffc447', [Math.cos(a) * 2.08, 2.15 + Math.sin(a) * 2.08, -3.3], [0.26, 0.46, 0.2], [0, 0, a - Math.PI / 2], 1); }
    tank.add(BOX, GOLD, [0, 0, -2.6], [2.9, 0.5, 1.3], [0, 0, 0], 1); tank.add(BOX, '#a3123a', [0, 0.5, -2.6], [2.7, 0.2, 1.15], [0, 0, 0], 2); tank.add(BOX, '#a3123a', [0, 0.7, -3.1], [2.6, 1.1, 0.2], [-0.1, 0, 0], 2); for (const s of [-1, 1]) { tank.add(BOX, GOLD, [s * 1.42, 0.5, -2.6], [0.16, 0.6, 1.25], [0, 0, 0], 1); tank.add(BALL, GOLD, [s * 1.42, 1.15, -2.05], 0.13, [0, 0, 0], 1); }
    // sacred fire
    for (let i = 0; i < 4; i++) tank.add(BOX, i % 2 ? '#e9d3ae' : '#a83a26', [0, i * 0.13, 0.9], [1.7 - i * 0.22, 0.14, 1.7 - i * 0.22]);
    for (let i = 0; i < 6; i++) tank.add(CYL, '#4a2716', [Math.cos(i) * 0.25 - 0.2, 0.55, 0.9 + Math.sin(i) * 0.25], [0.05, 0.6, 0.05], [0.9, i * 1.05, 0]);
    for (const s of [-1, 1]) { lampStand(tank, 'tank', s * 2.7, 0, 2.9, 1, 5, 20, 0.6); lampStand(tank, 'tank', s * 2.9, 0, -2.4, 1.35, 5, 20, 0.6); for (let i = 0; i < 3; i++) tank.add(KALASAM, GOLD, [s * (1.5 + i * 0.05), i * 0.34, 1.3], 0.62 - i * 0.12, [0, 0, 0], 1); }
  });
  for (let i = 0; i < (small ? 220 : 380); i++) { const x = rnd(-21, 21), z = TANK + rnd(-21, 21); if ((Math.abs(x) < 8 && Math.abs(z - TANK) < 8) || (Math.abs(x) < 2.8 && z > TANK)) continue; flame('tank', x, WATER + 0.16, z, 0.5, 2); tank.add(BEAD, '#c98a3a', [x, WATER + 0.02, z], [0.13, 0.06, 0.13], [0, 0, 0], 2, 0.5); }
  tank.in([0, 0, TANK - 37], [0, 0, 0], 0.62, () => gopuram(tank, 'tank', 6, 18));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) tank.add(BOX, i % 2 ? '#b8322a' : '#f0dcc0', [s * (6 + i * 1.25), 0, TANK - 37], [1.25, 3.8, 0.8]);
    for (let i = 0; i < 52; i++) tank.add(BOX, i % 2 ? '#b8322a' : '#f0dcc0', [s * 36, 0, TANK - 36.5 + i * 1.5], [0.8, 3.8, 1.5]);
    for (let i = 0; i < 30; i++) { flame('tank', s * (6 + i), 4.1, TANK - 36.5, 0.42, 0); flame('tank', s * 35.6, 4.1, TANK - 36 + i * 2.5, 0.42, 0); }
    for (let i = 0; i < 11; i++) palm(tank, s * rnd(27, 34), TANK + rnd(-34, 34), rnd(8, 14)); for (let i = 0; i < 5; i++) palm(tank, s * rnd(9, 28), TANK - rnd(28, 34), rnd(8, 12));
  }

  for (let i = 0, n = small ? 110 : 200; i < n; i++) {
    const a = rnd(Math.PI * 2), d = rnd(52, 150), x = Math.cos(a) * d, z = -55 + Math.sin(a) * d * 1.15;
    if ((Math.abs(x) < 42 && z > -125 && z < 8) || (Math.abs(x) < 16 && z > 0)) continue;
    const w = rnd(3, 6), h = rnd(1.6, 3.4), turn = rnd(3);
    tank.in([x, 0, z], [0, turn, 0], 1, () => {
      tank.add(BOX, ['#b98a6a', '#8f5a4a', '#5f7d78', '#a5763c'][i % 4], [0, 0, 0], [w, h, w * 0.7]); tank.add(SHALA, '#8a3826', [0, h, 0], [w * 1.08, 1.3, w * 0.8]);
      for (const f of [-1, 1]) tank.add(BOX, '#ffb54a', [rnd(-w * 0.25, w * 0.25), h * 0.3, f * w * 0.35], [0.55, 0.8, 0.06], [0, 0, 0], 0, 0.9);
      for (let j = 0; j < 6; j++) flame('tank', ...at(tank, [-w / 2 + j * w / 5, h + 0.05, w * 0.4]), 0.55, 0);
    });
    if (i % 3 === 0) palm(tank, x + w, z + 2, rnd(8, 13));
  }
  for (let i = 0; i < (small ? 90 : 170); i++) flame('tank', rnd(-60, 60), rnd(0, 70), rnd(-130, 20), rnd(1.3, 2.4), 3);

  // shrines for the two bronzes: granite seat, silk, lamps and garlands
  const shrine = (k, set, x, y, z, turn) => k.in([x, y, z], [0, turn, 0], 1, () => {
    k.add(BOX, GRANITE, [0, 0, 0], [2.6, 0.35, 2]); k.add(TAPER, STONE, [0, 0.35, 0], [2.5, 0.25, 1.9]); k.add(BOX, GRANITE, [0, 0.6, 0], [1.9, 0.5, 1.4]); k.add(LEDGE, STONE, [0, 1.1, 0], [2.4, 0.2, 1.8]);
    for (const g of petalRing(22, 0.72, 1.28, 0.34, 0.09, 0.5)) k.add(g, '#b72a62', [0, 0, 0], [1, 1, 0.8]);
    k.add(BOX, '#a3123a', [0, 1.3, 0], [1.6, 0.08, 1.2], [0, 0, 0], 2); k.add(BOX, GOLD, [0, 1.3, 0.61], [1.62, 0.07, 0.03], [0, 0, 0], 1);
    for (const s of [-1, 1]) { lampStand(k, set, s * 1.65, 0, 0.55, 1.35, 5, 24, 0.5); banana(k, s * 2.05, 0, -0.55, 3.6); }
    string(k, [-1.2, 1.28, 0.98], [1.2, 1.28, 0.98], 0.45, [MARIGOLD, JASMINE, MARIGOLD, ROSE], 0.085);
    for (let i = 0; i < 9; i++) flame(set, ...at(k, [-1.1 + i * 0.275, 0.42, 1.05]), 0.3);
  });
  const SHRINES = { ganesha: { p: [-7.4, 0, 15.5], turn: 0.3, h: 2.7 }, nataraja: { p: [12.4, -1.5, -69], turn: 0.89, h: 3.6 } };
  shrine(court, 'court', ...SHRINES.ganesha.p, SHRINES.ganesha.turn);
  shrine(tank, 'tank', ...SHRINES.nataraja.p, SHRINES.nataraja.turn);

  /* ---------- Shaders ---------- */
  const SH = small ? 1024 : 2048;
  for (let i = 0; i < 3; i++) { U['uSh' + i] = { value: null }; U['uM' + i] = { value: new T.Matrix4() }; }
  const noise = (() => { const n = 128, d = new Uint8Array(n * n * 4); for (let i = 0; i < d.length; i += 4) { d[i] = rnd(255); d[i + 1] = rnd(255); d[i + 2] = 0; d[i + 3] = 255; } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  U.uNoise = { value: noise };
  const LIGHT = /* glsl */`
    uniform float uTime, uWave, uSky, uFire; uniform sampler2D uNoise;
    float lit(vec3 p){ return smoothstep(0., 7., uWave - distance(p, vec3(${LAMP.map((n) => n.toFixed(1))}))); }
    vec3 lamp(vec3 P, vec3 N, vec3 l, float k){ vec3 d = l - P; float r = length(d); return vec3(1., .5, .17) * k * (.22 + .78 * max(dot(N, d / r), 0.)) / (1. + r * r * .3) * lit(l); }
    vec3 row(vec3 P, vec3 N, float X, float y, float z0, float st, float n, float k){
      float i = clamp((z0 - P.z) / st, 0., n), a = floor(i), b = min(a + 1., n); vec3 c = vec3(0.);
      for (int s = -1; s < 2; s += 2) { c += lamp(P, N, vec3(float(s) * X, y, z0 - a * st), k); if (b > a) c += lamp(P, N, vec3(float(s) * X, y, z0 - b * st), k); }
      return c; }
    vec3 light(vec3 P, vec3 N){
      float g = lit(P);
      vec3 c = mix(vec3(.10, .045, .05), vec3(.05, .13, .19), N.y * .5 + .5) * (uSky * 1.1);
      c += vec3(.5, .14, .05) * max(-N.z, 0.) * .35 * uSky;
      c += lamp(P, N, vec3(0., 1.75, 41.), 1.6);
      if (P.z > -5.) {
        c += row(P, N, 9.6, 3.4, 34., 7., 4., 3.6);
        for (int s = -1; s < 2; s += 2) { vec3 d = vec3(float(s) * 10., -2., 17.) - P; float r = length(d); c += vec3(1., .55, .22) * g * .95 * (.03 + max(dot(N, d / r), 0.)) / (1. + r * r * .0035) * smoothstep(-1., 9., P.y + (8. - P.z) * .15); }
        c += vec3(1., .46, .14) * max(-N.y, 0.) * g * .3;
      } else if (P.z > -50.) {
        c += row(P, N, 2.86, 2.9, -8., 6., 6., 1.5); float i = clamp(floor((-8. - P.z) / 6.), 0., 5.); c += lamp(P, N, vec3(0., 4.7, -11. - i * 6.), 1.8) + g * vec3(.035, .016, .012);
        c += lamp(P, N, vec3(1.6, 2.1, -15.), 1.3) + lamp(P, N, vec3(-1.6, 2.1, -31.), 1.3);
        if (P.y > 7.7) c += vec3(.5, .24, .1) * g * .25;
      } else {
        float f = .9 + .1 * sin(uTime * 9.) * sin(uTime * 5.3); vec3 m = P - vec3(0., 0., ${TANK.toFixed(1)});
        c += lamp(P, N, vec3(0., 2.2, ${(TANK + 1).toFixed(1)}), 3.6 * f) + lamp(P, N, vec3(0., 5., ${(TANK + 7).toFixed(1)}), 2.6) + g * vec3(.02, .012, .012);
        if (max(abs(m.x), abs(m.z)) < 9.) { c += vec3(1., .58, .27) * g * (.22 + .34 * max(-N.y, 0.) + .2 * abs(N.x)) * .8; }
        else if (m.z < -30.) { vec3 d = vec3(0., -2., ${(TANK - 22).toFixed(1)}) - P; float r = length(d); c += vec3(1., .6, .3) * g * .9 * (.04 + max(dot(N, d / r), 0.)) / (1. + r * r * .004); }
      }
      return c; }
    vec3 sky(vec3 d){
      float y = max(d.y, 0.), z = .5 - .5 * d.z;
      vec3 c = mix(vec3(.012, .06, .085), vec3(.004, .018, .04), smoothstep(.15, .8, y));
      c = mix(c, vec3(.13, .018, .045), exp(-y * 6.) * (.35 + .65 * z)); c = mix(c, vec3(.42, .1, .03), exp(-y * 16.) * (.2 + .8 * z) * .7);
      return c; }
    uniform sampler2D uSh0, uSh1, uSh2; uniform mat4 uM0, uM1, uM2;
    float pcf(sampler2D map, mat4 M, vec3 P){
      vec4 q = M * vec4(P, 1.); vec3 s = q.xyz * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.;
      float a = texture2D(uNoise, gl_FragCoord.xy / 128.).r * 6.283, sum = 0.;
      for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + .5) / float(TAPS)) * 3. / float(SH), t = a + float(i) * 2.4; sum += step(s.z - .0016, textureLod(map, s.xy + vec2(cos(t), sin(t)) * r, 0.).r); }
      return sum / float(TAPS); }
    float shade(vec3 P, vec3 N){
      vec3 Q = P + N * .06; float s = P.z > -5. ? pcf(uSh0, uM0, Q) : P.z > -50. ? pcf(uSh1, uM1, Q) : pcf(uSh2, uM2, Q);
      float contact = mix(.6, 1., smoothstep(-.05, .9, P.y + max(N.y, 0.))); // darkness gathers where things meet the floor
      return mix(.38, 1.08, s) * contact * (1. - .28 * max(-N.y, 0.)); }
    // light from a lamp scattered by the air along the line of sight
    float scatter(vec3 ro, vec3 rd, float len, vec3 l){ vec3 q = ro - l; float b = dot(rd, q), h = sqrt(max(dot(q, q) - b * b, .6)); return (atan((len + b) / h) - atan(b / h)) / h; }
    vec3 done(vec3 c, vec3 P){
      vec3 v = P - cameraPosition; float r = length(v); c = mix(mix(vec3(.004, .016, .03), sky(v / r), .3) * uSky, c, exp(-max(r - 20., 0.) * .0036));
      vec3 d = v / r; float len = min(r, 160.);
      c += vec3(1., .46, .13) * .016 * lit(vec3(0., 0., 12.)) * (scatter(cameraPosition, d, len, vec3(0., 3., 2.)) + scatter(cameraPosition, d, len, vec3(0., 3., -30.)) * .5);
      c += vec3(1., .42, .1) * .05 * lit(vec3(0., 0., ${TANK.toFixed(1)})) * scatter(cameraPosition, d, len, vec3(0., 3.5, ${(TANK - 1).toFixed(1)}));
      c = 1. - exp(-c * 1.42); c = mix(c, c * c * (3. - 2. * c), .3); return pow(c, vec3(1. / 2.2)); }`;
  const surface = (mirror = -99) => new T.ShaderMaterial({
    uniforms: { ...U, uMir: { value: mirror } }, side: T.DoubleSide,
    vertexShader: `attribute vec3 color; attribute vec4 aMat; varying vec3 vW, vN, vC; varying vec4 vM;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = color; vM = aMat; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SH ${SH}
#define TAPS ${small ? 4 : 9}
 varying vec3 vW, vN, vC; varying vec4 vM; uniform float uMir; ${LIGHT}
      // explicit gradients: texture reads inside branches otherwise make Windows drivers very slow to build the shader
      vec2 gx, gy;
      float tex(vec2 u, vec2 k){ return textureGrad(uNoise, u * k, gx * k, gy * k).r; }
      float carve(vec2 uv){ vec2 q = vec2(uv.x / 1.1 + step(1., mod(uv.y / .55, 2.)) * .5, uv.y / .55), e = min(fract(q), 1. - fract(q)) * vec2(1.1, .55);
        float f = mod(uv.y, 2.2); vec2 d = vec2(fract(uv.x * 3.2) - .5, (f - 1.65) * 3.2);
        return smoothstep(0., .025, min(e.x, e.y)) * .016 + step(1.45, f) * step(f, 1.85) * (smoothstep(.42, .3, abs(d.x) + abs(d.y) * .8) - .6 * smoothstep(.16, .08, length(d))) * .03 + tex(uv, vec2(.43)) * .008; }
      // height in metres, plus colour and roughness, for each material family
      float relief(float m, vec2 uv, out float tone, out float rough){
        float h = 0.;
        float a = tex(uv, vec2(.09)), b = tex(uv, vec2(.43)), c = tex(uv, vec2(1.9));
        if (m < .5) { float streak = tex(uv, vec2(.9, .06)); float chip = smoothstep(.58, .8, a * .75 + b * .25);
          tone = .86 + .24 * b - .18 * smoothstep(.4, .85, streak) - .12 * chip; rough = .75; h = a * .012; }
        else if (m < 1.5) { tone = .92 + .16 * b; rough = .16 + .3 * a; h = b * .004; }
        else if (m < 2.5) { vec2 q = uv * 9.; q.x += step(1., mod(q.y, 2.)) * .5; float butta = smoothstep(.22, .14, length(fract(q) - .5));
          tone = .92 + .16 * (b - .5) + butta * .34; rough = .46 - butta * .14; h = 0.; }
        else if (m < 3.5) { vec2 q = vec2(uv.x / 1.1 + step(1., mod(uv.y / .55, 2.)) * .5, uv.y / .55); vec2 e = min(fract(q), 1. - fract(q)) * vec2(1.1, .55);
          float joint = smoothstep(0., .025, min(e.x, e.y)); float block = textureLod(uNoise, floor(q) * .1371 + .03, 0.).r;
          float f = mod(uv.y, 2.2); float band = step(1.45, f) * step(f, 1.85); vec2 d = vec2(fract(uv.x * 3.2) - .5, (f - 1.65) * 3.2);
          float petal = band * (smoothstep(.42, .3, abs(d.x) + abs(d.y) * .8) - .6 * smoothstep(.16, .08, length(d)));
          tone = (.66 + .5 * block + .3 * (c - .5)) * mix(.55, 1., joint) + petal * .22 - .2 * smoothstep(.55, .85, a); rough = .62; h = joint * .016 + petal * .03 + b * .008; }
        else if (m < 4.5) { tone = .72 + .62 * tex(uv, vec2(6.)); rough = .9; h = 0.; }
        else if (m > 5.5 && m < 6.5) { float w = abs(tex(uv, vec2(.5, 2.4)) - .5); tone = .75 + w * 1.1; rough = .85; h = w * .03; } else {
        tone = .85 + .3 * b; rough = .6; }
        return h; }
      void main(){
        float m = vM.x; vec3 P = vW, N = normalize(vN), V = normalize(vW - cameraPosition);
        if (m > 7.5) { // the names: polished gold, bright faces, warm shaded sides
          if (uMir > -90. && vW.y > uMir) discard;
          float face = smoothstep(.55, .95, abs(N.z)), rise = smoothstep(-.6, .7, N.y);
          vec3 gold = mix(vec3(.2, .07, .008), mix(vec3(.82, .42, .05), vec3(1.25, .86, .3), smoothstep(${LOW ? '-.8, 3.6' : '.4, 4.4'}, abs(vW.y))), max(face, rise));
          gold += vec3(1., .85, .55) * pow(max(dot(reflect(V, N), normalize(vec3(-.3, .45, .85))), 0.), 18.) * .9;
          gl_FragColor = vec4(done(gold * (.06 + .94 * lit(vW)), vW), 1.); return; }
        bool thin = (m > 1.5 && m < 2.5) || m > 3.5 && m < 5.5 || m > 6.5 && m < 7.5;
        if (thin && dot(N, V) > 0.) N = -N;
        float along = 0.;
        if (m > 4.5 && m < 5.5 || m > 6.5) { // alpha mask: cut the leaf outline and leaflets
          float side = abs(vM.z - .5) * 2.; along = vM.w;
          if (m > 6.5) { if (side > .09 && fract(along * 22. + side * 3.2) > mix(.92, .3, side)) discard; }
          else if (side > .3 && fract(along * 9. + side * 1.4 + textureLod(uNoise, vM.zw * 3., 0.).r) > .93) discard; }
        if (uMir > -90.) { if (vW.y > uMir) discard; P.y = 2. * uMir - P.y; N.y = -N.y; }
        vec3 a = abs(N); vec2 uv = a.y > .6 ? P.xz : a.x > .6 ? P.zy : P.xy;
        gx = dFdx(uv); gy = dFdy(uv);
        float tone, rough, h = relief(m, uv, tone, rough);
        float far = smoothstep(34., 7., distance(vW, cameraPosition));
        if (uMir < -90. && far > 0. && (m > 2.5 && m < 3.5 || m > 5.5 && m < 6.5)) { // displacement as a bent normal
          vec3 dx = dFdx(vW), dy = dFdy(vW), R1 = cross(dy, N), R2 = cross(N, dx); float det = dot(dx, R1);
          vec2 s = m < 3.5 ? vec2(carve(uv + gx), carve(uv + gy)) - carve(uv) : vec2(dFdx(h), dFdy(h));
          vec3 g = sign(det) * (s.x * R1 + s.y * R2); N = normalize(abs(det) * N - g * far * 1.4); }
        tone = mix(1., tone, .45 + .55 * far);
        vec3 alb = vC * tone;
        if (m > 4.5 && m < 5.5 || m > 6.5) alb *= .7 + .6 * smoothstep(.12, 0., abs(vM.z - .5)) + .3 * along;
        if (m < .5) alb = mix(alb, vec3(.16, .11, .08), smoothstep(.58, .82, tex(uv, vec2(.09)) * .75 + tex(uv, vec2(.43)) * .25) * .55); // splat bare stone through the paint
        float sh = shade(P, N);
        vec3 L = light(P, N) * sh, c;
        vec3 H = normalize(vec3(.2, .55, .8) - V); float spec = pow(max(dot(N, H), 0.), mix(120., 6., rough)) * (1. - rough) * sh;
        float g = lit(P), fr = pow(1. - max(dot(N, -V), 0.), 4.);
        if (m > .5 && m < 1.5) { // brass: reflects a warm courtyard below a deep blue sky
          vec3 R = reflect(V, N); float y = R.y + (tex(uv, vec2(1.3)) - .5) * rough;
          vec3 env = mix(vec3(.16, .06, .02), vec3(1.1, .58, .2), smoothstep(-.6, .05, y)); env = mix(env, vec3(.1, .2, .32), smoothstep(.15, .7, y));
          env += vec3(.9, .65, .35) * pow(max(sin(R.x * 7. + R.z * 5.) * sin(y * 6.), 0.), 6.) * (1. - rough);
          c = alb * env * (.14 * uSky + .46 * g) * (.45 + .55 * sh) + alb * L * .34 + vec3(1., .82, .5) * spec * g * 1.1;
        } else {
          c = alb * L * (thin ? 1.2 : 1.);
          c += (vec3(1., .62, .28) * spec * g + vec3(.1, .22, .32) * spec * uSky) * (m < 3.5 && m > 2.5 ? .35 : .7);
          c += fr * (m > 1.5 && m < 2.5 ? alb * 1.6 : vec3(.5, .22, .08) * .25) * g * sh; // silk sheen and lamp rim
          if (thin) c += alb * vec3(1., .5, .2) * g * .12 * sh; // light through petals and leaves
        }
        c += vC * vM.y * g;
        gl_FragColor = vec4(done(c, vW), 1.);
      }`,
  });
  const solid = surface();
  const groups = {};
  const mesh = (kit, name, plane) => {
    const geo = kit.build(), m = new T.Mesh(geo, solid); scene.add(m); groups[name] = [m];
    if (!small || name !== 'court') { const r = new T.Mesh(geo, surface(plane)); r.scale.y = -1; r.position.y = 2 * plane; scene.add(r); groups[name].push(r); }
  };
  const stands = LOW && new T.Mesh(beside.build(), solid); if (stands) scene.add(stands);
  mesh(court, 'court', 0); mesh(hall, 'hall', 0); mesh(tank, 'tank', WATER);

  // Flames and bulbs
  const pointMat = (plane) => new T.ShaderMaterial({
    uniforms: { ...U, uMir: { value: plane } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 aL; uniform float uPx, uTime, uWave, uMir; varying vec2 vS; varying float vA;
      void main(){ vec3 p = position; float on = smoothstep(0., 3., uWave - distance(p, vec3(${LAMP.map((n) => n.toFixed(1))}))); vS = aL.yz;
        if (aL.z > 2.5) { p.y = mod(p.y + uTime * (.5 + aL.y), 70.) + 12.; p.x += sin(uTime * .2 + aL.y * 40.) * 1.6; } else if (aL.z > 1.5) { p.x += sin(uTime * .3 + aL.y * 40.) * .25; p.z += cos(uTime * .26 + aL.y * 60.) * .25; p.y += sin(uTime * 1.3 + aL.y * 30.) * .02; }
        if (uMir > -90.) p.y = 2. * uMir - p.y;
        vec4 m = viewMatrix * vec4(p, 1.); float d = -m.z; float s = aL.x * (aL.z > .5 ? 2.1 : 1.5) * uPx / max(d, .1);
        float f = 1. - .16 * sin(uTime * (7. + aL.y * 6.) + aL.y * 90.) * sin(uTime * 3.7 + aL.y * 50.); vA = on * f * min(1., s / 3.) * exp(-d * .004);
        gl_PointSize = on < .01 ? 0. : clamp(s * (.6 + .4 * on), 3., 420.); m.z += .12; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vS; varying float vA; uniform float uTime, uMir;
      void main(){ vec2 p = gl_PointCoord * 2. - 1.; if (uMir < -90.) p.y = -p.y; float r = length(p); if (r > 1.) discard;
        float glow = pow(1. - r, 3.) * .3; vec3 c = vec3(1., .42, .1) * glow;
        if (vS.y > 2.5) { float w = .34 + p.y * -.07; float f = smoothstep(.04, 0., max(abs(p.x) - w, abs(p.y) - .46)); c = vec3(1., .42, .1) * pow(1. - r, 2.) * .3 + mix(vec3(.95, .3, .05), vec3(1., .85, .45), smoothstep(-.2, .46, -p.y * (uMir > -90. ? -1. : 1.))) * f; }
        else if (vS.y > .5) { vec2 q = p; q.x += sin(uTime * 5. + vS.x * 60. + p.y * 3.) * .035 * (p.y + .3); float y = (q.y + .26) / .62; float w = .125 * sqrt(max(y, 0.)) * (1. - y) * 2.1; float f = (y > 0. && y < 1.) ? smoothstep(w, w * .35, abs(q.x)) : 0.; c += mix(vec3(1., .5, .1), vec3(1., .93, .66), f) * f * 1.25; }
        else c += vec3(1., .82, .5) * smoothstep(.22, .05, r);
        gl_FragColor = vec4(c * vA * (uMir > -90. ? .55 : 1.), 1.); }`,
  });
  const points = pointMat(-99);
  for (const [name, plane] of [['court', 0], ['hall', 0], ['tank', WATER]]) {
    const a = lamps[name], n = a.length / 6, p = new Float32Array(n * 3), l = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p.set(a.slice(i * 6, i * 6 + 3), i * 3); l.set(a.slice(i * 6 + 3, i * 6 + 6), i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aL', new T.BufferAttribute(l, 3));
    const o = new T.Points(g, points); o.frustumCulled = false; o.renderOrder = 5; scene.add(o); groups[name].push(o);
    const r = new T.Points(g, pointMat(plane)); r.frustumCulled = false; r.renderOrder = 1; scene.add(r); groups[name].push(r); (groups[name].mirror = [r]).push(...(groups[name].length > 3 ? [groups[name][1]] : []));
  }

  // Polished floors and water, drawn over the mirrored world
  const floorMat = (water) => new T.ShaderMaterial({
    uniforms: { ...U, uRef: { value: 1 } }, transparent: true, depthWrite: true,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#define SH ${SH}
#define TAPS ${small ? 4 : 9}
 varying vec3 vW; uniform float uRef; ${LIGHT}
      void main(){ vec3 V = normalize(vW - cameraPosition); float r = distance(vW, cameraPosition), f = pow(1. - abs(V.y), 3.);
        ${water ? `vec2 u = vW.xz; float w = texture2D(uNoise, u * vec2(.035, .09) + uTime * .012).r + texture2D(uNoise, u * vec2(.06, .11) - uTime * .015).g; w = (w - 1.) * exp(-r * .02);
        vec3 c = vec3(.004, .035, .04) + vec3(1., .42, .12) * lit(vW) * (.035 + max(w, 0.) * .22) + sky(vec3(V.x, -V.y, V.z)) * uSky * (.12 + f * .5);
        gl_FragColor = vec4(done(c, vW), mix(1., .62 - f * .3 + w * .35, uRef));` : `
        vec2 s = vW.xz / vec2(1.5, 1.5); s.x += step(1., mod(s.y, 2.)) * .5; vec2 id = floor(s), e = min(fract(s), 1. - fract(s)); float j = smoothstep(0., .02, min(e.x, e.y));
        float n = texture2D(uNoise, vW.xz * .13).r * .5 + texture2D(uNoise, vW.xz * .7).g * .5, k = texture2D(uNoise, id * .137).r;
        float worn = smoothstep(.45, .68, texture2D(uNoise, vW.xz * .019).r * .7 + n * .3);
        float grain = texture2D(uNoise, vW.xz * 2.3).g, k2 = texture2D(uNoise, id * .271 + .5).g;
        vec3 c = mix(vec3(.09, .055, .05), vec3(.25, .15, .1), k); c = mix(c, vec3(.16, .13, .12), step(.66, k2)); // tile colour variation
        c = mix(c, vec3(.22, .12, .06) * (.8 + grain * .5), worn); // splat earth into the worn places
        c *= (.62 + n * .5 + grain * .35) * mix(.3, 1., j);
        vec2 pg = vW.xz * 4.5, pi = floor(pg); float pr = texture2D(uNoise, pi * .0877).r; float petal = step(.968, pr) * smoothstep(.42, .28, length((fract(pg) - .5) * vec2(1., 1.8)));
        c = mix(c, pr > .988 ? vec3(.6, .03, .08) : vec3(.95, .36, .02), petal * step(abs(vW.x), 9.) * smoothstep(40., 15., r));
        c *= light(vW + vec3(0., .02, 0.), vec3(0., 1., 0.)) * shade(vW, vec3(0., 1., 0.));
        gl_FragColor = vec4(done(c, vW), mix(1., .86 - f * .4 + (1. - j) * .14 + (n - .5) * .2 + worn * .14 + petal, uRef * smoothstep(70., 30., r)));`}
      }`,
  });
  const stone = floorMat(false), water = floorMat(true);
  const plane = (x, z, w, d, y, m) => { const p = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); p.position.set(x, y, z); p.renderOrder = 2; scene.add(p); };
  plane(0, 28, 240, 82, 0, stone); plane(0, -33.5, 240, 41, 0, stone); plane(0, TANK, 48, 48, WATER, water); // meets the banks
  for (const s of [-1, 1]) plane(s * 72.3, TANK, 96, 48, 0, stone); plane(0, -142, 240, 80, 0, stone);

  // Kolam and painted ceiling
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const petals = (g, n, r0, r1, w, fill, line, lw) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * Math.PI * 2); g.beginPath(); g.moveTo(0, -r0); g.bezierCurveTo(w, -r0 - (r1 - r0) * 0.25, w, -r0 - (r1 - r0) * 0.7, 0, -r1); g.bezierCurveTo(-w, -r0 - (r1 - r0) * 0.7, -w, -r0 - (r1 - r0) * 0.25, 0, -r0); if (fill) { g.fillStyle = Array.isArray(fill) ? fill[i % fill.length] : fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } g.restore(); } };
  const ring = (g, r, w, c) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  const size = small ? 1024 : 2048;
  const kolamTex = canvasTex(size, size, (g) => {
    g.translate(size / 2, size / 2); g.scale(size / 1040, size / 1040);
    const w = '#fffaf0'; petals(g, 32, 440, 512, 34, null, w, 5); ring(g, 436, 16, '#b3261e'); ring(g, 422, 4, w); ring(g, 450, 4, w);
    petals(g, 16, 300, 418, 58, ['#e0457b', '#f5a71b', '#1f9d96', '#e2553d'], w, 6); petals(g, 16, 318, 384, 26, ['#ffd0dd', '#fff0b8', '#c4f0ea', '#ffd2bd'], null); g.rotate(Math.PI / 16); petals(g, 16, 300, 372, 16, '#4f9a45', w, 4); g.rotate(-Math.PI / 16);
    ring(g, 294, 12, '#b3261e'); ring(g, 304, 4, w); ring(g, 284, 4, w);
    // sikku kolam: one looping line round a diamond of dots
    const H = 4, S = 58, inside = (x, y) => Math.abs(x) + Math.abs(y) <= H, D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    g.strokeStyle = w; g.lineWidth = 6.5; g.lineCap = 'round';
    for (let y = -H; y <= H; y++) for (let x = -H; x <= H; x++) if (inside(x, y)) {
      for (let c = 0; c < 4; c++) { const [A, B] = [D4[c], D4[(c + 1) % 4]], e = (P, O) => { const o = inside(x + P[0], y + P[1]), q = o ? 0.17 : 0.34; return [x + P[0] / 2, y + P[1] / 2, x + P[0] / 2 + O[0] * q - (o ? P[0] * q : 0), y + P[1] / 2 + O[1] * q - (o ? P[1] * q : 0)].map((n) => n * S); }, p = e(A, B), q = e(B, A); g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(p[2], p[3], q[2], q[3], q[0], q[1]); g.stroke(); }
      g.beginPath(); g.arc(x * S, y * S, 6.5, 0, 7); g.fillStyle = '#ffd36b'; g.fill();
    }
  });
  const ceilTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#0e5a58'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#e8a531'; g.lineWidth = 14; g.strokeRect(12, 12, 488, 488); g.strokeStyle = '#a3203a'; g.lineWidth = 18; g.strokeRect(34, 34, 444, 444); g.translate(256, 256);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.save(); g.translate(x * 172, y * 172); petals(g, 8, 6, 44, 15, ['#f2b134', '#f6e2bd'], '#5a1020', 2); g.restore(); }
    g.beginPath(); g.arc(0, 0, 186, 0, 7); g.fillStyle = '#a3203a'; g.fill(); petals(g, 20, 118, 184, 24, ['#f2b134', '#f6e2bd'], '#5a1020', 3); g.beginPath(); g.arc(0, 0, 120, 0, 7); g.fillStyle = '#143f6b'; g.fill(); petals(g, 14, 40, 116, 26, ['#e85a8c', '#ff9eb8'], '#fbe9c8', 3); petals(g, 10, 4, 62, 17, '#ffd36b', '#8a3a10', 3);
  });
  const decal = (map, reveal) => new T.ShaderMaterial({
    uniforms: { ...U, uMap: { value: map } }, transparent: reveal, depthWrite: !reveal, side: T.DoubleSide,
    vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#define SH ${SH}
#define TAPS ${small ? 4 : 9}
 varying vec3 vW; varying vec2 vU; uniform sampler2D uMap; ${LIGHT}
      void main(){ vec4 t = texture2D(uMap, vU); vec3 c = pow(t.rgb, vec3(2.2)); ${reveal ? `float a = atan(vW.x, vW.z - 13.5) / 6.283 + .5, r = distance(vW, vec3(0., vW.y, 13.5)) / 6.6; t.a *= smoothstep(0., .12, uWave * .032 - .55 - r * .7 + sin(a * 100.5) * .02); c *= light(vW, vec3(0., 1., 0.)) * 1.5 + lit(vW) * .34; if (t.a < .01) discard;` : 'c *= light(vW, vec3(0., -1., 0.)) * 1.7 + lit(vW) * .05;'}
        gl_FragColor = vec4(done(c, vW), t.a); }`,
  });
  const kolam = new T.Mesh(new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), decal(kolamTex, true)); kolam.position.set(0, 0.012, 13.5); kolam.renderOrder = 3; scene.add(kolam);
  const ceil = decal(ceilTex, false);
  for (let i = 0; i < 6; i++) for (let j = -1; j <= 1; j++) { const p = new T.Mesh(new T.PlaneGeometry(j ? 4.6 : 6.4, 5.3).rotateX(Math.PI / 2), ceil); p.position.set(j * 5.95, 7.3, -11 - i * 6); scene.add(p); groups.hall.push(p); }

  /* ---------- Sculpted models: museum scans and a carved elephant ---------- */
  const unpack = (str, Type) => { const bin = atob(str), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new Type(bytes.buffer); };
  const loading = [];
  const picture = (src, srgb) => { const img = new Image(), t = new T.Texture(img); img.src = src; t.flipY = false; t.anisotropy = 4; loading.push(img.decode().then(() => { t.needsUpdate = true; renderer.initTexture(t); })); return t; };
  const statue = (m, stone, key) => new T.ShaderMaterial({
    uniforms: { ...U, uMap: { value: m.map }, uNor: { value: m.nor }, uStone: { value: stone }, uKey: { value: key }, uMir: m.mir }, side: T.DoubleSide,
    vertexShader: 'varying vec3 vW, vN; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#define SH ${SH}
      #define TAPS ${small ? 4 : 9}
      varying vec3 vW, vN; varying vec2 vU; uniform sampler2D uMap, uNor; uniform float uStone, uMir; uniform vec3 uKey; ${LIGHT}
      void main(){
        vec3 P = vW, N = normalize(vN), V = normalize(vW - cameraPosition);
        if (uMir > -90.) { if (vW.y > uMir) discard; }
        else { // normal map, with the surface frame worked out from screen derivatives
          vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(vU), s1 = dFdy(vU);
          vec3 p1 = cross(q1, N), p0 = cross(N, q0), Tn = p1 * s0.x + p0 * s1.x, B = p1 * s0.y + p0 * s1.y; float k = inversesqrt(max(dot(Tn, Tn), dot(B, B)) + 1e-12);
          vec3 n = texture2D(uNor, vU).xyz * 2. - 1.; N = normalize(mat3(Tn * k, B * k, N) * n); }
        if (uMir > -90.) { P.y = 2. * uMir - P.y; N.y = -N.y; }
        vec3 tx = pow(texture2D(uMap, vU).rgb, vec3(2.2));
        float g = lit(P), sh = shade(P, N);
        vec3 d = uKey - P; float r = length(d); vec3 l = d / r;
        vec3 key = vec3(1., .62, .28) * (max(dot(N, l), 0.) * 2.4 + .12) * g / (1. + r * r * .07);
        vec3 L = light(P, N) * sh * .7 + key * mix(.55, 1., sh);
        vec3 H = normalize(l - V); float spec = pow(max(dot(N, H), 0.), mix(48., 14., uStone)) * g;
        float rim = pow(1. - max(dot(N, -V), 0.), 3.);
        vec3 alb = mix(tx * vec3(2.1, 1.6, 1.05), vec3(dot(tx, vec3(.3, .59, .11))) * vec3(.95, .82, .7) + tx * .22, uStone);
        vec3 c = alb * L + vec3(1., .7, .32) * spec * mix(.9, .16, uStone) + rim * (vec3(.6, .3, .08) * g * mix(.5, .2, uStone) + vec3(.05, .13, .2) * uSky);
        gl_FragColor = vec4(done(c, vW), 1.); }`,
  });
  const extras = { court: [], tank: [] };
  if (Models) {
    const load = (name) => {
      const e = Models[name], g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(Float32Array.from(unpack(e.pos, Int16Array), (v) => v / 16000), 3));
      g.setAttribute('normal', new T.BufferAttribute(unpack(e.nrm, Int8Array), 3, true));
      g.setAttribute('uv', new T.BufferAttribute(unpack(e.uv, Uint16Array), 2, true));
      g.setIndex(new T.BufferAttribute(unpack(e.idx, e.wide ? Uint32Array : Uint16Array), 1));
      return { g, map: picture(e.map), nor: picture(e.nor) };
    };
    const place = (set, m, stone, key, pos, turn, h, plane) => {
      for (const mirror of [false, true]) {
        const o = new T.Mesh(m.g, statue({ ...m, mir: { value: mirror ? plane : -99 } }, stone, new T.Vector3(...key)));
        o.position.set(...pos); o.rotation.y = turn; o.scale.setScalar(h);
        if (mirror) { o.scale.y = -h; o.position.y = 2 * plane - pos[1]; }
        scene.add(o); groups[set].push(o); if (!mirror) extras[set].push(o);
      }
    };
    const el = load('elephant'), ga = load('ganesha'), na = load('nataraja');
    for (const x of [-1, 1]) place('court', el, 1, [x * 2.5, 3.5, 11], [x * 5.4, 0.5, 6.9], Math.PI / 2 - x * 0.3, 3.7, 0);
    for (const [set, m, at_, plane] of [['court', ga, SHRINES.ganesha, 0], ['tank', na, SHRINES.nataraja, WATER]]) {
      const [x, y, z] = at_.p, f = [Math.sin(at_.turn), Math.cos(at_.turn)];
      place(set, m, 0, [x + f[0] * 2.6, y + 3.6, z + f[1] * 2.6], [x, y + 1.38, z], at_.turn, at_.h, plane);
    }
  }

  /* ---------- Sky ---------- */
  const dome = new T.Mesh(new T.SphereGeometry(500, 32, 20), new T.ShaderMaterial({
    uniforms: U, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); }',
    fragmentShader: `#define SH ${SH}
#define TAPS ${small ? 4 : 9}
 varying vec3 vD; ${LIGHT}
      void main(){ vec3 d = normalize(vD); vec3 c = sky(d) * (.25 + .75 * uSky);
        vec2 q = vec2(atan(d.x, d.z) * 60., d.y * 95.), id = floor(q), f = fract(q) - .5; vec2 h = texture2D(uNoise, (id + .5) / 128.).rg; float s = step(.93, h.x) * smoothstep(.16 * h.y + .03, 0., length(f - (h.yx - .5) * .5)); c += vec3(1., .88, .7) * s * smoothstep(.08, .4, d.y) * (.5 + .4 * sin(uTime * (1. + h.y * 2.) + h.y * 40.)) * .7;
        float m = dot(d, normalize(vec3(.42, .62, -.72))); c += vec3(1., .86, .62) * (smoothstep(.99945, .99965, m) * (.75 + .25 * texture2D(uNoise, d.xy * 3.).r) + pow(max(m, 0.), 300.) * .28 + pow(max(m, 0.), 24.) * .05) * uSky;
        c = 1. - exp(-c * 1.55); gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), 1.); }`,
  })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

  /* ---------- Sacred fire ---------- */
  const fire = new T.Mesh(new T.PlaneGeometry(1.9, 3).translate(0, 1.25, 0), new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform float uTime, uWave; uniform sampler2D uNoise;
      void main(){ vec2 p = vec2(vU.x * 2. - 1., vU.y); float n = texture2D(uNoise, vec2(p.x * .035, p.y * .03 - uTime * .02)).r + .5 * texture2D(uNoise, vec2(p.x * .08 + .3, p.y * .06 - uTime * .045)).g; n /= 1.5;
        float w = .62 * (1. - p.y) * smoothstep(-.1, .16, p.y); float f = smoothstep(w, w * .1, abs(p.x + (n - .5) * .7 * p.y)) * smoothstep(1., .1, p.y + (n - .5) * 1.1);
        vec3 c = mix(vec3(.9, .13, .01), vec3(1., .72, .2), smoothstep(.2, .8, f)) * f * 1.3 + vec3(1., .9, .6) * smoothstep(.75, 1., f) * .5; c += vec3(1., .35, .08) * .16 * max(0., 1. - length(vec2(p.x, (p.y - .35) * 1.6)));
        gl_FragColor = vec4(c * step(80., uWave), 1.); }`,
  })); fire.position.set(0, 1.05, TANK + 0.9); fire.renderOrder = 6; scene.add(fire);

  /* ---------- The names, in gold letters taller than a person ---------- */
  const font = new Font(letters);
  const words = ['Aaradhya', '&', 'Vihaan'].map((w) => {
    const g = new T.ExtrudeGeometry(font.generateShapes(w, 2.3), { depth: 0.42, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.05, bevelSegments: 3, curveSegments: 7 });
    g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, 0, 0);
    const k = new Kit(); k.add(g, '#ffbf45', [0, 0, 0], 1, [0, 0, 0], 8, 0);
    const m = new T.Mesh(k.build(), solid), r = new T.Mesh(m.geometry, groups.hall[1].material); r.scale.y = -1; const o = new T.Group(); o.add(m, r); o.userData.w = b.max.x - b.min.x; scene.add(o); return o;
  });

  /* ---------- Camera path: t is the chapter number ---------- */
  const keys = [
    { t: 0, p: [0, 2.6, 38], l: [0, 9.6, 0], f: 54, q: { p: [0, 2.6, 39], l: [0, 9.4, 0], f: 80 } },
    { t: 0.55, p: [0, 10, 30], l: [0, 4, 8], f: 52 },
    { t: 1, p: [-3.3, 3.7, 21.4], l: [-6.1, 2.3, 15.5], f: 48, s: 0.2, q: { p: [-4.6, 3.6, 21.4], l: [-7.4, 2.1, 15.5], f: 62 } },
    { t: 1.55, p: [0, 5, 19], l: [0, 5, 0], f: 54 },
    { t: 2, p: [0, 1.9, 14.5], l: [0, 5.4, 0], f: 58, q: { p: [0, 2.6, 18.5], l: [0, 4.2, 0], f: 76 } },
    { t: 2.5, p: [0, 1.8, 0], l: [0, 2.4, -22], f: 56 },
    { t: 3, p: [-0.7, 1.95, -11.2], l: [2.1, 0.95, -17], f: 48, s: 0.17, q: { p: [0.2, 2.3, -11], l: [2.1, 0.8, -17], f: 56 } },
    { t: 3.5, p: [0.1, 2.2, -20], l: [-0.3, 2.6, -40], f: 56 },
    { t: 4, p: [0.7, 1.95, -27.2], l: [-2.1, 0.95, -33], f: 48, s: -0.17, q: { p: [-0.2, 2.3, -27], l: [-2.1, 0.8, -33], f: 56 } },
    { t: 4.5, p: [0, 2.2, -43], l: [0, 3.2, TANK], f: 54 },
    { t: 5, p: [0, 2.4, -63.5], l: [0, 3.6, TANK], f: 52, s: 0.2, q: { p: [0, 2.6, -58], l: [0, 3.6, TANK], f: 66 } },
    { t: 5.5, p: [9, 1.1, -60], l: [0, 4, TANK], f: 52 },
    { t: 6, p: [19.5, 1.5, -63], l: [6, 3, TANK - 1], f: 50, s: -0.16, q: { p: [19, 2.2, -61], l: [11.5, 1.6, -71], f: 62 } },
    { t: 6.5, p: [32, 11, -80], l: [0, 4, -70], f: 50 },
    { t: 7, p: [44, 26, -108], l: [0, 5, -46], f: 46, s: 0.17, q: { p: [42, 32, -112], l: [0, 6, -52], f: 60 } },
    { t: 8, p: [50, 33, -112], l: [0, 27, -30], f: 50, q: { p: [50, 36, -114], l: [0, 26, -30], f: 64 } },
    { t: 9, p: [52, 38, -112], l: [0, 44, -30], f: 50 },
  ];
  let tall = false;
  const upright = matchMedia('(orientation: portrait)');
  const pick = (k) => { const q = tall && k.q ? { ...k, ...k.q } : k; return [...q.p, ...q.l, q.f, tall ? 0 : k.s || 0]; };
  const pose = (t) => { // Hermite through the keys, so the walk never jerks
    const i = Math.min(keys.length - 2, Math.max(0, keys.findIndex((k) => k.t > t) - 1 + (t >= keys.at(-1).t ? keys.length : 0)));
    const [a, b] = [keys[i], keys[i + 1]], h = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / h)), [A, B] = [pick(a), pick(b)];
    const Z = keys[i - 1], C = keys[i + 2], zp = Z && pick(Z), cp = C && pick(C);
    return A.map((v, j) => { const m0 = zp ? (B[j] - zp[j]) / (b.t - Z.t) : 0, m1 = cp ? (cp[j] - v) / (C.t - a.t) : 0, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 * 0.8 + (3 * u2 - 2 * u3) * B[j] + (u3 - u2) * h * m1 * 0.8; });
  };

  let W = 1, H = 1, ratio = 1;
  const cap = small ? 2 : 1.6;
  let shine = true; // floor reflections
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; tall = upright.matches; ratio = Math.min(devicePixelRatio, cap, ratio === 1 ? 9 : ratio);
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H;
    if (stands) { const l = groups.court[1].geometry.attributes.aL; for (let i = lit[0]; i < lit[1]; i++) l.setX(i, tall ? 0.6 : 0); l.needsUpdate = true; }
    const k = tall ? Math.min(0.72, W / H * 1.36) : Math.min(1, W / H * 0.66);
    if (tall) { [[4.55, 0], [2.85, -0.1], [1.05, 0]].forEach(([y, x], i) => { words[i].children[0].position.set(0, y, 0); words[i].children[1].position.set(0, -y, 0); words[i].position.set(x, 0, 21); words[i].userData.s = k * 1.42; }); }
    else { const gap = 0.75, total = words.reduce((s, w) => s + w.userData.w, gap * 2); let x = -total / 2; words.forEach((w) => { w.children.forEach((c, i) => c.position.set(0, i ? -0.85 : 0.85, 0)); w.position.set((x + w.userData.w / 2) * k, 0, 21); w.scale.setScalar(k); x += w.userData.w + gap; }); }
  };
  ratio = Math.min(devicePixelRatio, cap); resize();

  const INTRO = [0, 1.28, 43.7, 0, 1.12, 41, 46, 0], state = { wave: 0, sky: 0.1, intro: 0, mx: 0, my: 0 };
  let mx = 0, my = 0, slow = 0, seen = 0;
  let live = false; // nothing is drawn until the shaders are built, or the page would freeze on them
  const render = (t, time, dt) => {
    if (!live) return;
    U.uTime.value = calm ? 1 : time; U.uWave.value = state.wave; U.uSky.value = state.sky;
    let v = pose(t);
    if (state.intro < 1) { const e = state.intro, I = tall ? [0, 1.25, 44.3, 0, 1.05, 41, 50, 0] : INTRO; v = v.map((n, i) => I[i] + (n - I[i]) * e); v[1] += Math.sin(e * Math.PI) * 1.5; }
    if (small && !calm) { state.mx = Math.sin(time * 0.35) * 0.9; state.my = Math.sin(time * 0.23) * 0.6; } // no mouse on a phone: the view drifts by itself
    mx += (state.mx - mx) * Math.min(1, dt * 3); my += (state.my - my) * Math.min(1, dt * 3);
    camera.position.set(v[0] + mx * 0.35, v[1] - my * 0.18, v[2]); camera.lookAt(v[3], v[4], v[5]);
    camera.fov = v[6]; camera.setViewOffset(W, H, -v[7] * W, tall && t > 0.4 ? Math.min(1, (t - 0.4) * 2) * H * 0.09 : 0, W, H); camera.updateProjectionMatrix();
    U.uPx.value = (H * ratio) / (2 * Math.tan((v[6] * Math.PI) / 360));
    // draw only the part of the temple that can be seen
    const z = v[2], high = v[1] > 9 && z < -50, show = (n, on, mir) => { groups[n].forEach((o) => { o.visible = on; }); groups[n].mirror.forEach((o) => { o.visible = on && mir; }); };
    show('court', z > -4 || t > 5.2, shine && z > 0); if (stands) stands.visible = tall && groups.court[0].visible; show('hall', z < 26 || state.intro < 1, shine && z > -46 && z < 20); show('tank', z < 6, z < -30);
    // on a phone the letters would fill the screen as the camera passes over them, so they shrink away first
    const left = tall ? 1 - Math.min(1, Math.max(0, (t - 0.03) / 0.2)) : 1;
    if (tall) words.forEach((w) => w.scale.setScalar(Math.max(0.001, w.userData.s * left * left * (3 - 2 * left))));
    words.forEach((w) => { w.visible = left > 0 && z > 21.5 && state.wave > 8; w.children[1].visible = shine && !tall && z > 24; }); kolam.visible = z > 0 || high; stone.uniforms.uRef.value = shine && z > -46 ? 1 : 0; fire.visible = z < -20; fire.lookAt(camera.position.x, fire.position.y, camera.position.z);
    present();
    // on a slow device, trade a little sharpness for smooth movement
    if (seen++ > 40 && dt < 0.25) { slow = slow * 0.97 + Math.min(dt, 0.05) * 0.03; /* one hiccup must not cost the glow */ if (slow > 0.024 && glow) { glow = false; slow = 0.012; seen = 0; } else if (slow > 0.024 && shine && small) { shine = false; slow = 0.012; seen = 0; } else if (slow > 0.024 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.85); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); slow = 0.012; seen = 0; } }
  };
  // one shadow map per area, rendered once: soft shadows for the price of a texture read
  {
    const depth = new T.ShaderMaterial({ side: T.DoubleSide,
      vertexShader: 'attribute vec4 aMat; varying float vY; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float uTop; varying float vY; void main(){ if (vY > uTop) discard; gl_FragColor = vec4(1.); }', uniforms: { uTop: { value: 99 } } });
    [['court', [0, 0, 16], [0.45, 0.72, 0.52], 34, 99], ['hall', [0, 0, -28], [0.4, 0.85, 0.34], 25, 5.4], ['tank', [0, 0, -82], [-0.42, 0.74, 0.52], 40, 99]].forEach(([name, c, dir, R, top], i) => {
      const cam = new T.OrthographicCamera(-R, R, R, -R, 1, 180), centre = new T.Vector3(...c);
      cam.position.copy(centre).addScaledVector(new T.Vector3(...dir).normalize(), 80); cam.lookAt(centre); cam.updateMatrixWorld();
      const rt = new T.WebGLRenderTarget(SH, SH, { depthTexture: new T.DepthTexture(SH, SH) });
      const only = new T.Scene(), m = new T.Mesh(groups[name][0].geometry, depth); only.add(m); depth.uniforms.uTop.value = top;
      for (const o of extras[name] || []) { const copy = new T.Mesh(o.geometry, depth); copy.position.copy(o.position); copy.rotation.copy(o.rotation); copy.scale.copy(o.scale); only.add(copy); }
      renderer.setRenderTarget(rt); renderer.render(only, cam);
      U['uSh' + i].value = rt.depthTexture; U['uM' + i].value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    });
    renderer.setRenderTarget(null);
  }

  // glow: bright flames bleed into the air around them (a slow device drops it, see render)
  let glow = true;
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const full = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: full, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const rtScene = new T.WebGLRenderTarget(2, 2, { samples: 4 }), rtA = new T.WebGLRenderTarget(2, 2), rtB = new T.WebGLRenderTarget(2, 2);
  const bright = pass('uniform sampler2D t; varying vec2 vU; void main(){ vec3 c = texture2D(t, vU).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.86, 1., l) * vec3(1., .78, .55), 1.); }', { t: { value: rtScene.texture } });
  const blur = pass('uniform sampler2D t; uniform vec2 d; varying vec2 vU; void main(){ vec3 c = texture2D(t, vU).rgb * .227; for (int i = 1; i < 5; i++) { float w = i == 1 ? .1945 : i == 2 ? .1216 : i == 3 ? .054 : .0162; c += (texture2D(t, vU + d * float(i)).rgb + texture2D(t, vU - d * float(i)).rgb) * w; } gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new T.Vector2() } });
  const mix = pass('uniform sampler2D s, b; varying vec2 vU; void main(){ vec3 c = texture2D(s, vU).rgb + texture2D(b, vU).rgb * .42; vec2 q = vU - .5; c *= 1. - dot(q, q) * .42; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; gl_FragColor = vec4(c, 1.); }', { s: { value: rtScene.texture }, b: { value: rtA.texture } });
  const draw = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(quad, flatCam); };
  const present = () => {
    if (!glow) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    const w = Math.round(W * ratio), h = Math.round(H * ratio);
    if (rtScene.width !== w || rtScene.height !== h) { rtScene.setSize(w, h); rtA.setSize(w >> 2, h >> 2); rtB.setSize(w >> 2, h >> 2); }
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    draw(bright, rtA);
    for (const step of [1, 2]) { blur.uniforms.t.value = rtA.texture; blur.uniforms.d.value.set(step / rtA.width, 0); draw(blur, rtB); blur.uniforms.t.value = rtB.texture; blur.uniforms.d.value.set(0, step / rtA.height); draw(blur, rtA); }
    draw(mix, null);
  };

  // the driver builds the shaders side by side in the background; then every mesh and texture is uploaded
  // behind the loading button, so lighting the lamp never stalls
  const compiling = [renderer.compileAsync(scene, camera)];
  if (glow) for (const m of [bright, blur, mix]) { quad.material = m; compiling.push(renderer.compileAsync(quad, flatCam)); }
  const ready = Promise.all([...compiling, ...loading]).then(() => {
    const culled = []; scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    present();
    culled.forEach((o) => { o.frustumCulled = true; });
    live = true;
  });
  return { ready, state, render, resize, info: () => ({ ...renderer.info.render, ratio, glow, gpu: renderer.info.programs.length }) };
}
