// The practice figure's body: a small three-dimensional skeleton posed from a
// handful of numbers, so a movement is a short list of poses rather than a
// video, and each one can be seen from the angle that shows it best.
//
// Units are metres for a person about 1.75 m tall. x runs to the right of the
// screen, y up, z toward the viewer. The figure faces the viewer like a mirror:
// its left-named hand and foot are on the left of the screen, which is the
// person's own left as they follow along.
// Pure functions only; drawing.ts turns the result into ink.

export type V3 = readonly [number, number, number];
export type Vec = readonly [number, number];

export type Focus = "dantian" | "mouth" | "eyes" | "palms" | "soles" | "spine" | "crown" | "chest" | "arms";

export type Hand = {
  at: V3; // wrist
  f: V3; // the way the fingers point
  n: V3; // the way the palm faces
  grip: number; // 0 open hand, 1 fist
  index: number; // how far the index finger straightens out of the grip, 0..1
  elbow: number; // 0 elbow hangs down, 1 elbow lifted out to the side
};

export type Foot = {
  at: V3; // ball of the foot
  out: number; // degrees the toes turn outward
  heel: number; // degrees the heel is raised
};

export type Pose = {
  view: number; // degrees the whole scene is turned, + shows the figure facing screen right
  drop: number; // hips lowered by bending the knees
  shift: number; // hips moved sideways
  back: number; // hips moved backward
  fold: number; // degrees of forward fold at the hips
  bend: number; // further degrees of rounding through the spine
  tilt: number; // degrees leaning sideways, + to screen right
  twist: number; // degrees the chest turns, + to screen right
  head: number; // degrees the head turns, + to screen right
  nod: number; // degrees the head tips forward (negative looks up)
  shrug: number; // 0..1 shoulders lifted toward the ears
  knees: number; // 0 knees point forward, 1 knees open out to the sides
  seated: number; // 0 standing, 1 sitting on the cushion
  lHand: Hand;
  rHand: Hand;
  lFoot: Foot;
  rFoot: Foot;
  ball: number; // 0..1 visibility of the held ball in standing practice
  glow: number; // 0..1 brightness of the point of attention
  focus: Focus | null;
  along: number; // 0..1 position along the spine or arms for travelling attention
};

// Body measurements.
const HIP_HEIGHT = 0.95;
const THIGH = 0.43;
const SHIN = 0.42;
const UPPER_ARM = 0.29;
const FOREARM = 0.27;

// The 200 x 220 picture.
export const WIDTH = 200;
export const HEIGHT = 220;
export const SCALE = 95;
export const FLOOR = 207;
const LOOK_DOWN = (7 * Math.PI) / 180;

// --- Vectors ---------------------------------------------------------------

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mid = (a: V3, b: V3, t = 0.5): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function unit(a: V3, fallback: V3 = [0, 1, 0]): V3 {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-5 ? fallback : [a[0] / l, a[1] / l, a[2] / l];
}
const rad = (d: number) => (d * Math.PI) / 180;

/** Three axes: where the part's own x, y and z point. */
export type Frame = readonly [V3, V3, V3];
export const place = (o: V3, f: Frame, p: V3): V3 => add(add(add(o, f[0], p[0]), f[1], p[1]), f[2], p[2]);

function turned(base: Frame, yaw: number, pitch: number, roll: number): Frame {
  const y = rad(yaw);
  const p = rad(pitch);
  const r = rad(roll);
  // Roll sideways, then pitch forward, then turn, all within the base frame.
  const go = (v: V3): V3 => {
    const a: V3 = [v[0] * Math.cos(r) + v[1] * Math.sin(r), -v[0] * Math.sin(r) + v[1] * Math.cos(r), v[2]];
    const b: V3 = [a[0], a[1] * Math.cos(p) - a[2] * Math.sin(p), a[1] * Math.sin(p) + a[2] * Math.cos(p)];
    const c: V3 = [b[0] * Math.cos(y) + b[2] * Math.sin(y), b[1], -b[0] * Math.sin(y) + b[2] * Math.cos(y)];
    return add(add(add([0, 0, 0], base[0], c[0]), base[1], c[1]), base[2], c[2]);
  };
  return [go([1, 0, 0]), go([0, 1, 0]), go([0, 0, 1])];
}
const WORLD: Frame = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

// --- Blending --------------------------------------------------------------

const NUMBERS = ["view", "drop", "shift", "back", "fold", "bend", "tilt", "twist", "head", "nod", "shrug", "knees", "ball", "along"] as const;

/** A weighted sum of poses. The weights add up to 1. */
export function combine(poses: readonly Pose[], w: readonly number[]): Pose {
  const n = (get: (p: Pose) => number) => poses.reduce((s, p, i) => s + get(p) * w[i], 0);
  const v = (get: (p: Pose) => V3): V3 => [n((p) => get(p)[0]), n((p) => get(p)[1]), n((p) => get(p)[2])];
  const hand = (get: (p: Pose) => Hand): Hand => ({
    at: v((p) => get(p).at),
    f: v((p) => get(p).f),
    n: v((p) => get(p).n),
    grip: n((p) => get(p).grip),
    index: n((p) => get(p).index),
    elbow: n((p) => get(p).elbow),
  });
  const foot = (get: (p: Pose) => Foot): Foot => ({ at: v((p) => get(p).at), out: n((p) => get(p).out), heel: n((p) => get(p).heel) });
  const main = poses[w.indexOf(Math.max(...w))];
  const out: Record<string, unknown> = { ...main };
  for (const key of NUMBERS) out[key] = n((p) => p[key]);
  return {
    ...(out as Pose),
    lHand: hand((p) => p.lHand),
    rHand: hand((p) => p.rHand),
    lFoot: foot((p) => p.lFoot),
    rFoot: foot((p) => p.rFoot),
  };
}

/** Attention moves with the body; when it changes place it fades across. */
export function blendFocus(a: Pose, b: Pose, t: number): Pick<Pose, "focus" | "glow" | "along"> {
  const s = Math.min(1, Math.max(0, t));
  if (a.focus === b.focus) return { focus: b.focus, glow: a.glow + (b.glow - a.glow) * s, along: a.along + (b.along - a.along) * s };
  return s < 0.5 ? { focus: a.focus, glow: a.glow * (1 - 2 * s), along: a.along } : { focus: b.focus, glow: b.glow * (2 * s - 1), along: b.along };
}

// --- Skeleton --------------------------------------------------------------

/** Two bones from `root` toward `target`, the middle joint bending toward `pole`. */
export function reach(root: V3, target: V3, l1: number, l2: number, pole: V3): { joint: V3; end: V3 } {
  const to = sub(target, root);
  const dist = Math.hypot(to[0], to[1], to[2]);
  const dir = unit(to, [0, -1, 0]);
  const d = Math.min(Math.max(dist, Math.abs(l1 - l2) + 0.02), (l1 + l2) * 0.995);
  const a = (l1 * l1 + d * d - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = unit(sub(pole, [dir[0] * dot(pole, dir), dir[1] * dot(pole, dir), dir[2] * dot(pole, dir)]), [0, 0, 1]);
  return { joint: add(add(root, dir, a), side, h), end: add(root, dir, d) };
}

export type Arm = { side: -1 | 1; shoulder: V3; elbow: V3; wrist: V3; f: V3; n: V3; grip: number; index: number };
export type Leg = { side: -1 | 1; hip: V3; knee: V3; ankle: V3; toe: V3 };
export type Skeleton = {
  pelvis: V3;
  hips: Frame;
  waist: V3;
  waistFrame: Frame;
  chest: V3;
  ribs: Frame;
  neck: V3;
  head: V3;
  face: Frame;
  arms: [Arm, Arm];
  legs: [Leg, Leg];
};

export function skeleton(p: Pose): Skeleton {
  const pelvis: V3 = [p.shift, HIP_HEIGHT - p.drop, -p.back];
  const hips = turned(WORLD, p.twist * 0.25, p.fold, p.tilt * 0.6);
  const waist = place(pelvis, hips, [0, 0.13, 0]);
  const waistFrame = turned(WORLD, p.twist * 0.6, p.fold + p.bend * 0.5, p.tilt * 0.85);
  const chest = place(waist, waistFrame, [0, 0.2, 0]);
  const ribs = turned(WORLD, p.twist, p.fold + p.bend, p.tilt);
  const neck = place(chest, ribs, [0, 0.165, -0.005]);
  // The head keeps itself more upright than the chest when leaning.
  const face = turned(ribs, p.head, p.nod, 0);
  const head = place(neck, turned(ribs, p.head * 0.3, p.nod * 0.6, 0), [0, 0.165, 0.012]);

  const arm = (side: -1 | 1, h: Hand): Arm => {
    const shoulder = place(chest, ribs, [side * 0.168, 0.105 + 0.05 * p.shrug, 0]);
    const raised = Math.min(1, Math.max(0, (h.at[1] - shoulder[1] + 0.1) / 0.45));
    const pole: V3 = [side * (0.45 + 0.9 * raised + 1.2 * h.elbow), -1 + 1.1 * raised + 1.05 * h.elbow, -0.45 + 0.35 * raised];
    const { joint, end } = reach(shoulder, h.at, UPPER_ARM, FOREARM, pole);
    return { side, shoulder, elbow: joint, wrist: end, f: unit(h.f, [0, -1, 0]), n: unit(h.n, [0, 0, 1]), grip: h.grip, index: h.index };
  };
  const leg = (side: -1 | 1, f: Foot): Leg => {
    const o = rad(f.out) * side;
    const fwd: V3 = [Math.sin(o), 0, Math.cos(o)];
    const h = rad(f.heel);
    const ankle = add(add(f.at, fwd, -0.14 * Math.cos(h)), [0, 1, 0], 0.045 + 0.15 * Math.sin(h));
    const toe = add(f.at, fwd, 0.045);
    const hip = place(pelvis, hips, [side * 0.085, -0.03, 0]);
    const pole: V3 = [side * (p.knees + 0.12) + fwd[0] * 0.6, 0.12, 1 - 0.7 * p.knees];
    const { joint, end } = reach(hip, ankle, THIGH, SHIN, pole);
    return { side, hip, knee: joint, ankle: end, toe };
  };
  return {
    pelvis,
    hips,
    waist,
    waistFrame,
    chest,
    ribs,
    neck,
    head,
    face,
    arms: [arm(-1, p.lHand), arm(1, p.rHand)],
    legs: [leg(-1, p.lFoot), leg(1, p.rFoot)],
  };
}

export function focusPoint(s: Skeleton, focus: Focus, along: number): V3 {
  switch (focus) {
    case "dantian":
      return place(s.pelvis, s.hips, [0, 0.05, 0.11]);
    case "chest":
      return place(s.chest, s.ribs, [0, 0.03, 0.11]);
    case "mouth":
      return place(s.head, s.face, [0, -0.07, 0.1]);
    case "eyes":
      return place(s.head, s.face, [0, 0, 0.11]);
    case "crown":
      return place(s.head, s.face, [0, 0.15, 0]);
    case "palms":
      return mid(add(s.arms[0].wrist, s.arms[0].f, 0.08), add(s.arms[1].wrist, s.arms[1].f, 0.08));
    case "soles":
      return mid(s.legs[0].toe, s.legs[1].toe);
    case "spine": {
      // 0 at the lower belly, 1 at the crown of the head.
      const stops = [place(s.pelvis, s.hips, [0, -0.02, 0.1]), place(s.chest, s.ribs, [0, 0, 0.1]), s.neck, place(s.head, s.face, [0, 0.12, 0])];
      const x = Math.min(0.999, Math.max(0, along)) * 3;
      return mid(stops[Math.floor(x)], stops[Math.floor(x) + 1], x % 1);
    }
    case "arms": {
      // 0 at the shoulder, 1 at the hand, travelling down the left arm.
      const a = s.arms[0];
      const x = along * 2;
      return x <= 1 ? mid(a.shoulder, a.elbow, x) : mid(a.elbow, a.wrist, x - 1);
    }
  }
}

// --- Camera ----------------------------------------------------------------

/** Screen x, screen y, and depth toward the viewer. */
export type Camera = (p: V3) => [number, number, number];

export function camera(view: number, scale = SCALE): Camera {
  const a = rad(view);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const cd = Math.cos(LOOK_DOWN);
  const sd = Math.sin(LOOK_DOWN);
  return (p) => {
    const x = p[0] * c + p[2] * s;
    const z = -p[0] * s + p[2] * c;
    return [WIDTH / 2 + x * scale, FLOOR - (p[1] * cd - z * sd) * scale, z * cd + p[1] * sd * 0.2];
  };
}
