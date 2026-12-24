// The pose vocabulary the practices are drawn from, in metres. A standing
// person's hips are at 0.95, shoulders at 1.38 and eyes at 1.61. "Left" is the
// left of the screen, so the figure can be followed like a mirror.
// See geometry.ts for what each field means.
import type { Foot, Hand, Pose, V3 } from "./geometry";

type HandLook = Partial<Omit<Hand, "at" | "f" | "n">>;
const hand = (at: V3, f: V3, n: V3, look: HandLook = {}): Hand => ({ at, f, n, grip: 0, index: 0, elbow: 0, ...look });
const flip = (v: V3): V3 => [-v[0], v[1], v[2]];
const flipHand = (h: Hand): Hand => ({ ...h, at: flip(h.at), f: flip(h.f), n: flip(h.n) });
const flipFoot = (f: Foot): Foot => ({ ...f, at: flip(f.at) });
/** Both hands, given the left one. */
const hands = (h: Hand) => ({ lHand: h, rHand: flipHand(h) });
const feet = (x: number, out = 8, heel = 0) => ({ lFoot: { at: [-x, 0.03, 0.1], out, heel } as Foot, rFoot: { at: [x, 0.03, 0.1], out, heel } as Foot });

/** Mirror a pose left to right, seen from the same side. */
export function mirror(p: Pose): Pose {
  return {
    ...p,
    shift: -p.shift,
    tilt: -p.tilt,
    twist: -p.twist,
    head: -p.head,
    lHand: flipHand(p.rHand),
    rHand: flipHand(p.lHand),
    lFoot: flipFoot(p.rFoot),
    rFoot: flipFoot(p.lFoot),
  };
}

const HANGING = hand([-0.235, 0.87, 0.05], [0.05, -1, 0.12], [1, 0, -0.2]);

export const stand: Pose = {
  view: 0,
  drop: 0.006,
  shift: 0,
  back: 0,
  fold: 0,
  bend: 0,
  tilt: 0,
  twist: 0,
  head: 0,
  nod: 0,
  shrug: 0,
  knees: 0,
  seated: 0,
  ...hands(HANGING),
  ...feet(0.09),
  ball: 0,
  glow: 0,
  focus: null,
  along: 0,
};
const pose = (p: Partial<Pose>, from: Pose = stand): Pose => ({ ...from, ...p });

export const standSoft = pose({ drop: 0.035, ...feet(0.13) });
export const standLocked = pose({ drop: 0.005, ...feet(0.13) });
export const standWide = pose({ drop: 0.04, ...feet(0.17) });
export const handsOnBelly = pose({ ...hands(hand([-0.17, 0.99, 0.13], [1, -0.12, 0.15], [0, 0, -1])), focus: "dantian", glow: 0.8 }, standSoft);
export const shrugUp = pose({ shrug: 1.2, ...hands({ ...HANGING, at: [-0.235, 0.93, 0.05] }) }, standSoft);
export const lookLeft = pose({ head: -65 }, standSoft);
export const lookRight = mirror(lookLeft);

// --- Ba Duan Jin -----------------------------------------------------------

// 1. Two hands hold up the heavens
export const cradle = pose({ ...hands(hand([-0.155, 0.93, 0.2], [1, -0.05, 0.12], [0, 1, 0.1])) }, standWide);
export const liftChest = pose({ ...hands(hand([-0.155, 1.24, 0.24], [1, 0, 0.1], [0, 1, -0.2])), nod: 4 }, standWide);
export const turnPalms = pose({ ...hands(hand([-0.155, 1.52, 0.24], [1, 0.1, 0], [0, 0.1, 1])), nod: -12 }, standWide);
export const holdUp = pose({ drop: 0.02, shrug: 0.4, ...hands(hand([-0.145, 1.9, 0.05], [1, 0.12, 0], [0, 1, 0.1])), nod: -20 }, standWide);
export const holdUpAhead = pose({ nod: 0 }, holdUp);
export const armsOut = pose({ ...hands(hand([-0.68, 1.36, 0.08], [-1, 0.05, 0.05], [0, -1, 0.25])) }, standWide);

// 2. Drawing the bow
const horseFeet = { drop: 0.24, knees: 0.75, ...feet(0.4, 24) };
export const horse = pose({ ...horseFeet, ...hands(hand([-0.17, 0.8, 0.18], [1, -0.1, 0.2], [0, 1, 0])) });
export const wristsCrossed = pose({
  ...horseFeet,
  lHand: hand([0.045, 1.02, 0.22], [0.45, 0.9, 0.05], [0, 0.1, -1]),
  rHand: hand([-0.045, 1.02, 0.28], [-0.45, 0.9, 0.05], [0, 0.1, -1]),
});
export const bowLeft = pose({
  ...horseFeet,
  head: -72,
  twist: -8,
  lHand: hand([-0.71, 1.17, 0.1], [-0.12, 1, 0], [-1, -0.1, 0.25], { grip: 0.85, index: 1 }),
  rHand: hand([0.15, 1.15, 0.2], [-1, 0.05, 0.1], [0, -0.1, -1], { grip: 0.85, index: 0, elbow: 1 }),
});
export const bowRight = mirror(bowLeft);

// 3. Separating heaven and earth
export const palmsUp = pose({ view: 16, ...hands(hand([-0.17, 0.98, 0.2], [1, -0.05, 0.2], [0, 1, 0.1])) }, standWide);
export const partLeft = pose({
  view: 16,
  lHand: hand([-0.2, 1.34, 0.28], [0.55, 0.8, 0], [0, 0.2, -1]),
  rHand: hand([0.2, 1.02, 0.2], [-0.7, 0, 0.7], [0, -1, 0]),
}, standWide);
export const separateLeft = pose({
  view: 16,
  lHand: hand([-0.17, 1.9, 0.02], [1, 0.1, 0.1], [0, 1, 0]),
  rHand: hand([0.3, 0.87, 0.05], [-0.1, 0.12, 1], [0, -1, 0.1]),
}, standWide);
export const partRight = mirror(partLeft);
export const separateRight = mirror(separateLeft);

// 4. The wise owl gazes backward
export const owlStand = pose({ ...hands(hand([-0.29, 0.88, 0.0], [-0.12, -1, 0], [0.1, 0, -1])) }, standWide);
export const owlLeft = pose({ head: -76 }, owlStand);
export const owlRight = mirror(owlLeft);

// 5. Swaying the head and shaking the tail
const ON_THIGHS = hands(hand([-0.32, 0.7, 0.18], [0.35, -0.55, 0.75], [0.2, -1, -0.3], { elbow: 0.35 }));
export const horseHandsOnThighs = pose({ ...horseFeet, ...ON_THIGHS });
export const swayRight = pose({ ...horseFeet, ...ON_THIGHS, shift: -0.07, tilt: 34, fold: 14, head: -12, nod: -8 });
export const swayLow = pose({ ...horseFeet, ...ON_THIGHS, back: 0.12, fold: 52, bend: 12, nod: -34 });
export const swayLeft = mirror(swayRight);

// 6. Two hands hold the feet, seen from the side
const SIDE = 62;
export const reachUp = pose({ view: SIDE, ...hands(hand([-0.17, 1.88, 0.06], [0, 1, 0.05], [0, 0, 1])) }, stand);
export const palmsToChest = pose({ view: SIDE, ...hands(hand([-0.17, 1.2, 0.2], [0.85, -0.2, 0.1], [0, -1, -0.2], { elbow: 0.5 })) }, stand);
export const underArms = pose({ view: SIDE, ...hands(hand([-0.23, 1.12, -0.06], [0.45, -0.7, -0.5], [0.4, 0, 1])) }, stand);
export const downBack = pose({ view: SIDE, fold: 14, back: 0.05, ...hands(hand([-0.17, 0.98, -0.17], [0.1, -1, -0.1], [0, 0, 1])) }, stand);
export const downLegs = pose({ view: SIDE, fold: 50, bend: 18, back: 0.14, drop: 0.05, ...hands(hand([-0.17, 0.66, -0.12], [0, -1, 0.15], [0, 0, 1])) }, stand);
export const holdFeet = pose({ view: SIDE, fold: 90, bend: 44, back: 0.18, drop: 0.15, nod: -8, ...hands(hand([-0.13, 0.17, 0.2], [0.1, -0.8, 0.6], [0.2, -1, -0.5])) }, stand);
export const sweepUp = pose({ view: SIDE, fold: 42, bend: 8, back: 0.1, drop: 0.04, nod: -18, ...hands(hand([-0.17, 1.12, 0.78], [0, 0.1, 1], [0, -1, 0.1])) }, stand);
export const halfFold = pose({ view: SIDE, fold: 48, bend: 26, back: 0.1, drop: 0.05, ...hands(hand([-0.16, 0.56, 0.42], [0, -1, 0.1], [0.4, 0, -1])) }, stand);
export const sideStand = pose({ view: SIDE }, standSoft);
export const softFold = pose({ view: SIDE, fold: 80, bend: 45, back: 0.17, drop: 0.09, nod: 10, ...hands(hand([-0.14, 0.27, 0.3], [0, -1, 0.1], [0.2, 0, -1])) }, stand);

// 7. Punching with angry eyes, seen from the front corner
const CORNER = 48;
const AT_WAIST = hand([-0.2, 0.86, 0.06], [0.05, 0, 1], [0, 1, 0], { grip: 1 });
export const fistsAtWaist = pose({ ...horseFeet, view: CORNER, ...hands(AT_WAIST) });
export const punchLeft = pose({ lHand: hand([-0.1, 1.1, 0.52], [0.05, 0, 1], [0, -1, 0], { grip: 1 }) }, fistsAtWaist);
export const openLeft = pose({ lHand: hand([-0.1, 1.1, 0.5], [0.05, 0.35, 1], [0.2, -0.9, 0.3]) }, fistsAtWaist);
export const punchRight = pose({ rHand: flipHand(punchLeft.lHand) }, fistsAtWaist);
export const openRight = pose({ rHand: flipHand(openLeft.lHand) }, fistsAtWaist);

// 8. Lifting the heels, seen from the side so the heels show
export const heelsDown = pose({ view: 48, drop: -0.003, ...feet(0.075, 4) });
export const heelsUp = pose({
  view: 48,
  drop: -0.088,
  ...feet(0.075, 4, 33),
  back: -0.05,
  nod: -3,
  ...hands({ ...HANGING, at: [-0.235, 0.98, 0.07] }),
});

// --- Wu Qin Xi, the five animals -------------------------------------------

const CLAW: HandLook = { grip: 0.45, index: 0.55 };
export const tigerStand = pose({ view: 28 }, standWide);
export const tigerReach = pose({ view: 28, nod: -14, ...hands(hand([-0.28, 1.78, 0.2], [0, 0.75, 0.6], [0, -0.4, 1], CLAW)) }, standWide);
export const tigerDown = pose({ view: 28, fold: 38, bend: 14, back: 0.12, drop: 0.12, nod: -34, ...hands(hand([-0.24, 0.66, 0.42], [0, -0.4, 0.9], [0, -1, 0.2], CLAW)) }, standWide);
/** Hands raised beside the head like antlers, the waist turning. */
export const deerLeft = pose({ tilt: -14, twist: -26, head: -28, lHand: hand([-0.42, 1.68, 0.12], [-0.3, 1, 0], [-0.3, 0, 1], CLAW), rHand: hand([-0.02, 1.86, 0.14], [-0.35, 1, 0], [-0.3, 0, 1], CLAW) }, standWide);
export const deerRight = mirror(deerLeft);
export const bearLeft = pose({ drop: 0.1, knees: 0.3, tilt: -11, fold: 9, shift: 0.05, lHand: hand([-0.17, 0.95, 0.24], [0.9, -0.5, 0.2], [0, 0, -1], { grip: 0.75 }), rHand: hand([0.09, 1.0, 0.26], [-0.9, -0.5, 0.2], [0, 0, -1], { grip: 0.75 }) }, standWide);
export const bearRight = mirror(bearLeft);
export const monkeyStand = pose({ view: 14 });
export const monkeyLeft = pose({
  view: 14,
  shift: 0.05,
  head: 26,
  lFoot: { at: [-0.12, 0.36, 0.22], out: 6, heel: 48 },
  rFoot: { at: [0.08, 0.03, 0.1], out: 10, heel: 0 },
  lHand: hand([-0.13, 1.02, 0.24], [0.4, -0.8, 0.3], [0, -0.4, -1], { grip: 0.7 }),
  rHand: hand([0.2, 1.5, 0.3], [-0.4, -0.6, 0.6], [0, -1, 0], { grip: 0.7 }),
});
export const monkeyRight = mirror(monkeyLeft);
export const craneLeft = pose({
  shift: -0.075,
  lFoot: { at: [-0.075, 0.03, 0.1], out: 8, heel: 0 },
  rFoot: { at: [0.06, 0.4, 0.2], out: 0, heel: 58 },
  lHand: hand([-0.72, 1.54, 0.05], [-0.95, 0.25, 0], [0, -1, 0.2]),
  rHand: hand([0.57, 1.54, 0.05], [0.95, 0.25, 0], [0, -1, 0.2]),
});
export const craneRight = mirror(craneLeft);

// --- Standing and moving the breath ----------------------------------------

export const palmsAtChest = pose({ ...hands(hand([-0.16, 1.2, 0.26], [0.8, 0.35, 0.2], [0, 0, -1])) }, standWide);
export const holdBall = pose({ drop: 0.09, view: 10, ...hands(hand([-0.23, 1.16, 0.34], [0.92, 0.05, 0.3], [0.1, 0, -1], { elbow: 0.4 })), ball: 1 }, standWide);
export const holdBallCrown = pose({ focus: "crown", glow: 0.7 }, holdBall);
export const armOffered = pose({ head: -35, lHand: hand([-0.66, 1.26, 0.16], [-1, 0, 0.15], [0, 1, 0.3]), rHand: hand([0.17, 1.1, 0.2], [-0.8, 0.2, 0.2], [0, 0, -1]) }, standWide);
export const transitLeft = pose({ tilt: -4, shift: -0.03 }, standSoft);
export const transitRight = mirror(transitLeft);

// --- Walking, seen from the front corner -----------------------------------

const swing = (z: number): Hand => hand([-0.235, 0.89 + Math.abs(z) * 0.12, 0.04 + z], [0.03, -1, 0.15 + z], [1, 0, -0.1], { grip: 0.25, index: 0.2 });
/** Left foot landing ahead, right foot pushing off. */
export const stepLeft = pose({
  view: 44,
  drop: 0.045,
  lFoot: { at: [-0.08, 0.05, 0.36], out: 5, heel: -12 },
  rFoot: { at: [0.08, 0.03, -0.14], out: 5, heel: 34 },
  lHand: swing(-0.17),
  rHand: flipHand(swing(0.2)),
});
/** Right foot passing the standing left leg. */
export const passRight = pose({
  view: 44,
  drop: 0.015,
  lFoot: { at: [-0.08, 0.03, 0.1], out: 5, heel: 0 },
  rFoot: { at: [0.08, 0.12, 0.06], out: 5, heel: 30 },
  lHand: swing(0.01),
  rHand: flipHand(swing(0.01)),
});
export const stepRight = mirror(stepLeft);
export const passLeft = mirror(passRight);

// --- Seated on a cushion ---------------------------------------------------

export const seated = pose({
  seated: 1,
  drop: 0.72,
  knees: 1,
  lFoot: { at: [0.13, 0.07, 0.3], out: -70, heel: 0 },
  rFoot: { at: [-0.13, 0.06, 0.38], out: -70, heel: 0 },
  lHand: hand([-0.13, 0.29, 0.24], [1, -0.05, 0.05], [0, 1, 0.1]),
  rHand: hand([0.13, 0.31, 0.24], [-1, -0.05, 0.05], [0, 1, 0.1]),
});
export const seatedShrug = pose({ shrug: 1.2 }, seated);
export const seatedBelly = pose({ ...hands(hand([-0.17, 0.4, 0.14], [1, -0.1, 0.1], [0, 0, -1])), focus: "dantian", glow: 0.6 }, seated);
export const seatedPalmsTogether = pose({ ...hands(hand([-0.035, 0.6, 0.24], [0.02, 1, 0.1], [1, 0, 0])) }, seated);
const rub = (up: number): Partial<Pose> => ({
  lHand: hand([-0.035, 0.6 + up, 0.24], [0.02, 1, 0.1], [1, 0, 0]),
  rHand: hand([0.035, 0.6 - up, 0.24], [-0.02, 1, 0.1], [-1, 0, 0]),
  focus: "palms",
  glow: 0.5,
});
export const seatedRubA = pose(rub(0.035), seated);
export const seatedRubB = pose(rub(-0.035), seated);
export const seatedPalmsApart = pose({ ...hands(hand([-0.15, 0.58, 0.24], [0, 1, 0.1], [1, 0, 0])), focus: "palms", glow: 0.9 }, seated);
export const seatedEyes = pose({ ...hands(hand([-0.055, 0.82, 0.15], [0.12, 1, -0.05], [0, 0, -1])), focus: "eyes", glow: 0.35 }, seated);
export const seatedOwlLeft = pose({ head: -70 }, seated);
export const seatedOwlRight = pose({ head: 70 }, seated);
