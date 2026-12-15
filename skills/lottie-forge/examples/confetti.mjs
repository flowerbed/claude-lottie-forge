// confetti.mjs — a programmatic spec: loops + deterministic randomness, built with the kit helpers.
// Build: node scripts/build.mjs examples/confetti.mjs
import { rng } from '../scripts/lottie-kit.mjs';

const W = 512, H = 512, FPS = 60, DUR = 2.2;
const COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#38bdf8', '#a78bfa', '#facc15', '#fb7185'];
const rand = rng(7);
const cx = 256, cy = 300, G = 900; // gravity px/s²

const pieces = [];
for (let i = 0; i < 44; i++) {
  const ang = (-90 + (rand() - 0.5) * 150) * Math.PI / 180;
  const speed = 420 + rand() * 520;
  const vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
  const t0 = 0.08 + rand() * 0.08, life = 1.5 + rand() * 0.5;
  const kind = ['rect', 'rect', 'ellipse', 'star'][Math.floor(rand() * 4)];
  const size = kind === 'rect' ? [16 + rand() * 10, 28 + rand() * 12] : kind === 'ellipse' ? [20, 20] : null;
  const pos = [], N = 10;
  for (let k = 0; k <= N; k++) {
    const tt = (k / N) * life;
    const drag = 1 - Math.min(0.55, tt * 0.45);
    pos.push([t0 + tt, [cx + vx * tt * drag, cy + vy * tt * drag + 0.5 * G * tt * tt], k < N ? 'linear' : undefined]);
  }
  const spin = (rand() > 0.5 ? 1 : -1) * (360 + rand() * 540);
  const flip = 0.18 + rand() * 0.2; // seconds per 3D-ish flip
  const scaleX = [];
  for (let t = t0, s = 0; t <= t0 + life + 1e-6; t += flip, s++) scaleX.push([t, [s % 2 ? -100 : 100, 100], 'inOutSine']);
  pieces.push({
    name: `confetti ${i + 1}`,
    in: t0, out: Math.min(DUR, t0 + life),
    type: kind, size, points: 5, outerRadius: 14, innerRadius: 6,
    fill: COLORS[i % COLORS.length],
    animate: {
      position: pos,
      rotation: [[t0, rand() * 180, 'outQuad'], [t0 + life, spin]],
      scale: scaleX.length > 1 ? scaleX : undefined,
      opacity: [[t0 + life * 0.7, 100, 'inQuad'], [t0 + life, 0]],
    },
  });
}

export default {
  name: 'confetti', width: W, height: H, fps: FPS, duration: DUR,
  layers: [
    { name: 'burst ring', type: 'ellipse', size: [200, 200], position: [cx, cy], stroke: { color: '#facc15', width: 30 },
      animate: { scale: [[0, 10, 'outCubic'], [0.5, 140]], strokeWidth: [[0, 40, 'outCubic'], [0.5, 0]], opacity: [[0, 100, 'linear'], [0.5, 100]] } },
    ...pieces,
    { name: 'popper flash', type: 'star', points: 8, outerRadius: 70, innerRadius: 30, position: [cx, cy], fill: '#fef08a',
      animate: { scale: [[0, 0, 'outBackStrong'], [0.18, 100, 'inCubic'], [0.42, 0]], rotation: [[0, 0, 'linear'], [0.42, 60]] } },
  ],
};
