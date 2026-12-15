// lottie-kit.mjs — build valid Lottie (bodymovin 5.7) JSON from a small, readable spec.
//
//   import { buildLottie } from './lottie-kit.mjs';
//   const json = buildLottie(spec);   // plain object, JSON.stringify it to a .json file
//
// Spec (times in seconds, positions in pixels, angles in degrees, scale/opacity in percent):
// {
//   name, width=512, height=512, fps=60, duration=2,
//   layers: [            // listed BACK to FRONT (later layers draw on top)
//     { name, in=0, out=duration, parent: "otherLayerName",
//       position=[w/2,h/2], anchor=[0,0], scale=100, rotation=0, opacity=100,
//       animate: { position|scale|rotation|opacity: [[t, value, ease?], ...] },
//       shapes: [ Shape, ... ]     // or put a single Shape's fields directly on the layer
//     } ],
// }
// Shape: { type: rect|ellipse|star|polygon|path|line,
//          size:[w,h], radius, points, outerRadius, innerRadius, outerRoundness, innerRoundness,
//          d: "M.. C.. Z" (path; M L H V C S Q T Z, absolute or relative), from:[x,y], to:[x,y] (line),
//          position, anchor, scale, rotation, opacity,               // group transform
//          fill: "#hex" | { color, opacity }, stroke: { color, width, cap, join, opacity, dash:[d,g] },
//          trim: { start=0, end=100, offset=0 },
//          animate: { position, scale, rotation, opacity, trimStart, trimEnd, trimOffset, strokeWidth,
//                     strokeColor, strokeOpacity, fillColor, fillOpacity, size, radius,
//                     outerRadius, innerRadius, d } }
// Keyframes: [[time, value, ease], ...]  — `ease` shapes the motion from this key to the next.
// Ease: a name from EASES or a cubic-bezier array [x1, y1, x2, y2] (y may overshoot), or "hold".

export const EASES = {
  linear: [0, 0, 1, 1],
  smooth: [0.4, 0, 0.2, 1],
  ease: [0.25, 0.1, 0.25, 1],
  easeIn: [0.42, 0, 1, 1],
  easeOut: [0, 0, 0.58, 1],
  easeInOut: [0.42, 0, 0.58, 1],
  inSine: [0.12, 0, 0.39, 0],
  outSine: [0.61, 1, 0.88, 1],
  inOutSine: [0.37, 0, 0.63, 1],
  inQuad: [0.11, 0, 0.5, 0],
  outQuad: [0.5, 1, 0.89, 1],
  inOutQuad: [0.45, 0, 0.55, 1],
  inCubic: [0.32, 0, 0.67, 0],
  outCubic: [0.33, 1, 0.68, 1],
  inOutCubic: [0.65, 0, 0.35, 1],
  outQuart: [0.25, 1, 0.5, 1],
  inOutQuart: [0.76, 0, 0.24, 1],
  inExpo: [0.7, 0, 0.84, 0],
  outExpo: [0.16, 1, 0.3, 1],
  inOutExpo: [0.87, 0, 0.13, 1],
  inBack: [0.36, 0, 0.66, -0.56],
  outBack: [0.34, 1.56, 0.64, 1],
  outBackStrong: [0.3, 2.1, 0.55, 1],
  inOutBack: [0.68, -0.6, 0.32, 1.6],
};

const DEFAULT_EASE = 'smooth';

// ---------- colours ----------
export function color(c) {
  if (Array.isArray(c)) return c.length === 3 ? [...c, 1] : c;
  let h = String(c || '#000').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h.slice(0, 6), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return [+r.toFixed(4), +g.toFixed(4), +b.toFixed(4), 1];
}

// ---------- paths ----------
// Parse an SVG path string into Lottie bezier shapes [{ v, i, o, c }] (tangents relative to vertex).
export function parsePath(d) {
  const toks = String(d).match(/[MmLlHhVvCcSsQqTtZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let k = 0, cmd = null;
  const num = () => parseFloat(toks[k++]);
  const isNum = () => k < toks.length && !/^[A-Za-z]$/.test(toks[k]);
  const shapes = [];
  let cur = null, x = 0, y = 0, sx = 0, sy = 0, lastC = null, lastQ = null;
  const start = (px, py) => { cur = { v: [[px, py]], i: [[0, 0]], o: [[0, 0]], c: false }; shapes.push(cur); sx = px; sy = py; };
  const line = (px, py) => { cur.v.push([px, py]); cur.i.push([0, 0]); cur.o.push([0, 0]); };
  const cubic = (c1x, c1y, c2x, c2y, px, py) => {
    const n = cur.v.length - 1;
    cur.o[n] = [c1x - cur.v[n][0], c1y - cur.v[n][1]];
    cur.v.push([px, py]); cur.i.push([c2x - px, c2y - py]); cur.o.push([0, 0]);
  };
  while (k < toks.length) {
    if (!isNum()) cmd = toks[k++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') { if (cur) { cur.c = true; x = sx; y = sy; } lastC = lastQ = null; continue; }
    if (C === 'M') { x = num() + ox; y = num() + oy; start(x, y); cmd = rel ? 'l' : 'L'; lastC = lastQ = null; continue; }
    if (!cur) start(x, y);
    if (C === 'L') { x = num() + ox; y = num() + oy; line(x, y); lastC = lastQ = null; }
    else if (C === 'H') { x = num() + ox; line(x, y); lastC = lastQ = null; }
    else if (C === 'V') { y = num() + oy; line(x, y); lastC = lastQ = null; }
    else if (C === 'C') {
      const a = num() + ox, b = num() + oy, c = num() + ox, e = num() + oy; x = num() + ox; y = num() + oy;
      cubic(a, b, c, e, x, y); lastC = [c, e]; lastQ = null;
    } else if (C === 'S') {
      const a = lastC ? 2 * x - lastC[0] : x, b = lastC ? 2 * y - lastC[1] : y;
      const c = num() + ox, e = num() + oy; x = num() + ox; y = num() + oy;
      cubic(a, b, c, e, x, y); lastC = [c, e]; lastQ = null;
    } else if (C === 'Q' || C === 'T') {
      let qx, qy;
      if (C === 'Q') { qx = num() + ox; qy = num() + oy; } else { qx = lastQ ? 2 * x - lastQ[0] : x; qy = lastQ ? 2 * y - lastQ[1] : y; }
      const px = num() + ox, py = num() + oy;
      cubic(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), px + 2 / 3 * (qx - px), py + 2 / 3 * (qy - py), px, py);
      x = px; y = py; lastQ = [qx, qy]; lastC = null;
    } else throw new Error(`Unsupported path command "${cmd}" (use M L H V C S Q T Z; draw circles/arcs with ellipse shapes or C curves)`);
  }
  // closed paths: merge a duplicated end vertex into the start vertex
  for (const s of shapes) {
    const n = s.v.length - 1;
    if (s.c && n > 0 && Math.abs(s.v[n][0] - s.v[0][0]) < 1e-6 && Math.abs(s.v[n][1] - s.v[0][1]) < 1e-6) {
      s.i[0] = s.i[n]; s.v.pop(); s.i.pop(); s.o.pop();
    }
  }
  const r = v => Math.round(v * 1000) / 1000;
  return shapes.map(s => ({ i: s.i.map(p => p.map(r)), o: s.o.map(p => p.map(r)), v: s.v.map(p => p.map(r)), c: s.c }));
}

// ---------- properties ----------
const arr = v => (Array.isArray(v) ? v : [v]);
function bez(e) {
  if (e === 'hold') return null;
  const b = Array.isArray(e) ? e : (EASES[e || DEFAULT_EASE] || (() => { throw new Error(`Unknown ease "${e}". Known: ${Object.keys(EASES).join(', ')}, hold, or [x1,y1,x2,y2]`); })());
  return b;
}
// static or animated property. `map` converts a user value into the Lottie value.
const r2 = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v);
function prop(staticValue, keys, fps, map0 = v => v, { scalarArray = true } = {}) {
  const map = v => r2(map0(v));
  if (!keys || !keys.length) {
    const v = map(staticValue);
    return { a: 0, k: v };
  }
  const sorted = [...keys].sort((a, b) => a[0] - b[0]);
  const out = sorted.map(([t, v, e], idx) => {
    let s = map(v);
    if (scalarArray && !Array.isArray(s) && typeof s === 'number') s = [s];
    const kf = { t: Math.round(t * fps * 100) / 100, s: Array.isArray(s) || typeof s === 'object' ? s : [s] };
    if (idx < sorted.length - 1) {
      const b = bez(e);
      if (!b) kf.h = 1;
      else {
        const dims = Array.isArray(kf.s) && typeof kf.s[0] === 'number' ? kf.s.length : 1;
        kf.o = { x: Array(dims).fill(b[0]), y: Array(dims).fill(b[1]) };
        kf.i = { x: Array(dims).fill(b[2]), y: Array(dims).fill(b[3]) };
      }
    }
    return kf;
  });
  return { a: 1, k: out };
}
const xy = v => { const a = arr(v); return a.length === 1 ? [a[0], a[0]] : [a[0], a[1]]; };
const xyz = v => { const a = xy(v); return [a[0], a[1], 0]; };
const sc2 = v => xy(v);
const sc3 = v => { const a = xy(v); return [a[0], a[1], 100]; };

// ---------- shapes ----------
const CAP = { butt: 1, round: 2, square: 3 }, JOIN = { miter: 1, round: 2, bevel: 3 };
function geometry(s, fps, A) {
  const t = s.type || (s.d ? 'path' : s.size ? 'rect' : 'ellipse');
  if (t === 'rect') return [{ ty: 'rc', nm: 'Rect', d: 1, s: prop(s.size || [100, 100], A.size, fps, xy), p: prop([0, 0], null, fps), r: prop(s.radius || 0, A.radius, fps) }];
  if (t === 'ellipse' || t === 'circle') return [{ ty: 'el', nm: 'Ellipse', d: 1, s: prop(s.size || [100, 100], A.size, fps, xy), p: prop([0, 0], null, fps) }];
  if (t === 'star' || t === 'polygon') {
    const g = { ty: 'sr', nm: t === 'star' ? 'Star' : 'Polygon', sy: t === 'star' ? 1 : 2, d: 1, pt: prop(s.points || 5, null, fps), p: prop([0, 0], null, fps),
      r: prop(s.starRotation || 0, null, fps), or: prop(s.outerRadius || 50, A.outerRadius, fps), os: prop(s.outerRoundness || 0, null, fps) };
    if (t === 'star') { g.ir = prop(s.innerRadius || (s.outerRadius || 50) * 0.45, A.innerRadius, fps); g.is = prop(s.innerRoundness || 0, null, fps); }
    return [g];
  }
  if (t === 'line') { const a = s.from || [0, 0], b = s.to || [100, 0]; return [{ ty: 'sh', nm: 'Line', d: 1, ks: prop({ i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]], v: [a, b], c: false }, null, fps) }]; }
  if (t === 'path') {
    if (A.d) {
      // shape morph: every keyframe must have the same vertex count
      const per = A.d.map(([tt, d, e]) => [tt, parsePath(d), e]);
      const n = per[0][1].length;
      return Array.from({ length: n }, (_, j) => ({ ty: 'sh', nm: `Path ${j + 1}`, d: 1,
        ks: prop(null, per.map(([tt, sh, e]) => [tt, sh[j], e]), fps, v => [v], { scalarArray: false }) }));
    }
    return parsePath(s.d).map((sh, j) => ({ ty: 'sh', nm: `Path ${j + 1}`, d: 1, ks: { a: 0, k: sh } }));
  }
  throw new Error(`Unknown shape type "${t}"`);
}
function shapeGroup(s, fps, idx) {
  const A = s.animate || {};
  const it = geometry(s, fps, A);
  if (s.trim || A.trimStart || A.trimEnd || A.trimOffset) {
    const tr = s.trim || {};
    it.push({ ty: 'tm', nm: 'Trim', s: prop(tr.start ?? 0, A.trimStart, fps), e: prop(tr.end ?? 100, A.trimEnd, fps), o: prop(tr.offset ?? 0, A.trimOffset, fps), m: 1 });
  }
  if (s.stroke) {
    const st = typeof s.stroke === 'string' ? { color: s.stroke } : s.stroke;
    const so = { ty: 'st', nm: 'Stroke', c: prop(st.color || '#000', A.strokeColor, fps, color, { scalarArray: false }), o: prop(st.opacity ?? 100, A.strokeOpacity, fps),
      w: prop(st.width ?? 8, A.strokeWidth, fps), lc: CAP[st.cap || 'round'], lj: JOIN[st.join || 'round'], ml: 4, bm: 0 };
    if (st.dash) so.d = [{ n: 'd', nm: 'dash', v: prop(st.dash[0], null, fps) }, { n: 'g', nm: 'gap', v: prop(st.dash[1] ?? st.dash[0], null, fps) }, { n: 'o', nm: 'offset', v: prop(st.dash[2] || 0, A.dashOffset, fps) }];
    it.push(so);
  }
  if (s.fill) {
    const fl = typeof s.fill === 'string' || Array.isArray(s.fill) ? { color: s.fill } : s.fill;
    it.push({ ty: 'fl', nm: 'Fill', c: prop(fl.color, A.fillColor, fps, color, { scalarArray: false }), o: prop(fl.opacity ?? 100, A.fillOpacity, fps), r: fl.rule === 'evenodd' ? 2 : 1, bm: 0 });
  }
  it.push({ ty: 'tr', nm: 'Transform', p: prop(s.position || [0, 0], A.position, fps, xy), a: prop(s.anchor || [0, 0], A.anchor, fps, xy),
    s: prop(s.scale ?? 100, A.scale, fps, sc2), r: prop(s.rotation || 0, A.rotation, fps), o: prop(s.opacity ?? 100, A.opacity, fps),
    sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } });
  return { ty: 'gr', nm: s.name || `${s.type || 'shape'} ${idx + 1}`, np: it.length, cix: 2, bm: 0, ix: idx + 1, it };
}

// ---------- document ----------
export function buildLottie(spec) {
  const W = spec.width || 512, H = spec.height || 512, fps = spec.fps || 60;
  const dur = spec.duration || 2;
  const op = Math.round(dur * fps);
  const layers = spec.layers || [];
  const indexOf = {};
  layers.forEach((L, i) => { indexOf[L.name || `Layer ${i + 1}`] = layers.length - i; });
  const out = layers.map((L, i) => {
    const A = L.animate || {};
    const SHAPE_KEYS = ['type', 'size', 'radius', 'points', 'outerRadius', 'innerRadius', 'd', 'from', 'to', 'fill', 'stroke', 'trim'];
    let shapes = L.shapes;
    if (!shapes && SHAPE_KEYS.some(k => k in L)) {
      // single-shape shorthand: shape fields on the layer; shape-only animations go to the shape
      const shapeAnim = {}; for (const k of Object.keys(A)) if (!['position', 'scale', 'rotation', 'opacity', 'anchor'].includes(k)) shapeAnim[k] = A[k];
      const s = {}; for (const k of SHAPE_KEYS) if (k in L) s[k] = L[k];
      s.animate = shapeAnim; shapes = [s];
    }
    const layer = {
      ddd: 0, ind: layers.length - i, ty: 4, nm: L.name || `Layer ${i + 1}`, sr: 1,
      ks: {
        o: prop(L.opacity ?? 100, A.opacity, fps),
        r: prop(L.rotation || 0, A.rotation, fps),
        p: prop(L.position || [W / 2, H / 2], A.position, fps, xyz),
        a: prop(L.anchor || [0, 0], A.anchor, fps, xyz),
        s: prop(L.scale ?? 100, A.scale, fps, sc3),
      },
      ao: 0,
      shapes: (shapes || []).map((s, j) => shapeGroup(s, fps, j)).reverse(), // Lottie: first item on top
      ip: Math.round((L.in || 0) * fps), op: Math.round((L.out ?? dur) * fps), st: 0, bm: 0,
    };
    if (L.parent) {
      if (!(L.parent in indexOf)) throw new Error(`Layer "${layer.nm}" has unknown parent "${L.parent}"`);
      layer.parent = indexOf[L.parent];
    }
    return layer;
  }).reverse(); // Lottie: first layer on top
  return { v: '5.7.4', fr: fps, ip: 0, op, w: W, h: H, nm: spec.name || 'animation', ddd: 0, assets: [], layers: out, markers: [], meta: { g: 'claude-lottie-forge' } };
}

// ---------- helpers for programmatic (.mjs) specs ----------
// deterministic pseudo-random generator
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// sample a function of time into keyframes: keys(t0, t1, n, t => value, ease)
export function keys(t0, t1, n, f, e = 'linear') { return Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / n; return [t, f(t, i / n), e]; }); }
