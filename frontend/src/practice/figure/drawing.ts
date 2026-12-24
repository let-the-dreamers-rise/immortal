// Turns a posed skeleton into ink: a practitioner in a loose jacket, dark
// trousers and cloth shoes. Every part is a filled SVG path over a slightly
// larger ink-coloured copy of itself, nudged so the line is thicker on the
// lower right, the way a brush leaves it. Parts are painted back to front.
import { add, camera, cross, focusPoint, mid, place, SCALE, skeleton, sub, unit, type Arm, type Leg, type Pose, type V3 } from "./geometry";

export type Mark = { d: string; fill?: string; stroke?: string; width?: number; opacity?: number; dash?: string };
export type Palette = { ink: string; jacket: string; fold: string; trousers: string; sheen: string; skin: string; sash: string; cushion: string; ground: string; glow: string; ball: string };

type Disc = readonly [number, number, number]; // x, y, radius in the picture

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The outline around two discs: a tapered, round-ended stroke. */
function capsule(a: Disc, b: Disc): string {
  if (a[2] < b[2]) return capsule(b, a);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  if (d <= a[2] - b[2] + 0.05) return `M${r1(a[0] - a[2])} ${r1(a[1])}a${r1(a[2])} ${r1(a[2])} 0 1 1 ${r1(a[2] * 2)} 0a${r1(a[2])} ${r1(a[2])} 0 1 1 ${r1(-a[2] * 2)} 0Z`;
  const base = Math.atan2(dy, dx);
  const off = Math.acos((a[2] - b[2]) / d);
  const at = (c: Disc, ang: number) => `${r1(c[0] + Math.cos(ang) * c[2])} ${r1(c[1] + Math.sin(ang) * c[2])}`;
  return `M${at(a, base + off)}A${r1(a[2])} ${r1(a[2])} 0 1 1 ${at(a, base - off)}L${at(b, base - off)}A${r1(b[2])} ${r1(b[2])} 0 0 1 ${at(b, base + off)}Z`;
}

const chain = (discs: readonly Disc[]) => discs.slice(1).map((d, i) => capsule(discs[i], d)).join("");

/** The outline around any number of discs, clockwise like the capsules so overlaps merge. */
function hull(discs: readonly Disc[]): string {
  const pts: [number, number][] = [];
  for (const [x, y, r] of discs) for (let i = 0; i < 16; i++) pts.push([x + r * Math.cos((i * Math.PI) / 8), y + r * Math.sin((i * Math.PI) / 8)]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length > 1) {
        const a = out[out.length - 2];
        const b = out[out.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  const ring = [...half(pts), ...half([...pts].reverse())];
  return `M${ring.map((p) => `${r1(p[0])} ${r1(p[1])}`).join("L")}Z`;
}

const grow = (discs: readonly Disc[], by: number, dx = 0, dy = 0): Disc[] => discs.map((d) => [d[0] + dx, d[1] + dy, Math.max(0.3, d[2] + by)] as const);

type Part = { depth: number; marks: Mark[] };

export function draw(pose: Pose, c: Palette): Mark[] {
  const s = skeleton(pose);
  // Someone sitting is half as tall, so the picture moves closer.
  const scale = pose.seated >= 0.5 ? SCALE * 1.4 : SCALE;
  const cam = camera(pose.view, scale);
  const px = (p: V3): Vec2 => {
    const q = cam(p);
    return [q[0], q[1]];
  };
  const depth = (p: V3) => cam(p)[2];
  const disc = (p: V3, r: number): Disc => {
    const q = cam(p);
    return [q[0], q[1], r * scale];
  };
  /** How squarely a direction faces the viewer, -1..1. */
  const facing = (d: V3) => depth(d) - depth([0, 0, 0]);
  const line = (pts: V3[]) => `M${pts.map((p) => px(p).map(r1).join(" ")).join("L")}`;
  /** Ink edge, then the colour. */
  const inked = (shape: (by: number, dx?: number, dy?: number) => string, fill: string, edge = 1.05): Mark[] => [
    { d: shape(edge, 0.25, 0.3), fill: c.ink },
    { d: shape(0), fill },
  ];

  const parts: Part[] = [];

  // --- Torso: jacket with a flared hem, front seam, and sash.
  const chestDepth = depth(s.chest);
  const torsoDiscs = (by: number, dx = 0, dy = 0) => {
    const g = (list: Disc[]) => grow(list, by, dx, dy);
    const shoulders = [disc(place(s.chest, s.ribs, [-0.135, 0.1 + 0.04 * pose.shrug, 0]), 0.058), disc(place(s.chest, s.ribs, [0.135, 0.1 + 0.04 * pose.shrug, 0]), 0.058)];
    const collar = [disc(place(s.chest, s.ribs, [0, 0.15, -0.005]), 0.055)];
    const chest = [disc(place(s.chest, s.ribs, [-0.085, 0.0, 0]), 0.1), disc(place(s.chest, s.ribs, [0.085, 0.0, 0]), 0.1)];
    const waist = [disc(place(s.waist, s.waistFrame, [-0.055, 0, 0]), 0.097), disc(place(s.waist, s.waistFrame, [0.055, 0, 0]), 0.097)];
    const hips = [disc(place(s.pelvis, s.hips, [-0.07, 0, 0]), 0.108), disc(place(s.pelvis, s.hips, [0.07, 0, 0]), 0.108)];
    const hem = [disc(place(s.pelvis, s.hips, [-0.1, -0.09, 0]), 0.112), disc(place(s.pelvis, s.hips, [0.1, -0.09, 0]), 0.112)];
    return hull(g([...shoulders, ...collar, ...chest])) + hull(g([...chest, ...waist])) + hull(g([...waist, ...hips])) + hull(g([...hips, ...hem]));
  };
  const torso: Mark[] = inked(torsoDiscs, c.jacket);
  if (facing(s.ribs[2]) > 0.12) {
    const seam = [
      place(s.chest, s.ribs, [0, 0.155, 0.045]),
      place(s.chest, s.ribs, [0, 0.08, 0.085]),
      place(s.chest, s.ribs, [0, 0, 0.1]),
      place(s.waist, s.waistFrame, [0, 0, 0.097]),
    ];
    torso.push({ d: line(seam), stroke: c.ink, width: 0.9, opacity: 0.75 });
    // Knotted cloth buttons down the front.
    for (const y of [0.085, 0.02, -0.045]) {
      const z = 0.1 - Math.max(0, y) * 0.2;
      torso.push({ d: line([place(s.chest, s.ribs, [-0.028, y, z]), place(s.chest, s.ribs, [0.028, y, z])]), stroke: c.ink, width: 1.3, opacity: 0.8 });
    }
  }
  if (facing(s.hips[2]) > 0.12)
    torso.push({ d: line([place(s.pelvis, s.hips, [0.012, 0.08, 0.108]), place(s.pelvis, s.hips, [0.02, -0.19, 0.118])]), stroke: c.ink, width: 0.9, opacity: 0.7 });
  // The sash wraps whichever side of the waist can be seen.
  const seen = Math.atan2(facing(s.waistFrame[0]), facing(s.waistFrame[2]));
  const wrap: V3[] = [];
  for (let i = -5; i <= 5; i++) {
    const a = seen + (i * Math.PI) / 10.4;
    wrap.push(place(s.waist, s.waistFrame, [Math.sin(a) * 0.152, -0.015, Math.cos(a) * 0.099]));
  }
  torso.push({ d: line(wrap), stroke: c.ink, width: 6.4 }, { d: line(wrap), stroke: c.sash, width: 4.4 });
  if (facing(s.waistFrame[2]) > 0.1) {
    const knot = place(s.waist, s.waistFrame, [-0.035, -0.02, 0.108]);
    const ends = add(knot, [0, -1, 0], 0.15);
    torso.push(
      { d: `${line([knot, add(ends, [-0.02, 0, 0])])}${line([knot, add(ends, [0.018, 0.03, 0])])}`, stroke: c.ink, width: 3.9 },
      { d: `${line([knot, add(ends, [-0.02, 0, 0])])}${line([knot, add(ends, [0.018, 0.03, 0])])}`, stroke: c.sash, width: 2.2 }
    );
  }
  parts.push({ depth: chestDepth, marks: torso });

  // --- Legs: loose trousers gathered at the ankle, cloth shoes.
  const legMarks = (l: Leg): Mark[] => {
    const heel = add(l.ankle, unit(sub(l.toe, l.ankle)), -0.03);
    const shoe = [disc(add(heel, [0, -0.012, 0]), 0.034), disc(l.toe, 0.03)];
    const cloth = [disc(l.hip, 0.092), disc(mid(l.hip, l.knee), 0.087), disc(l.knee, 0.073), disc(mid(l.knee, l.ankle, 0.55), 0.069), disc(mid(l.knee, l.ankle, 0.9), 0.05)];
    const sheen = [disc(mid(l.hip, l.knee, 0.25), 0.035), disc(mid(l.hip, l.knee, 0.9), 0.034), disc(mid(l.knee, l.ankle, 0.6), 0.024)];
    return [
      ...inked((by, dx, dy) => chain(grow(shoe, by, dx, dy)), c.ink, 0.6),
      { d: chain(grow([disc(l.ankle, 0.031), disc(mid(l.ankle, l.knee, 0.2), 0.031)], 0)), fill: c.jacket },
      // A pale edge keeps one dark leg readable in front of the other.
      { d: chain(grow(cloth, 0.7)), fill: c.fold },
      { d: chain(cloth), fill: c.trousers },
      { d: chain(grow(sheen, 0, -1.6, -0.6)), fill: c.sheen },
    ];
  };
  s.legs.forEach((l) => {
    // A knee lifted in front of the body comes out over the jacket.
    const lifted = l.knee[1] > l.hip[1] - 0.17 && pose.seated < 0.5;
    const d = (depth(l.knee) + depth(l.ankle)) / 2;
    parts.push({ depth: lifted ? chestDepth + 0.05 : pose.seated >= 0.5 ? chestDepth + 0.002 + d * 0.001 : chestDepth - 2 + d * 0.1, marks: legMarks(l) });
  });

  // --- Arms: sleeve, then hand.
  const hand = (a: Arm): Mark[] => {
    const across = unit(cross(a.f, a.n), [1, 0, 0]);
    const thumbSide = -a.side;
    const open = 1 - a.grip;
    const palm = add(a.wrist, a.f, 0.055);
    const shapes = (by: number, dx = 0, dy = 0) => {
      const g = (list: Disc[]) => chain(grow(list, by, dx, dy));
      let d = g([disc(a.wrist, 0.027), disc(palm, 0.036 + 0.006 * a.grip)]);
      for (let i = 0; i < 4; i++) {
        const w = (1.5 - i) * 0.0185 * thumbSide;
        const length = [0.078, 0.088, 0.083, 0.066][i] * (i === 0 ? Math.max(open, a.index) : open);
        const root = add(add(a.wrist, a.f, 0.088), across, w);
        // Curling fingers fold in toward the palm.
        const tip = add(add(root, a.f, length), a.n, 0.03 * (i === 0 ? Math.min(a.grip, 1 - a.index) : a.grip));
        d += g([disc(root, 0.0135), disc(add(tip, across, w * 0.25 * open), 0.0105)]);
      }
      const tb = add(add(a.wrist, a.f, 0.03), across, 0.022 * thumbSide);
      const tt = add(add(add(a.wrist, a.f, 0.085), across, (0.03 + 0.036 * Math.max(open, a.index)) * thumbSide), a.n, 0.012 + 0.02 * a.grip);
      return d + g([disc(tb, 0.017), disc(tt, 0.0115)]);
    };
    return inked(shapes, c.skin, 0.85);
  };
  for (const a of s.arms) {
    const sleeve = [disc(a.shoulder, 0.058), disc(mid(a.shoulder, a.elbow, 0.6), 0.054), disc(a.elbow, 0.051), disc(mid(a.elbow, a.wrist, 0.55), 0.05), disc(mid(a.elbow, a.wrist, 0.93), 0.049)];
    const d = (depth(a.elbow) + depth(a.wrist) * 2) / 3;
    const inFront = d >= chestDepth - 0.03;
    const cloth: Mark[] = inked((by, dx, dy) => chain(grow(sleeve, by, dx, dy)), c.jacket);
    // Creases where the sleeve bends.
    const inner = mid(mid(a.shoulder, a.wrist), a.elbow, 0.8);
    cloth.push({ d: line([inner, mid(a.elbow, a.shoulder, 0.28)]) + line([inner, mid(a.elbow, a.wrist, 0.25)]), stroke: c.ink, width: 0.7, opacity: 0.35 });
    if (inFront) {
      // The sleeve is part of the jacket, so no line crosses the shoulder.
      cloth.push({ d: capsule(disc(a.shoulder, 0.05), disc(place(s.chest, s.ribs, [a.side * 0.09, 0.075, 0]), 0.055)), fill: c.jacket });
    }
    // A hand reaching toward the viewer, or drawn in to the chest, is over the cloth.
    const near = sub(a.wrist, a.shoulder);
    const palmUp = facing(a.f) > 0.25 || (inFront && Math.hypot(near[0], near[1], near[2]) < 0.34);
    parts.push({ depth: inFront ? Math.max(d, chestDepth + 0.01) : d, marks: palmUp ? [...cloth, ...hand(a)] : [...hand(a), ...cloth] });
  }

  // --- Head: hair tied in a topknot, a face that turns.
  const h = (p: V3) => place(s.head, s.face, p);
  const front = facing(s.face[2]);
  const headMarks: Mark[] = [];
  const neckDiscs = (by: number, dx = 0, dy = 0) => chain(grow([disc(place(s.neck, s.ribs, [0, -0.01, 0]), 0.041), disc(h([0, -0.05, 0]), 0.04)], by, dx, dy));
  const neck = inked(neckDiscs, c.skin, pose.fold + pose.bend > 35 ? 0 : 0.9);
  const hair: Mark[] = [
    { d: capsule(disc(h([0, 0.09, -0.03]), 0.022), disc(h([0, 0.142, -0.035]), 0.034)), fill: c.ink },
    { d: line([h([-0.062, 0.137, -0.035]), h([0.062, 0.147, -0.035])]), stroke: c.sash, width: 1.7 },
    { d: capsule(disc(h([0, 0.022, -0.012]), 0.1), disc(h([0, -0.02, -0.03]), 0.084)), fill: c.ink },
  ];
  const faceShape = (by: number, dx = 0, dy = 0) => hull(grow([disc(h([-0.014, 0.004, 0.03]), 0.074), disc(h([0.014, 0.004, 0.03]), 0.074), disc(h([0, -0.066, 0.038]), 0.047)], by, dx, dy)) + chain(grow([disc(h([0, 0.004, 0.092]), 0.011), disc(h([0, -0.03, 0.107]), 0.013)], by, dx, dy));
  const faceMarks = inked(faceShape, c.skin, 0.9);
  const ears: Mark[] = [];
  for (const side of [-1, 1]) {
    if (facing(s.face[0]) * side > -0.45 && front > -0.5) ears.push(...inked((by) => chain(grow([disc(h([side * 0.09, 0.004, -0.002]), 0.017), disc(h([side * 0.085, -0.026, 0.002]), 0.012)], by)), c.skin, 0.8));
  }
  if (front > 0) headMarks.push(...hair, ...(front > 0.8 ? ears : []), ...faceMarks, ...(front > 0.8 ? [] : ears));
  else headMarks.push(...faceMarks, ...hair, ...ears);
  // Features sit on the face and slip out of sight as it turns.
  const shows = (p: V3) => facing(unit(add(add(add([0, 0, 0], s.face[0], p[0]), s.face[1], p[1] * 0.3), s.face[2], p[2] * 0.7))) > 0.2;
  if (front > -0.1) {
    for (const side of [-1, 1]) {
      if (!shows([side * 0.036, 0, 0.09])) continue;
      const closed = pose.seated >= 0.5 && Math.abs(pose.head) < 20;
      headMarks.push(
        closed
          ? { d: line([h([side * 0.049, -0.006, 0.089]), h([side * 0.036, -0.012, 0.099]), h([side * 0.023, -0.007, 0.101])]), stroke: c.ink, width: 1.3 }
          : { d: capsule(disc(h([side * 0.038, -0.001, 0.098]), 0.0095), disc(h([side * 0.032, -0.002, 0.1]), 0.0095)), fill: c.ink }
      );
      headMarks.push({ d: line([h([side * 0.053, 0.03, 0.084]), h([side * 0.038, 0.038, 0.095]), h([side * 0.021, 0.036, 0.1])]), stroke: c.ink, width: 1, opacity: 0.7 });
    }
    if (front > 0.3) headMarks.push({ d: line([h([-0.003, 0.002, 0.103]), h([-0.008, -0.033, 0.112]), h([0.006, -0.036, 0.11])]), stroke: c.ink, width: 0.9, opacity: 0.55 });
    if (front > 0.15) headMarks.push({ d: line([h([-0.02, -0.06, 0.082]), h([-0.008, -0.067, 0.088]), h([0.008, -0.067, 0.088]), h([0.02, -0.06, 0.082])]), stroke: c.ink, width: 1.1, opacity: 0.8 });
  }
  parts.push({ depth: chestDepth + 0.02 * facing(s.ribs[1]) - 0.001, marks: neck });
  parts.push({ depth: Math.max(depth(s.head), pose.fold + pose.bend > 40 ? -9 : chestDepth + 0.005), marks: headMarks });

  // --- Paint, back to front, on the ground.
  const marks: Mark[] = [];
  const feet = cam(mid(s.legs[0].ankle, s.legs[1].ankle));
  const spread = Math.abs(cam(s.legs[0].toe)[0] - cam(s.legs[1].toe)[0]) / 2 + 26;
  const floor = cam([0, 0, 0])[1];
  const ellipse = (x: number, y: number, rx: number, ry: number) => `M${r1(x - rx)} ${r1(y)}a${r1(rx)} ${r1(ry)} 0 1 1 ${r1(rx * 2)} 0a${r1(rx)} ${r1(ry)} 0 1 1 ${r1(-rx * 2)} 0Z`;
  if (pose.seated >= 0.5) {
    marks.push({ d: ellipse(100, floor + 2, 80, 10), fill: c.ground, opacity: 0.55 });
    marks.push(...inked((by) => hull([[70, floor - 8, 8 + by], [130, floor - 8, 8 + by], [64, floor - 1, 6 + by], [136, floor - 1, 6 + by]]), c.cushion, 0.9));
  } else {
    marks.push({ d: ellipse(feet[0], floor + 1, spread + 12, 10), fill: c.ground, opacity: 0.45 });
    marks.push({ d: ellipse(feet[0], floor + 1, spread * 0.8, 6), fill: c.ground, opacity: 0.8 });
  }
  parts.sort((a, b) => a.depth - b.depth);
  for (const p of parts) marks.push(...p.marks);

  if (pose.ball > 0.02) {
    const [l, r] = s.arms.map((a) => add(a.wrist, a.f, 0.08));
    const m = px(mid(l, r));
    const rad = Math.max(8, (Math.hypot(px(l)[0] - px(r)[0], px(l)[1] - px(r)[1]) / 2) * 1.5);
    marks.push({ d: ellipse(m[0], m[1], rad, rad), fill: c.ball, opacity: 0.12 * pose.ball }, { d: ellipse(m[0], m[1], rad, rad), stroke: c.ball, width: 1.2, opacity: 0.55 * pose.ball, dash: "3 4" });
  }
  if (pose.focus && pose.glow > 0.02) {
    const g = px(focusPoint(s, pose.focus, pose.along));
    marks.push({ d: ellipse(g[0], g[1], 15, 15), fill: c.glow, opacity: 0.2 * pose.glow }, { d: ellipse(g[0], g[1], 9, 9), fill: c.glow, opacity: 0.3 * pose.glow }, { d: ellipse(g[0], g[1], 4, 4), fill: c.glow, opacity: 0.55 * pose.glow });
  }
  return marks;
}

type Vec2 = [number, number];
