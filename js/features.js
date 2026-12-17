// The nine standard iPond builds, at real size. Units are meters; FT converts.
// To change a build, edit CATALOG below. Everything else is generated from it.
import * as T from 'three';
import { U, waterMaterial } from './kit.js';

const FT = .3048;
export const CATALOG = [
  { id: 'pw-stream', group: 'Pondless', name: 'Stream', size: '8 ft long', note: 'Two drops, about 2 ft tall', seed: 11,
    path: { pts: [[-.14, -1.22], [.10, -.62], [0, .10], [0, .5]], w: [.34, .42], drops: [[.46, .24], [1, .26]] },
    basin: { x: 0, z: .62, a: .66, b: .52 }, level: -.02, margin: .5, boulder: .50, plants: 1 },
  { id: 'pw-cascade', group: 'Pondless', name: 'Cascade', size: '16 ft long', note: 'Four drops, about 3 ft tall', seed: 23,
    path: { pts: [[.35, -2.44], [-.15, -1.6], [.22, -.5], [-.12, .55], [0, 1.2]], w: [.42, .60], drops: [[.17, .20], [.44, .23], [.71, .24], [1, .30]] },
    basin: { x: 0, z: 1.52, a: 1.12, b: .84 }, level: -.02, margin: .66, boulder: .66, plants: 1.4 },
  { id: 'pw-falls', group: 'Pondless', name: 'Falls', size: '26 ft long', note: 'Six drops, about 5 ft tall', seed: 37,
    path: { pts: [[-.5, -3.96], [.25, -2.8], [-.35, -1.4], [.40, .1], [-.10, 1.5], [0, 2.3]], w: [.50, .78], drops: [[.12, .22], [.30, .25], [.48, .24], [.66, .26], [.83, .27], [1, .34]] },
    basin: { x: 0, z: 2.72, a: 1.55, b: 1.14 }, level: -.02, margin: .85, boulder: .85, plants: 2 },

  { id: 'wg-garden', group: 'Ponds', name: 'Garden', size: '6 × 8 ft', note: 'Pond with a double-drop waterfall', seed: 41,
    pond: { x: 0, z: .45, a: 4 * FT, b: 3 * FT, depth: .60 }, level: -.09, margin: .62, boulder: .52, plants: 1.2, koi: 4, lilies: 4,
    path: { pts: [[.50, -1.55], [.28, -1.0], [.12, -.3], [.1, .2]], w: [.36, .44], drops: [[.48, .20], [1, .24]] } },
  { id: 'wg-retreat', group: 'Ponds', name: 'Retreat', size: '8 × 11 ft', note: 'Pond with a 4 ft stream', seed: 53,
    pond: { x: 0, z: .65, a: 5.5 * FT, b: 4 * FT, depth: .62 }, level: -.09, margin: .72, boulder: .62, plants: 1.6, koi: 6, lilies: 6,
    path: { pts: [[-.85, -1.95], [-.62, -1.35], [-.28, -.75], [-.2, 0]], w: [.42, .54], drops: [[.30, .20], [.64, .22], [1, .26]] } },
  { id: 'wg-estate', group: 'Ponds', name: 'Estate', size: '11 × 16 ft', note: 'Pond with an 8 ft stream', seed: 67,
    pond: { x: 0, z: 1.0, a: 8 * FT, b: 5.5 * FT, depth: .66 }, level: -.10, margin: .90, boulder: .80, plants: 2.3, koi: 9, lilies: 9,
    path: { pts: [[1.5, -3.15], [1.15, -2.3], [.55, -1.5], [.35, -.75], [.3, .2]], w: [.50, .72], drops: [[.22, .22], [.48, .22], [.74, .24], [1, .30]] } },

  { id: 'fs-petite', group: 'Fountainscapes', name: 'Petite', size: '4 × 4 ft', note: 'Glazed urn bubbler', seed: 71,
    basin: { x: 0, z: 0, a: .44, b: .42 }, level: -.02, margin: .19, ring: .19, plants: .5, fountain: 'urn' },
  { id: 'fs-classic', group: 'Fountainscapes', name: 'Classic', size: '6 × 6 ft', note: 'Two-tier spillway bowls', seed: 83,
    basin: { x: 0, z: .05, a: .68, b: .62 }, level: -.02, margin: .26, ring: .24, plants: .8, fountain: 'bowls' },
  { id: 'fs-grand', group: 'Fountainscapes', name: 'Grand', size: '8 × 8 ft', note: 'Stacked-slate urn trio', seed: 97,
    basin: { x: 0, z: 0, a: .94, b: .84 }, level: -.02, margin: .30, ring: .28, plants: 1, fountain: 'trio' },
];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const PEB = [0xcfc3ad, 0xe9e2d4, 0xb4afa7, 0xc4a585, 0x9d9892, 0xdccbb0, 0xb48c6a, 0xf2eee6, 0x8a8783, 0xd3cbbf].map(c => new T.Color(c));

export function buildFeature(kit, def, { shallow = false } = {}) {
  let seed = def.seed * 7919;
  const R = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296, rnd = (a, b) => a + (b - a) * R(), pick = a => a[Math.floor(R() * a.length)];
  const group = new T.Group(), lights = [], animate = [];
  const lvl = def.level;

  // ---- outlines ----
  const blob = b => ({ ...b, R(t) { const c = Math.cos(t), s = Math.sin(t); return 1 / Math.pow(Math.abs(c / b.a) ** 2.3 + Math.abs(s / b.b) ** 2.3, 1 / 2.3) * (1 + (def.pond ? .055 : .03) * Math.sin(2 * t + def.seed) + (def.pond ? .04 : .02) * Math.sin(3 * t + def.seed * 2)); } });
  const pond = def.pond && blob(def.pond), basin = def.basin && blob(def.basin), body = pond || basin;
  const polar = (b, x, z) => { const dx = x - b.x, dz = z - b.z, r = Math.hypot(dx, dz), t = Math.atan2(dz, dx); return { r, t, R: b.R(t) }; };

  // ---- stream centerline, cut where it meets the pond or basin ----
  let P = null;
  if (def.path) {
    const curve = new T.CatmullRomCurve3(def.path.pts.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), pts = [];
    let s = 0, prev = null;
    for (let i = 0; i <= 400; i++) {
      const p = curve.getPoint(i / 400); if (prev) s += p.distanceTo(prev); prev = p;
      const q = polar(body, p.x, p.z); if (q.r < q.R * (pond ? .96 : .84)) break;
      pts.push({ x: p.x, z: p.z, s });
    }
    const L = pts.at(-1).s, step = Math.max(1, Math.floor(pts.length / 110)), key = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const drops = def.path.drops.map(([f, h]) => ({ s: f * L, h }));
    P = {
      L, drops, key, w: v => lerp(def.path.w[0], def.path.w[1], clamp(v / L)),
      at(v) {
        const e = clamp(v, 0, L); let i = pts.findIndex(p => p.s >= e); i = clamp(i, 1, pts.length - 1);
        const a = pts[i - 1], b = pts[i], t = (e - a.s) / (b.s - a.s || 1), j = Math.max(0, i - 12), k = Math.min(pts.length - 1, i + 12), l = Math.hypot(pts[k].x - pts[j].x, pts[k].z - pts[j].z) || 1;
        const tx = (pts[k].x - pts[j].x) / l, tz = (pts[k].z - pts[j].z) / l, o = v - e;
        return { x: lerp(a.x, b.x, t) + tx * o, z: lerp(a.z, b.z, t) + tz * o, tx, tz, nx: -tz, nz: tx };
      },
      W: v => drops.reduce((a, d) => a + (v < d.s ? d.h : 0), lvl),
      bank: v => drops.reduce((a, d) => a + d.h * (1 - sm(d.s - .14, d.s + .34, v)), lvl),
      near(x, z) { let d = 1e9, n = key[0]; for (const p of key) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; n = p; } } return { d: Math.sqrt(d), s: n.s }; }
    };
  }
  const depth = pond ? (shallow ? .16 : def.pond.depth) : 0;

  // height, edge (1 = lawn), gravel amount, water level at any spot in the bed
  function field(x, z) {
    let h = 0, e = 9, g = 0, wy = -9;
    if (P) {
      const n = P.near(x, z), out = n.d - P.w(n.s) / 2, top = P.bank(n.s), m = def.margin + .62 * Math.max(0, top), ep = out / m;
      e = Math.min(e, ep);
      let hh = (top + .085) * (1 - sm(.10, 1, ep));
      const k = sm(.07, -.04, out);
      if (k > 0) { hh = lerp(hh, P.W(n.s) - .075, k); g = k; if (k > .5) wy = P.W(n.s); }
      h = Math.max(h, hh); if (k > .5) h = hh;
    }
    if (pond) {
      const q = polar(pond, x, z), dist = q.r - q.R, f = q.r / q.R; e = Math.min(e, dist / def.margin);
      if (f < 1.01) {
        const d = depth * (f > .86 ? lerp(.42, 0, sm(.90, 1.01, f)) : f > .60 ? lerp(1, .42, sm(.60, .72, f)) : 1);
        h = lvl - d; g = 1; wy = lvl;
      } else { const rim = .055 * (1 - sm(.15, 1, dist / def.margin)); if (rim > h) h = rim; g = Math.max(g, 1 - sm(.0, .16, dist)); }
    }
    if (basin) {
      const q = polar(basin, x, z), dist = q.r - q.R; e = Math.min(e, dist / def.margin);
      const k = sm(.02, -.14, dist); h = lerp(Math.max(h, .035 * (1 - sm(.1, 1, dist / def.margin))), Math.min(h, lvl - .015), k); g = Math.max(g, sm(.10, -.04, dist)); if (k > .5) wy = lvl;
    }
    return { h, e, g, wy };
  }

  // ---- stone bookkeeping ----
  const stones = new Map(), spots = [];
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  const boulders = kit.rocks.filter(r => r.tag === 'boulder'), pebbles = kit.rocks.filter(r => r.tag === 'pebble'), slabRock = kit.rocks.find(r => r.tag === 'slab');
  function put(rock, x, y, z, sx, sy, sz, rot, tilt, wetY, wet, gy, color, occupy = true) {
    E.set(rnd(-tilt, tilt), rot, rnd(-tilt, tilt), 'YXZ'); M.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sz));
    if (!stones.has(rock)) stones.set(rock, []);
    stones.get(rock).push({ m: M.clone(), w: [wetY, wet, rock.sat, gy], c: color });
    if (occupy) spots.push({ x, z, r: Math.max(rock.size.x * sx, rock.size.z * sz) * .5, y });
  }
  const tone = () => { const v = rnd(1.55, 2.05), w = rnd(-.03, .06); return new T.Color(v * (1 + w), v, v * (1 - w)); };
  // A boulder whose widest side is `size`, with its top at `top` (or resting on the ground, partly buried)
  function boulder(x, z, size, { top = null, flat = 1, wetY = -9, wet = 0, sink = .28, tilt = .10, rot = rnd(0, 6.28) } = {}) {
    const r = pick(boulders), k = size / Math.max(r.size.x, r.size.z), gy = field(x, z).h; let ky = k * flat, hgt = r.size.y * ky, y;
    if (top !== null) { const need = top - gy + .05; if (hgt < need) { ky *= need / hgt; hgt = need; } y = top - hgt / 2; } else y = gy + hgt * (.5 - sink);
    put(r, x, y, z, k, ky, k, rot, tilt, wetY, wet, gy, tone());
    return y + hgt / 2;
  }
  // A flat flagstone: width w across, depth d, thickness th, top at 	op, long side across the flow angle ang
  function flag(x, z, w, d, th, top, ang, wetY = -9, wet = 0) { const sl = slabRock.size; put(slabRock, x, top - th / 2, z, w / sl.x, th / sl.y, d / sl.z, ang + rnd(-.25, .25), .05, wetY, wet, field(x, z).h, tone().multiplyScalar(.82)); return top - th; }
  const pebble = (x, z, s, wetY = -9, wet = 0, y = null) => {
    const gy = y ?? field(x, z).h, k = s / 2, c = pick(PEB).clone().multiplyScalar(rnd(.95, 1.25));
    put(pick(pebbles), x, gy + k * .22, z, k, k * rnd(.8, 1.1), k, rnd(0, 6.28), .35, wetY, wet * .55, gy - .5, c, false);
  };

  // ---- waterfalls and stream ----
  const impacts = [], sheets = [], pools = [], hot = []; // hot = lamp spots
  if (P) {
    const bs = def.boulder;
    P.drops.forEach((d, i) => {
      const c = P.at(d.s), w = P.w(d.s), yt = P.W(d.s - .001), yb = P.W(d.s + .001), ang = Math.atan2(c.tx, c.tz), reach = .05 + .30 * Math.sqrt(d.h);
      // flat spill stone, then the stacked face under it
      const sl = slabRock.size, sw = w * 1.5, sd = .46;
      put(slabRock, c.x - c.tx * (sd * .42), yt - .075, c.z - c.tz * (sd * .42), sw / sl.x, .145 / sl.y, sd / sl.z, ang, .015, yt + .02, 1, yb, new T.Color(.95, .93, .90));
      for (let k = 0, y = yt - .075 - .072; y > yb - .05 && k < 5; k++) { const th = rnd(.07, .11), back = .10 + k * .035 + rnd(-.03, .03); flag(c.x - c.tx * back + c.nx * rnd(-.05, .05), c.z - c.tz * back + c.nz * rnd(-.05, .05), w * rnd(1.15, 1.5), rnd(.30, .42), th, y, ang, yt, 1); y -= th + .005; }
      // shoulder boulders pinch the flow on both sides
      for (const sd2 of [-1, 1]) {
        const big = bs * rnd(.85, 1.2), off = w / 2 + big * .34;
        boulder(c.x + c.nx * off * sd2 - c.tx * .06, c.z + c.nz * off * sd2 - c.tz * .06, big, { top: yt + rnd(.07, .20) * (bs / .6), wetY: yt - .02, wet: .8 });
        const low = bs * rnd(.55, .8), off2 = w / 2 + low * .42 + .03;
        boulder(c.x + c.nx * off2 * sd2 + c.tx * (.26 + low * .2), c.z + c.nz * off2 * sd2 + c.tz * (.26 + low * .2), low, { top: yb + rnd(.05, .16), wetY: yb + .07, wet: 1 });
      }
      const ix = c.x + c.tx * (reach + .03), iz = c.z + c.tz * (reach + .03);
      impacts.push({ x: ix, z: iz, y: yb, w, h: d.h, tx: c.tx, tz: c.tz, s: d.s });
      sheets.push({ c, w: w * .94, yt: yt + .014, yb: yb - .01, reach, i });
    });
    // source: a capstone with boulders tucked behind it
    const a = P.at(0), w0 = P.w(0), y0 = P.W(0);
    for (let k = 0; k < 5; k++) { const t = (k - 2) * .62, r = w0 * .72 + bs * .22; boulder(a.x - a.tx * Math.cos(t) * r + a.nx * Math.sin(t) * r, a.z - a.tz * Math.cos(t) * r + a.nz * Math.sin(t) * r, bs * rnd(.7, 1.05), { top: y0 + rnd(.10, .24), wetY: y0, wet: .5 }); }
    put(slabRock, a.x + a.tx * .02, y0 + .13, a.z + a.tz * .02, w0 * 1.75 / slabRock.size.x, .12 / slabRock.size.y, .42 / slabRock.size.z, Math.atan2(a.tx, a.tz), .03, -9, 0, y0 - .3, new T.Color(1, .98, .95));
    // banks
    for (const side of [-1, 1]) for (let s = .12; s < P.L; s += bs * rnd(.36, .52)) {
      const c = P.at(s), w = P.w(s), size = bs * rnd(.62, 1.05), off = w / 2 + size * .30, y = P.W(s);
      if (P.drops.some(d => Math.abs(d.s - s) < .16)) continue;
      if (R() < .38) { let t2 = y + rnd(.05, .14); const a2 = Math.atan2(c.tx, c.tz) + Math.PI / 2 + rnd(-.4, .4); for (let k = 0; k < 1 + Math.floor(R() * 3) && t2 > field(c.x + c.nx * off * side, c.z + c.nz * off * side).h - .05; k++) { const o3 = off + k * .06; t2 = flag(c.x + c.nx * o3 * side, c.z + c.nz * o3 * side, size * rnd(1.0, 1.3), size * rnd(.6, .8), rnd(.08, .13), t2, a2, y + .025, 1) - .004; } }
      else boulder(c.x + c.nx * off * side, c.z + c.nz * off * side, size, { top: y + rnd(.04, .15), wetY: y + .025, wet: 1 });
      if (R() < .85) { const s2 = bs * rnd(.45, .85), o2 = off + size * .42 + s2 * .36; boulder(c.x + c.nx * o2 * side, c.z + c.nz * o2 * side, s2, { sink: .34 }); }
    }
    // loose cobbles in and beside the flow
    for (let i = 0; i < P.L * 70; i++) {
      const s = rnd(.05, P.L), c = P.at(s), w = P.w(s), inS = R() < .62, o = inS ? rnd(-.48, .48) * w : (R() < .5 ? -1 : 1) * (w / 2 + rnd(.0, .34));
      pebble(c.x + c.nx * o, c.z + c.nz * o, inS ? rnd(.05, .13) : rnd(.05, .12), P.W(s) + .02, inS ? 1 : .5);
    }
    for (let k = 0; k < P.L * 2.2; k++) { const s = rnd(.2, P.L), c = P.at(s), sd = R() < .5 ? -1 : 1, o = P.w(s) / 2 + rnd(.05, .30); for (let i = 0; i < 7; i++) { const x = c.x + c.nx * o * sd + rnd(-.12, .12), z = c.z + c.nz * o * sd + rnd(-.12, .12), q = rnd(.025, .05), gy = field(x, z).h; put(pick(pebbles), x, gy + q * .25, z, q * 1.2, q * .55, q * .85, rnd(0, 6.28), .25, -9, 0, gy - .5, new T.Color([0x9aa0a2, 0x7d8487, 0xb3b0a8][i % 3]).multiplyScalar(rnd(1.1, 1.4)), false); } }
    // water in each pool
    const marks = [0, ...P.drops.map(d => d.s)];
    for (let i = 0; i < P.drops.length; i++) pools.push([marks[i], marks[i + 1], P.W(marks[i] + .002), i]);
  }

  // ---- pond rim / basin ring ----
  if (pond) {
    const bs = def.boulder, entry = P ? P.at(P.L) : null, ew = P ? P.w(P.L) / 2 : 0;
    const loop = (off, sMin, sMax, gap, fn) => { let t = rnd(0, 1), end = t + 6.283; while (t < end) { const size = rnd(sMin, sMax) * bs, rr = pond.R(t) + off * size, x = pond.x + Math.cos(t) * rr, z = pond.z + Math.sin(t) * rr; if (!entry || Math.hypot(x - entry.x, z - entry.z) > ew + size * .52) fn(x, z, size, t); t += size * gap / pond.R(t); } };
    loop(-.42, .42, .62, .84, (x, z, s) => boulder(x, z, s, { top: lvl - rnd(.02, .12), wetY: lvl + .03, wet: 1, flat: .8 }));
    loop(.16, .62, 1.12, .74, (x, z, s) => boulder(x, z, s, { top: rnd(.07, .20) * (bs / .6), wetY: lvl + .02, wet: 1, flat: .85, tilt: .07 }));
    loop(.95, .34, .62, 1.12, (x, z, s) => { if (R() < .62) boulder(x, z, s, { sink: .34 }); });
    const GRAY = [0x8d9496, 0x6f777b, 0xa9aeac, 0x7c7468, 0xb7b1a6].map(h => new T.Color(h));
    for (let k = 0, n = Math.round(5 + 3 * (def.pond.a + def.pond.b)); k < n; k++) { const t0 = rnd(0, 6.283), rr = pond.R(t0) + rnd(.05, .35); if (entry && Math.hypot(pond.x + Math.cos(t0) * rr - entry.x, pond.z + Math.sin(t0) * rr - entry.z) < ew + .3) continue;
      for (let i = 0; i < 9; i++) { const x = pond.x + Math.cos(t0) * rr + rnd(-.16, .16), z = pond.z + Math.sin(t0) * rr + rnd(-.13, .13), s = rnd(.05, .10), gy = field(x, z).h, q = s / 2; put(pick(pebbles), x, gy + q * .25, z, q * 1.2, q * .55, q * .85, rnd(0, 6.28), .25, -9, 0, gy - .5, pick(GRAY).clone().multiplyScalar(rnd(1.1, 1.45)), false); } }
    if (entry) { const sd = R() < .5 ? -1 : 1, s = bs * 1.7, o = ew + s * .45; boulder(entry.x + entry.nx * o * sd - entry.tx * .15, entry.z + entry.nz * o * sd - entry.tz * .15, s, { top: lvl + .45 * (bs / .6) + .1, flat: .7, wetY: lvl + .02, wet: 1 }); hot.push([entry.x + entry.nx * (o - s * .1) * sd + entry.tx * .55, .02, entry.z + entry.nz * (o - s * .1) * sd + entry.tz * .55]); }
    for (let i = 0; i < 46 * (def.pond.a + def.pond.b); i++) { const t = rnd(0, 6.283), rr = pond.R(t) + rnd(-.10, .42), x = pond.x + Math.cos(t) * rr, z = pond.z + Math.sin(t) * rr; pebble(x, z, rnd(.05, .13), lvl + .02, 1); }
    for (let i = 0; i < 70 * (def.pond.a + def.pond.b); i++) { const t = rnd(0, 6.283), rr = pond.R(t) * Math.sqrt(rnd(.02, .86)); pebble(pond.x + Math.cos(t) * rr, pond.z + Math.sin(t) * rr, rnd(.08, .20), lvl, 1); }
  }
  if (basin) {
    const n = Math.min(1500, basin.a * basin.b * (def.fountain ? 1150 : 720)), im = impacts.at(-1);
    for (let i = 0; i < n; i++) {
      const t = rnd(0, 6.283), rr = basin.R(t) * Math.sqrt(R()) * 1.03, x = basin.x + Math.cos(t) * rr, z = basin.z + Math.sin(t) * rr;
      const near = im ? Math.hypot(x - im.x, z - im.z) : rr, wet = def.fountain ? (near < basin.a * .62 ? 1 : .3) : 1 - sm(.35, .75, near);
      pebble(x, z, rnd(.05, def.fountain ? .10 : .15) * (R() < .12 ? 1.35 : 1), .2, wet, lvl + rnd(-.02, .03));
    }
    if (!def.fountain) for (let i = 0; i < 2 + basin.a * 3; i++) { const t = rnd(0, 6.283), rr = basin.R(t) * rnd(.55, .8), x = basin.x + Math.cos(t) * rr, z = basin.z + Math.sin(t) * rr; if (!impacts.length || Math.hypot(x - impacts.at(-1).x, z - impacts.at(-1).z) > .45) boulder(x, z, def.boulder * rnd(.45, .75), { sink: .4, wetY: lvl + .04, wet: .6 }); }
    const s0 = def.ring || def.boulder * .85; let t = rnd(0, 1), end = t + 6.283;
    while (t < end) {
      const size = s0 * rnd(.78, 1.2), rr = basin.R(t) + size * .18, x = basin.x + Math.cos(t) * rr, z = basin.z + Math.sin(t) * rr;
      if (!P || Math.hypot(x - P.at(P.L).x, z - P.at(P.L).z) > P.w(P.L) / 2 + size * .5) boulder(x, z, size, { top: rnd(.06, .13) * (def.fountain ? .9 : 1.5), flat: .9 });
      t += size * .80 / basin.R(t);
    }
  }

  // ---- ground mesh ----
  const box = [1e9, -1e9, 1e9, -1e9], grow = (x, z, m) => { box[0] = Math.min(box[0], x - m); box[1] = Math.max(box[1], x + m); box[2] = Math.min(box[2], z - m); box[3] = Math.max(box[3], z + m); };
  if (P) P.key.forEach(p => grow(p.x, p.z, P.w(p.s) / 2 + def.margin + .62 * Math.max(0, P.bank(p.s)) + .08));
  for (let t = 0; t < 6.3; t += .1) { const r = body.R(t); grow(body.x + Math.cos(t) * r, body.z + Math.sin(t) * r, def.margin + .08); }
  const cell = def.fountain ? .035 : .052, nx = Math.ceil((box[1] - box[0]) / cell), nz = Math.ceil((box[3] - box[2]) / cell), ed = new Uint8Array((nx + 1) * (nz + 1));
  const foot = [1e9, -1e9, 1e9, -1e9];
  {
    const pos = [], uv = [], aB = [], idx = [], E0 = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = box[0] + i * cell, z = box[2] + j * cell, f = field(x, z); let ao = 1;
      for (const s of spots) { const d = Math.hypot(s.x - x, s.z - z); if (d < s.r * 1.25) ao *= 1 - .5 * sm(s.r * 1.25, s.r * .55, d); }
      const deep = f.wy > -8 ? Math.max(0, f.wy - f.h) : 0;
      pos.push(x, f.h, z); uv.push(x * 1.15, z * 1.15); aB.push(f.g, f.e, f.wy > -8 ? f.wy : -9, Math.max(.22, ao) * lerp(1, .42, sm(.12, .6, deep))); E0.push(f.e);
      ed[j * (nx + 1) + i] = clamp(f.e / 2) * 255;
      if (f.e < .95) { foot[0] = Math.min(foot[0], x); foot[1] = Math.max(foot[1], x); foot[2] = Math.min(foot[2], z); foot[3] = Math.max(foot[3], z); }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (Math.min(E0[a], E0[b], E0[c], E0[d]) < 1.25) idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aB', new T.Float32BufferAttribute(aB, 4)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, kit.bed); m.receiveShadow = true; m.name = 'bed'; group.add(m);
  }
  const edge = new T.DataTexture(ed, nx + 1, nz + 1, T.RedFormat); edge.minFilter = edge.magFilter = T.LinearFilter; edge.unpackAlignment = 1; edge.needsUpdate = true;

  // Invisible lawn: hides everything below ground outside the bed, and catches shadows on the real yard.
  const lawn = (mat, key, y, order) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = s => {
      s.uniforms.uEdge = { value: edge }; s.uniforms.uBox = { value: new T.Vector4(box[0], box[2], nx * cell, nz * cell) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vG;uniform sampler2D uEdge;uniform vec4 uBox;\nvoid main() {\nvec2 eu=(vG-uBox.xy)/uBox.zw;if(all(greaterThan(eu,vec2(0.)))&&all(lessThan(eu,vec2(1.)))&&texture2D(uEdge,eu).r*2.<.93)discard;');
    };
    const m = new T.Mesh(new T.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), mat); m.position.y = y; m.renderOrder = order; return m;
  };
  const occluder = lawn(new T.MeshBasicMaterial({ colorWrite: false }), 'occ', -.012, -3); occluder.name = 'helper'; group.add(occluder);
  const shade = lawn(new T.ShadowMaterial({ opacity: .46, polygonOffset: true, polygonOffsetFactor: -2 }), 'shade', .002, -2); shade.receiveShadow = true; shade.name = 'helper'; group.add(shade);

  // ---- instanced stones ----
  for (const [rock, list] of stones) {
    const g = new T.BufferGeometry(); for (const k in rock.geo.attributes) g.setAttribute(k, rock.geo.attributes[k]); g.setIndex(rock.geo.index);
    g.setAttribute('iW', new T.InstancedBufferAttribute(new Float32Array(list.flatMap(o => o.w)), 4));
    const m = new T.InstancedMesh(g, rock.mat, list.length);
    list.forEach((o, i) => { m.setMatrixAt(i, o.m); m.setColorAt(i, o.c); });
    m.castShadow = rock.tag !== 'pebble' || !!def.fountain; m.receiveShadow = true; m.name = rock.tag; m.computeBoundingSphere(); group.add(m);
  }

  // ---- water meshes ----
  const surf = (nu, nv, fn) => {
    const pos = [], uv = [], aW = [], aF = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const o = fn(i / nu, j / nv); pos.push(...o.p); uv.push(...(o.uv || [i / nu, j / nv])); aW.push(...o.w); aF.push(o.f ?? 1); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aW', new T.Float32BufferAttribute(aW, 4)); g.setAttribute('aF', new T.Float32BufferAttribute(aF, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const addWater = (g, mat, name, order) => { const m = new T.Mesh(g, mat); m.renderOrder = order; m.name = name; m.frustumCulled = false; group.add(m); return m; };
  const still = waterMaterial('surface', { murk: .9 }), spray = [];
  const mist = (x, y, z, w, tx, tz, h, n) => { for (let i = 0; i < n; i++) { const u = rnd(-.46, .46) * w, a = rnd(0, 6.283), v = rnd(.1, .55); spray.push([x - tz * u, y, z + tx * u, v * Math.cos(a) + tx * .2, rnd(.45, 1.35) * Math.sqrt(h / .25), v * Math.sin(a) + tz * .2, R()]); } };

  for (const [s0, s1, y, i] of pools) {
    addWater(surf(12, Math.max(10, Math.ceil((s1 - s0) / .05)), (u, v) => {
      const s = lerp(s0 - (i ? .04 : .2), s1 + .012, v), c = P.at(s), w = P.w(s) * 1.22, o = (u - .5) * w, x = c.x + c.nx * o, z = c.z + c.nz * o;
      const im = i ? impacts[i - 1] : null, f = im ? .95 * Math.exp(-(((x - im.x) ** 2 + (z - im.z) ** 2) / .055)) : 0, lip = .30 * sm(s1 - .16, s1, s);
      return { p: [x, y - .010 * sm(s1 - .05, s1, s), z], w: [c.tx * (.26 + lip), c.tz * (.26 + lip), clamp(f + .20 + lip * .5), Math.max(.02, y - field(x, z).h)] };
    }), still, 'water', 2);
  }
  for (const { c, w, yt, yb, reach, i } of sheets) {
    addWater(surf(44, 16, (u, v) => {
      const o = (u - .5) * w * (1 - .08 * v), lip = .022 * Math.sin(u * 9 + i * 2) + .012 * Math.sin(u * 23 + i), f = reach * v + lip + .012;
      return { p: [c.x + c.nx * o + c.tx * f, lerp(yt, yb, v * v * .86 + v * .14), c.z + c.nz * o + c.tz * f], uv: [u * w / .42 + i * .37, v], w: [1, 1, 0, 0], f: Math.min(u, 1 - u) * w / .10 };
    }), kit.fall, 'fall', 4);
    mist(impacts[i].x, yb + .01, impacts[i].z, w, c.tx, c.tz, yt - yb, Math.round(50 + 110 * w));
  }
  if (pond) {
    const im = impacts.at(-1), mat = waterMaterial('surface', { murk: 1.15, impact: new T.Vector4(im.x, im.z, 1, 0) });
    addWater(surf(84, 30, (u, v) => {
      const t = u * 6.28318, r = pond.R(t) * 1.015 * v, x = pond.x + Math.cos(t) * r, z = pond.z + Math.sin(t) * r, dx = x - im.x, dz = z - im.z, d = Math.hypot(dx, dz);
      return { p: [x, lvl, z], w: [dx / (d + .2) * .10 * Math.exp(-d), dz / (d + .2) * .10 * Math.exp(-d), .97 * Math.exp(-(d * d) / (im.w * im.w * .42)), Math.max(.02, lvl - field(x, z).h) * (shallow ? 3 : 1)] };
    }), mat, 'water', 1);
  } else if (P) {
    const im = impacts.at(-1), rad = Math.min(.95, body.b * .86), mat = waterMaterial('surface', { murk: 3, impact: new T.Vector4(im.x, im.z, .5, 0) });
    addWater(surf(44, 14, (u, v) => {
      const t = u * 6.28318, r = rad * v * (1 + .12 * Math.sin(t * 3)), x = im.x + Math.cos(t) * r + im.tx * rad * .22, z = im.z + Math.sin(t) * r * .8 + im.tz * rad * .22, d = Math.hypot(x - im.x, z - im.z);
      return { p: [x, lvl + .032, z], w: [im.tx * .2, im.tz * .2, .95 * Math.exp(-(d * d) / (im.w * im.w * .30)), .03], f: 1 - sm(.55, 1, v) };
    }), mat, 'water', 1);
  }

  // ---- fountains ----
  if (def.fountain) fountain();
  function solid(g, mat) { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = 'solid'; group.add(m); return m; }
  function lathe(prof, x, y, z, N, tint, off = 0) {
    const pos = [], uv = [], col = [], idx = [], K = prof.length;
    prof.forEach(([r, h], j) => { for (let i = 0; i <= N; i++) { const t = i / N * 6.28318; pos.push(x + Math.cos(t) * (r + off), y + h, z + Math.sin(t) * (r + off)); uv.push(i / N * 3, h * 1.6); if (tint) { const c = tint(t, j / (K - 1), h); col.push(c.r, c.g, c.b); } } });
    for (let j = 0; j < K - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (tint) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for (let j = 0; j < K; j++) { const a = j * (N + 1), b = a + N; V.fromBufferAttribute(n, a).add(S.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, V.x, V.y, V.z); n.setXYZ(b, V.x, V.y, V.z); }
    return g;
  }
  function smooth(keys, n) { const c = new T.CatmullRomCurve3(keys.map(([r, h]) => new T.Vector3(r, h, 0)), false, 'centripetal'); return c.getSpacedPoints(n).map(p => [p.x, p.y]); }
  function film(prof, x, y, z, amount) {
    const K = prof.length - 1, top = prof[0][1], bot = prof[K][1], rMax = Math.max(...prof.map(q => q[0]));
    addWater(surf(64, K, (u, v) => { const [r, h] = prof[Math.round(v * K)], t = u * 6.28318; return { p: [x + Math.cos(t) * (r + .007), y + h, z + Math.sin(t) * (r + .007)], uv: [Math.abs(1 - 2 * u) * rMax * 9, (top - h) / (top - bot)], w: [0, .28, 0, 0], f: 1 }; }), waterMaterial('fall', { amount }), 'film', 4);
  }
  function bubbler(x, y, z, rad, jet) {
    addWater(surf(36, 14, (u, v) => { const t = u * 6.28318, r = rad * v; return { p: [x + Math.cos(t) * r, y + jet * Math.exp(-((r / .042) ** 2)) + jet * .25 * Math.exp(-((r / .09) ** 2)), z + Math.sin(t) * r], w: [Math.cos(t) * .35, Math.sin(t) * .35, clamp(.28 + .7 * Math.exp(-((r / .075) ** 2))), .12] }; }),
      waterMaterial('surface', { murk: 3, impact: new T.Vector4(x, z, .6, 0) }), 'water', 3);
    mist(x, y + jet * .8, z, .05, 0, 1, .16, 46);
  }
  function slateUrn(x, z, H, B) {
    const prof = t => B * (.50 + .56 * Math.sin(Math.PI * Math.min(1, .12 + t * .80)) ** 1.25 - (t > .86 ? (t - .86) * 1.15 : 0)), N = 84, rows = Math.round(H / .03), pos = [], uv = [], col = [], idx = [], rim = [];
    const cut = Array.from({ length: rows }, () => { const a = []; let k = 0; while (k < N) { const len = 4 + Math.floor(R() * 8), off = rnd(-.013, .013), c = rnd(.62, 1.35), w = rnd(-.10, .13); for (let q = 0; q < len && k < N; q++, k++) a.push([off, c, w, q === 0 ? -.010 : 0]); } return a; });
    for (let j = 0; j < rows; j++) {
      const y0 = j / rows * H, y1 = (j + .90) / rows * H, r = prof((j + .5) / rows);
      [[y0, -.014], [y0 + .003, 0], [y1 - .002, .001], [y1, -.014]].forEach(([y, inset], q) => {
        for (let i = 0; i <= N; i++) { const [off, c, w, gap] = cut[j][i % N], t = i / N * 6.28318 + j * .4, rr = r + off + inset + gap, sh = q === 0 || q === 3 ? .35 : 1; pos.push(x + Math.cos(t) * rr, y, z + Math.sin(t) * rr); uv.push(i / N * 4 + j * .31, y * 1.7 + j * .17); col.push(c * sh * (1 + w), c * sh, c * sh * (1 - w * .9)); }
      });
      const b = j * 4 * (N + 1); for (let q = 0; q < 3; q++) for (let i = 0; i < N; i++) { const a = b + q * (N + 1) + i, e = a + N + 1; idx.push(a, e, a + 1, a + 1, e, e + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mat = kit.slateMat ||= new T.MeshStandardMaterial({ map: kit.tex.slate, normalMap: kit.tex.slateN, vertexColors: true, color: new T.Color(2.5, 2.4, 2.25), roughness: .72, normalScale: new T.Vector2(1.4, 1.4), side: T.DoubleSide });
    solid(g, mat);
    const rt = prof(1); // smooth cast neck
    solid(lathe([[rt - .03, H - .02], [rt + .012, H], [rt + .026, H + .018], [rt + .022, H + .036], [rt - .006, H + .042], [rt - .03, H + .03], [rt - .045, H - .01]], x, 0, z, 60, () => new T.Color(.75, .76, .78)), mat);
    bubbler(x, H + .040, z, rt + .006, .032);
    film([[rt + .026, H + .036], [rt + .03, H + .01], ...Array.from({ length: 22 }, (_, i) => { const t = 1 - (i + 1) / 22; return [prof(t) + .012, t * H]; })], x, 0, z, .42);
  }
  function fountain() {
    if (def.fountain === 'urn') {
      const H = .80, prof = smooth([[.135, 0], [.165, .10], [.215, .28], [.262, .46], [.275, .58], [.255, .68], [.205, .745], [.190, .765], [.212, .785], [.214, .802], [.195, .808], [.178, .79], [.172, .70]], 90);
      const teal = new T.Color(0x3c8f96), deep = new T.Color(0x0f4a63), rust = new T.Color(0x4a2614), ink = new T.Color(0x14262c), c = new T.Color();
      const g = lathe(prof, 0, 0, 0, 160, (t, v, h) => {
        const drip = .5 + .28 * Math.sin(t * 7 + 1) + .22 * Math.sin(t * 19 + 2) + .14 * Math.sin(t * 43), y = h / H, band = .74 + .012 * Math.sin(t * 11), low = .62 - .10 * drip - .03 * Math.sin(t * 31);
        c.copy(teal).lerp(deep, sm(.95, .78, y) * .25);
        if (y < band) c.lerp(rust, sm(band, band - .03, y));
        if (y < low) c.lerp(new T.Color().copy(deep).lerp(teal, clamp(drip - .25) * .8), sm(low, low - .10, y));
        c.lerp(ink, sm(.45, .02, y) * (.35 + .5 * (1 - drip))); if (y > .955) c.copy(rust).multiplyScalar(1.4);
        return c;
      });
      solid(g, kit.glaze ||= new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .9, clearcoatRoughness: .10, side: T.DoubleSide }));
      bubbler(0, H + .006, 0, .196, .05);
      const o = prof.findIndex(p => p[1] > .80); film(prof.slice(0, o).reverse().filter((_, i) => i % 3 === 0), 0, 0, 0, .62);
      hot.push([.36, .06, .34], [-.38, .06, .30]);
    } else if (def.fountain === 'bowls') {
      const bowl = (x, z, y, r, h) => {
        const p = smooth([[r * .30, 0], [r * .52, h * .08], [r * .84, h * .48], [r * .985, h * .88], [r, h], [r * .955, h * 1.02], [r * .93, h * .93], [r * .70, h * .40], [.01, h * .16]], 60), c = new T.Color();
        solid(lathe(p, x, y, z, 120, (t, v) => { const n = .5 + .5 * Math.sin(t * 5 + v * 9 + x * 9) * Math.sin(t * 13 - v * 17); return c.setRGB(.34, .33, .26).lerp(new T.Color(.17, .27, .25), n * .7).multiplyScalar(v > .62 ? .6 : 1); }), kit.bowlMat ||= new T.MeshStandardMaterial({ map: kit.tex.stone, normalMap: kit.tex.stoneN, normalScale: new T.Vector2(.5, .5), vertexColors: true, color: 0xffffff, roughness: .46, metalness: .22, side: T.DoubleSide }));
        return { x, z, top: y + h, r };
      };
      const drum = (x, z, r, h) => solid(lathe([[r, -.05], [r * 1.02, h * .5], [r * .96, h + .02], [.01, h + .02]], x, 0, z, 48, () => new T.Color(.5, .48, .42)), kit.bowlMat);
      const hi = bowl(-.19, -.20, .40, .33, .25), lo = bowl(.15, .15, .10, .43, .27); drum(-.19, -.20, .17, .40); drum(.15, .15, .22, .10);
      const dx = lo.x - hi.x, dz = lo.z - hi.z, l = Math.hypot(dx, dz), pour = (b, tx, tz, yb, w, reach) => {
        const x = b.x + tx * b.r * .97, z = b.z + tz * b.r * .97, yt = b.top + .012;
        addWater(surf(26, 18, (u, v) => { const o = (u - .5) * w * (1 - .25 * v), f = reach * v - ((u - .5) * 2) ** 2 * .012; return { p: [x - tz * o + tx * f, lerp(yt, yb, v * v * .84 + v * .16), z + tx * o + tz * f], uv: [u * w / .30 + x, v], w: [1, .7, 0, 0], f: Math.min(u, 1 - u) * w / .06 }; }), kit.fall, 'fall', 5);
        mist(x + tx * reach, yb + .01, z + tz * reach, w, tx, tz, yt - yb, 60); return [x + tx * reach, z + tz * reach];
      };
      const disc = (b, ix, iz, foam) => addWater(surf(56, 16, (u, v) => { const t = u * 6.28318, r = b.r * .945 * v, x = b.x + Math.cos(t) * r, z = b.z + Math.sin(t) * r, d = Math.hypot(x - ix, z - iz); return { p: [x, b.top + .002, z], w: [0, 0, foam * Math.exp(-d * d / .009), lerp(.20, .03, v * v)] }; }), waterMaterial('surface', { murk: 2, impact: new T.Vector4(ix, iz, .8, 0) }), 'water', 2);
      const a = pour(hi, dx / l, dz / l, lo.top + .004, .20, .10), b = pour(lo, .45, .893, .03, .26, .11);
      disc(hi, hi.x, hi.z, .55); disc(lo, a[0], a[1], .95);
      addWater(surf(30, 10, (u, v) => { const t = u * 6.28318, r = .24 * v, x = b[0] + Math.cos(t) * r, z = b[1] + Math.sin(t) * r; return { p: [x, .022, z], w: [.1, .1, .95 * Math.exp(-r * r / .012), .03], f: 1 - sm(.5, 1, v) }; }), waterMaterial('surface', { murk: 3, impact: new T.Vector4(b[0], b[1], .5, 0) }), 'water', 1);
      hot.push([.52, .06, .50], [-.52, .06, .12]);
    } else {
      slateUrn(-.28, -.30, 1.16, .245); slateUrn(.40, -.16, .90, .215); slateUrn(.02, .34, .62, .20);
      hot.push([.36, .06, .56], [-.50, .06, .22], [.72, .06, .16]);
    }
  }

  // ---- planting ----
  const beds = new Map();
  const grow1 = (kind, x, y, z, h, color = 0xffffff, ax = 0) => { const p = pick(kit.plants[kind]); if (!beds.has(p)) beds.set(p, []); const k = h / p.size.y; E.set(ax, rnd(0, 6.28), 0); beds.get(p).push([new T.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E), S.set(k, k * rnd(.9, 1.1), k)), new T.Color(color).multiplyScalar(rnd(.85, 1.12))]); };
  const used = [];
  const free = (x, z, r) => !spots.some(s => Math.hypot(s.x - x, s.z - z) < s.r * .80 + r) && !used.some(s => Math.hypot(s.x - x, s.z - z) < s.r + r);
  const plantIn = (kinds, count, r, e0, e1) => { for (let i = 0, n = 0; i < count * 90 && n < count; i++) { const x = rnd(box[0], box[1]), z = rnd(box[2], box[3]), f = field(x, z); if (f.e < e0 || f.e > e1 || f.g > .4 || !free(x, z, r)) continue; const [k, lo, hi, c] = pick(kinds), back = z < body.z ? 1.15 : .85; grow1(k, x, f.h - .015, z, rnd(lo, hi) * back, c); used.push({ x, z, r }); n++; } };
  if (def.fountain) plantIn([['grass', .16, .26], ['clover', .10, .16], ['flower', .16, .24], ['hosta', .12, .18]], Math.round(14 * def.plants), .05, .25, .95);
  else {
    plantIn([['grass', .38, .60], ['grass', .42, .62, 0xd9f08a], ['hosta', .30, .46], ['fern', .30, .46]], Math.round(8 * def.plants), .19, .22, .72);
    plantIn([['flower', .28, .44], ['fern', .22, .34], ['hosta', .20, .30], ['clover', .14, .22], ['iris', .26, .38]], Math.round(14 * def.plants), .10, .16, .86);
  }
  if (pond) {
    const im = impacts.at(-1), far = (x, z) => Math.hypot(x - im.x, z - im.z);
    for (let c = 0; c < Math.round(2 + def.pond.a); c++) { // marginals on the shelf
      for (let k = 0; k < 40; k++) { const t = rnd(0, 6.283), r = pond.R(t) * .83, x = pond.x + Math.cos(t) * r, z = pond.z + Math.sin(t) * r; if (far(x, z) < .8 || Math.sin(t) > .55) continue; for (let i = 0; i < 4; i++) grow1('reed', x + rnd(-.11, .11), lvl - .16, z + rnd(-.11, .11), rnd(.62, .95), 0xb9e07a); break; }
    }
    const pads = [];
    for (let i = 0; i < 400 && pads.length < def.lilies; i++) { const t = rnd(0, 6.283), r = pond.R(t) * Math.sqrt(rnd(.12, .56)), x = pond.x + Math.cos(t) * r, z = pond.z + Math.sin(t) * r, k = rnd(.10, .17); if (far(x, z) < .75 || pads.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + k * .9)) continue; pads.push([x, z, k]); const p = kit.plants.lily[0]; if (!beds.has(p)) beds.set(p, []); beds.get(p).push([new T.Matrix4().compose(V.set(x, lvl + .008, z), Q.setFromEuler(E.set(0, rnd(0, 6.28), 0)), S.set(k, k, k)), new T.Color(1, 1, 1).multiplyScalar(rnd(.9, 1.2))]); }
    pads.filter((_, i) => i % 4 === 1).forEach(([x, z, k]) => { const p = kit.plants.bloom[0]; if (!beds.has(p)) beds.set(p, []); beds.get(p).push([new T.Matrix4().compose(V.set(x + k * .8, lvl + .02, z + k * .5), Q.setFromEuler(E.set(0, rnd(0, 6), 0)), S.setScalar(.075)), new T.Color(1, 1, 1)]); });
  }
  for (const [p, list] of beds) { const m = new T.InstancedMesh(p.geo, p.mat, list.length); list.forEach(([a, c], i) => { m.setMatrixAt(i, a); m.setColorAt(i, c); }); m.castShadow = m.receiveShadow = true; m.name = 'plant'; m.computeBoundingSphere(); group.add(m); }

  // ---- koi ----
  if (pond && def.koi && !shallow) {
    const n = def.koi, g = kit.koi.geo.clone(), fish = Array.from({ length: n }, (_, i) => ({ ph: rnd(0, 6.28), sp: rnd(.10, .19) * (R() < .5 ? -1 : 1), k: rnd(.32, .56), d: rnd(.13, .27), len: rnd(.30, .50) * (def.pond.a > 1.5 ? 1.1 : .85), id: (i * .37 + .11) % 1 }));
    g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(fish.map(f => f.id)), 1));
    const m = new T.InstancedMesh(g, kit.koi.mat, n); m.frustumCulled = false; m.name = 'koi'; group.add(m);
    const place = (f, t) => { const a = f.ph + t * f.sp, r = pond.R(a) * (f.k + .13 * Math.sin(a * 2 + f.ph) + .06 * Math.sin(t * .31 + f.ph)); return [pond.x + Math.cos(a) * r, pond.z + Math.sin(a) * r]; };
    animate.push(t => { fish.forEach((f, i) => { const a = place(f, t), b = place(f, t + .25); E.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0); M.compose(V.set(a[0], lvl - f.d - .03 * Math.sin(t * .4 + f.ph), a[1]), Q.setFromEuler(E), S.setScalar(f.len)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; });
    animate[0](0);
  }

  // ---- spray ----
  if (spray.length) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(spray.flatMap(s => s.slice(0, 3)), 3)); g.setAttribute('aV', new T.Float32BufferAttribute(spray.flatMap(s => s.slice(3)), 4));
    const m = new T.Points(g, kit.spray); m.frustumCulled = false; m.renderOrder = 6; m.name = 'spray'; group.add(m);
  }

  // ---- night lights ----
  const lamp = (x, y, z, i, d) => { const l = new T.PointLight(0xff9d3c, i, d, 2); l.position.set(x, y, z); l.visible = false; group.add(l); lights.push(l); };
  if (P) impacts.slice(-4).forEach(p => lamp(p.x - p.tx * .015, p.y + Math.min(.16, p.h * .55), p.z - p.tz * .015, 1.5, 2.4));
  hot.forEach(([x, y, z]) => lamp(x, y + .06, z, 1.1, 2.4));
  if (pond) { const im = impacts.at(-1); lamp(im.x + (pond.x - im.x) * .45, lvl - .12, im.z + (pond.z - im.z) * .45, 1.4, 3.2); lamp(pond.x - def.pond.a * .45, lvl - .15, pond.z + def.pond.b * .3, 1.0, 2.6); }

  group.userData = { def, lights, update: t => animate.forEach(f => f(t)), foot, top: new T.Box3().setFromObject(group.children.find(c => c.name === 'boulder') || group).max.y, sound: P ? clamp(.35 + P.drops.length * .1 + def.path.w[1] * .3) : .3 };
  group.userData.dispose = () => { group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); }); edge.dispose(); occluder.material.dispose(); shade.material.dispose(); };
  return group;
}
