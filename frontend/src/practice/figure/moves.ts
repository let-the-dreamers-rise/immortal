// Movements as short loops of poses, and which movement goes with each step
// of each practice. A step with no entry (diet, sleep, seasonal living) shows
// no figure, because there is nothing to watch.
import { blendFocus, combine, type Focus, type Pose } from "./geometry";
import * as P from "./poses";

export type Key = {
  pose: Pose;
  /** Seconds to move from the previous pose into this one. */
  secs: number;
  /** A word shown under the figure while this pose is reached, e.g. "Breathe in". */
  cue?: string;
  /** The body flows through this pose without stopping. */
  through?: boolean;
};
export type Move = readonly Key[];

const k = (pose: Pose, secs: number, cue?: string): Key => ({ pose, secs, cue });
const via = (pose: Pose, secs: number, cue?: string): Key => ({ pose, secs, cue, through: true });
const at = (pose: Pose, focus: Focus, glow: number, along = 0): Pose => ({ ...pose, focus, glow, along });

/** A breath cycle: attention brightens on the in-breath and settles on the out-breath. */
function breath(pose: Pose, focus: Focus = "dantian", inSecs = 4, outSecs = 5): Move {
  return [k(at(pose, focus, 1), inSecs, "Breathe in"), k(at(pose, focus, 0.25), outSecs, "Breathe out")];
}

const still = (pose: Pose): Move => [k(pose, 3), k(pose, 3)];

function travel(pose: Pose, focus: Focus, upCue: string, downCue?: string, secs = 5): Move {
  return downCue
    ? [k(at(pose, focus, 0.9, 0), 1, downCue), k(at(pose, focus, 0.9, 1), secs, upCue), k(at(pose, focus, 0.9, 0), secs, downCue)]
    : [k(at(pose, focus, 0.9, 0), 1), k(at(pose, focus, 0.9, 1), secs, upCue)];
}

/** One step of a slow walk: the foot lands, then the other swings past it. */
const stepOf = (n: number, cue?: string, dress = (p: Pose) => p): Move =>
  n % 2 ? [via(dress(P.stepLeft), 0.45, cue), via(dress(P.passRight), 0.45, cue)] : [via(dress(P.stepRight), 0.45, cue), via(dress(P.passLeft), 0.45, cue)];
const walk: Move = [...stepOf(1), ...stepOf(2)];
const walkAt = (focus: Focus, glow = 0.8): Move => [1, 2].flatMap((n) => stepOf(n, undefined, (p) => at(p, focus, glow)));
const counted = (word: string, n: number): Move => Array.from({ length: n }, (_, i) => stepOf(i + 1, `${word} ${i + 1}`)).flat();

export const MOVES = {
  standSoft: still(P.standSoft),
  handsOnBelly: breath(P.handsOnBelly, "dantian", 4, 5),
  neckRoll: [k(P.lookLeft, 2.5), k(P.standSoft, 2), k(P.lookRight, 2.5), k(P.standSoft, 2), k(P.shrugUp, 1.5), k(P.standSoft, 1.5)],
  foldSlow: [k(P.sideStand, 2), via(P.halfFold, 3), k(P.softFold, 3), k(P.softFold, 2), via(P.halfFold, 3), k(P.sideStand, 3)],
  stretchFlow: [k(P.standWide, 2), via(P.armsOut, 1.5, "Breathe in"), k(P.holdUpAhead, 1.5, "Breathe in"), k(P.deerLeft, 3, "Breathe out"), k(P.holdUpAhead, 3, "Breathe in"), k(P.deerRight, 3, "Breathe out"), via(P.armsOut, 2)],

  holdHeavens: [
    k(P.cradle, 1.2),
    via(P.liftChest, 1.6, "Breathe in"),
    via(P.turnPalms, 1.1, "Turn the palms"),
    k(P.holdUp, 1.6, "Press up"),
    k(P.holdUpAhead, 1.4, "Look ahead, stretch"),
    via(P.armsOut, 2, "Breathe out"),
    k(P.cradle, 2, "Breathe out"),
  ],
  drawBow: [k(P.wristsCrossed, 2, "Cross the wrists"), k(P.bowLeft, 2.8, "Draw left"), k(P.bowLeft, 1), k(P.wristsCrossed, 2.2, "Return"), k(P.bowRight, 2.8, "Draw right"), k(P.bowRight, 1)],
  separate: [
    k(P.palmsUp, 1.8, "Together"),
    via(P.partLeft, 1.5, "Left hand up"),
    k(P.separateLeft, 1.8, "Left hand up"),
    k(P.separateLeft, 0.8),
    via(P.partLeft, 1.5, "Together"),
    k(P.palmsUp, 1.5, "Together"),
    via(P.partRight, 1.5, "Right hand up"),
    k(P.separateRight, 1.8, "Right hand up"),
    k(P.separateRight, 0.8),
    via(P.partRight, 1.5, "Together"),
  ],
  wiseOwl: [k(P.owlStand, 2.5, "Centre"), k(P.owlLeft, 3, "Breathe out, turn"), k(P.owlLeft, 1.2), k(P.owlStand, 2.8, "Centre"), k(P.owlRight, 3, "Breathe out, turn"), k(P.owlRight, 1.2)],
  swayTail: [
    k(P.horseHandsOnThighs, 1.8, "Rise"),
    via(P.swayRight, 1.8, "Lean right"),
    via(P.swayLow, 1.8, "Circle down"),
    via(P.swayLeft, 1.8, "Up the left"),
    k(P.horseHandsOnThighs, 1.8, "Rise"),
    via(P.swayLeft, 1.8, "Lean left"),
    via(P.swayLow, 1.8, "Circle down"),
    via(P.swayRight, 1.8, "Up the right"),
  ],
  reachFeet: [
    k(P.reachUp, 1.6, "Reach up"),
    via(P.palmsToChest, 1.6, "Down the front"),
    via(P.underArms, 1.1, "Under the arms"),
    via(P.downBack, 1.1, "Down the back"),
    via(P.downLegs, 1.4, "Down the legs"),
    k(P.holdFeet, 1.6, "To the feet"),
    k(P.holdFeet, 1),
    via(P.sweepUp, 1.7, "Sweep up"),
  ],
  punch: [
    k(P.fistsAtWaist, 1.2, "Fists at the waist"),
    k(P.punchLeft, 1.6, "Punch left"),
    k(P.openLeft, 0.7, "Open"),
    k(P.punchLeft, 0.7, "Grip"),
    k(P.fistsAtWaist, 1.4, "Draw back"),
    k(P.punchRight, 1.6, "Punch right"),
    k(P.openRight, 0.7, "Open"),
    k(P.punchRight, 0.7, "Grip"),
  ],
  heels: [k(P.heelsDown, 1.2), k(P.heelsUp, 1.6, "Rise"), k(P.heelsUp, 1, "Hold"), k(P.heelsDown, 0.35, "Drop")],

  tiger: [k(P.tigerStand, 2), k(P.tigerReach, 2.5), k(P.tigerDown, 2.5), k(P.tigerStand, 2)],
  deer: [k(P.standWide, 1.4), via(P.palmsAtChest, 1.4), k(P.deerLeft, 2), via(P.palmsAtChest, 1.4), k(P.standWide, 1.4), via(P.palmsAtChest, 1.4), k(P.deerRight, 2), via(P.palmsAtChest, 1.4)],
  bear: [k(P.bearLeft, 3), k(P.bearRight, 3)],
  monkey: [k(P.monkeyStand, 1.2), k(P.monkeyLeft, 1.2), k(P.monkeyStand, 1.2), k(P.monkeyRight, 1.2)],
  crane: [k(P.stand, 2), k(P.craneLeft, 2.5), k(P.craneLeft, 1), k(P.stand, 2), k(P.craneRight, 2.5), k(P.craneRight, 1)],
  frolic: [via(P.palmsAtChest, 1.5), k(P.tigerReach, 1.5), k(P.deerLeft, 2), k(P.bearRight, 2), k(P.monkeyLeft, 1.5), k(P.craneLeft, 2.5), k(P.stand, 2)],

  standWide: still(P.standWide),
  holdBall: [k(P.standWide, 2), k(P.holdBall, 3), k(P.holdBall, 6)],
  holdBallTall: [k(P.holdBallCrown, 3), k({ ...P.holdBallCrown, glow: 0.3 }, 3)],
  holdBallBreath: breath(P.holdBall, "dantian", 4, 5),

  seatedStill: still(P.seated),
  seatedBreath: breath(P.seated, "dantian"),
  seatedChestToBelly: [k(at(P.seated, "chest", 0.9), 4, "Breathe in"), k(at(P.seated, "dantian", 0.9), 5, "Breathe out")],
  seatedHandBelly: breath(P.seatedBelly, "dantian", 4, 5),
  longBreath: breath(P.seatedBelly, "dantian", 5, 8),
  shortBreath: breath(P.seatedBelly, "dantian", 3, 3),
  seatedRubOpen: [k(P.seatedPalmsTogether, 1.5), k(P.seatedRubA, 0.3), k(P.seatedRubB, 0.3), k(P.seatedRubA, 0.3), k(P.seatedRubB, 0.3), k(P.seatedEyes, 2), k(P.seated, 2)],
  crown: breath(P.seated, "crown", 4, 5),
  bodyScan: travel(P.seated, "spine", "Crown", "Feet", 8),
  orbitUp: travel(P.seated, "spine", "Up the back", undefined, 5),
  orbitFull: travel(P.seated, "spine", "Up the back", "Down the front", 5),

  armTrace: [k(at(P.palmsAtChest, "arms", 0.9, 0), 1), k(at(P.armOffered, "arms", 0.9, 1), 5, "Along the arm"), k(at(P.standSoft, "arms", 0.3, 0), 3)],
  armBreath: [k(P.standSoft, 2), k(P.palmsAtChest, 4, "Breathe in"), k(P.standSoft, 5, "Breathe out")],

  mouth: [k(at(P.seated, "mouth", 0.8), 2), k(at(P.seated, "mouth", 0.4), 2)],
  teethTap: [k(at(P.seated, "mouth", 1), 0.5, "Tap"), k(at(P.seated, "mouth", 0.3), 0.5)],
  swallow: [k(at(P.seated, "mouth", 1), 1.5), k(at(P.seated, "chest", 0.9), 1.5, "Swallow"), k(at(P.seated, "dantian", 0.9), 2)],
  palmsTogether: still(P.seatedPalmsTogether),
  rubHands: [k(P.seatedRubA, 0.25), k(P.seatedRubB, 0.25)],
  palmsApart: [k(P.seatedPalmsApart, 2), k({ ...P.seatedPalmsApart, glow: 0.4 }, 3)],
  eyesCover: breath(P.seatedEyes, "eyes", 4, 5),
  lookFar: [k(at(P.seated, "eyes", 0.8), 3, "Look far"), k(at(P.seated, "eyes", 0.4), 3)],
  owl: [k(P.seated, 2), k(P.seatedOwlLeft, 3, "Out-breath, turn"), k(P.seated, 3, "In-breath, centre"), k(P.seatedOwlRight, 3, "Out-breath, turn"), k(P.seated, 3, "In-breath, centre")],
  dropShoulders: [k(P.seatedShrug, 2), k(P.seated, 3, "Let them drop")],
  threeBreaths: [...breath(P.seatedBelly, "dantian", 4, 6), ...breath(P.seatedBelly, "dantian", 4, 6), ...breath(P.seatedBelly, "dantian", 4, 6)],

  walk,
  walkSoles: walkAt("soles"),
  walkEyes: walkAt("eyes", 0.7),
  walkBreath44: [...counted("In", 4), ...counted("Out", 4)],
  walkBreath46: [...counted("In", 4), ...counted("Out", 6)],
  transitKnees: [k(P.standLocked, 2, "Locked"), k(P.standSoft, 2, "Soft"), k(P.standSoft, 2)],
  transitTall: [k(P.standSoft, 2), k(at(P.standSoft, "crown", 0.9), 3, "Crown lifts"), k(at(P.standSoft, "crown", 0.3), 3)],
  transitShoulders: [k(P.shrugUp, 2), k(at(P.standSoft, "dantian", 0.8), 3, "Breathe into the belly")],
  transitSway: [k(P.transitLeft, 2), k(P.transitRight, 2)],
} satisfies Record<string, Move>;

export type MoveId = keyof typeof MOVES;

// One entry per step, in the order the practice lists its steps.
export const PRACTICE_MOVES: Record<string, readonly MoveId[]> = {
  daoyin: ["standSoft", "neckRoll", "foldSlow", "stretchFlow", "handsOnBelly"],
  "ba-duan-jin": ["holdHeavens", "drawBow", "separate", "wiseOwl", "swayTail", "reachFeet", "punch", "heels"],
  "wu-qin-xi": ["tiger", "deer", "bear", "monkey", "crane", "frolic"],
  "shun-hu-xi": ["seatedStill", "seatedBreath", "seatedBreath", "seatedChestToBelly", "seatedBreath"],
  "abdominal-breathing": ["seatedHandBelly", "seatedHandBelly", "seatedHandBelly", "seatedHandBelly", "seatedHandBelly"],
  "long-breath": ["seatedHandBelly", "longBreath", "longBreath", "shortBreath", "longBreath"],
  "zhan-zhuang": ["standWide", "holdBall", "holdBallTall", "holdBallBreath", "holdBall"],
  jinggong: ["seatedStill", "seatedStill", "seatedBreath", "seatedBreath", "seatedRubOpen"],
  "meridian-qigong": ["standSoft", "armTrace", "armBreath", "armTrace", "handsOnBelly"],
  "deep-body-awareness": ["seatedBreath", "bodyScan", "bodyScan", "seatedStill", "seatedBreath"],
  "dantian-breathing": ["seatedStill", "seatedBreath", "seatedBreath", "seatedBreath", "seatedBreath"],
  "microcosmic-orbit": ["seatedStill", "seatedBreath", "orbitUp", "orbitFull", "orbitFull"],
  "three-treasures": ["seatedStill", "seatedBreath", "crown", "seatedBreath", "seatedStill"],
  "extended-sitting": ["seatedStill", "seatedStill", "seatedBreath", "seatedStill", "seatedStill"],
  "micro-kou-chi": ["mouth", "teethTap", "teethTap", "mouth"],
  "micro-yan-jin": ["mouth", "mouth", "swallow", "swallow"],
  "micro-laogong": ["palmsTogether", "rubHands", "palmsApart", "palmsApart"],
  "micro-eye-rest": ["rubHands", "eyesCover", "eyesCover", "lookFar"],
  "micro-wise-owl": ["dropShoulders", "owl", "owl", "owl"],
  "micro-dantian-breaths": ["seatedHandBelly", "seatedHandBelly", "longBreath", "threeBreaths"],
  "otg-xing-gong": ["walk", "walk", "walkSoles", "walkSoles", "walkEyes"],
  "otg-breath-and-step": ["walk", "walkBreath44", "walkBreath46", "walkBreath44", "walk"],
  "otg-standing-in-transit": ["standSoft", "transitKnees", "transitTall", "transitShoulders", "transitSway"],
  "otg-wang-yuan": ["walkEyes", "walkEyes", "walkEyes", "walkEyes", "walk"],
};

// The pose that stands for a practice in lists: a movement and which of its keys.
const COVERS: Record<string, readonly [MoveId, number]> = {
  daoyin: ["stretchFlow", 3],
  "ba-duan-jin": ["holdHeavens", 4],
  "wu-qin-xi": ["crane", 1],
  "shun-hu-xi": ["seatedBreath", 0],
  "abdominal-breathing": ["seatedHandBelly", 0],
  "long-breath": ["longBreath", 0],
  "zhan-zhuang": ["holdBall", 1],
  jinggong: ["seatedStill", 0],
  "meridian-qigong": ["armTrace", 1],
  "deep-body-awareness": ["bodyScan", 1],
  "dantian-breathing": ["seatedBreath", 0],
  "microcosmic-orbit": ["orbitFull", 1],
  "three-treasures": ["crown", 0],
  "extended-sitting": ["seatedStill", 0],
  "micro-kou-chi": ["teethTap", 0],
  "micro-yan-jin": ["swallow", 0],
  "micro-laogong": ["palmsApart", 0],
  "micro-eye-rest": ["eyesCover", 0],
  "micro-wise-owl": ["owl", 0],
  "micro-dantian-breaths": ["threeBreaths", 0],
  "otg-xing-gong": ["walk", 0],
  "otg-breath-and-step": ["walkBreath44", 2],
  "otg-standing-in-transit": ["transitKnees", 0],
  "otg-wang-yuan": ["walkEyes", 0],
};

export function coverPose(practiceId: string): Pose | null {
  const cover = COVERS[practiceId];
  if (!cover) return null;
  const move: Move = MOVES[cover[0]];
  return move[Math.min(cover[1], move.length - 1)].pose;
}

/** The same movement, playing. */
export function coverMove(practiceId: string): Move | null {
  const cover = COVERS[practiceId];
  return cover ? MOVES[cover[0]] : null;
}

export type Still = { pose: Pose; label: string };

/** The poses worth studying before trying a movement, in order. */
const STILLS: Partial<Record<MoveId, readonly Still[]>> = {
  holdHeavens: [
    { pose: P.cradle, label: "Palms up" },
    { pose: P.liftChest, label: "Lift" },
    { pose: P.holdUpAhead, label: "Press up" },
    { pose: P.armsOut, label: "Float down" },
  ],
  drawBow: [
    { pose: P.wristsCrossed, label: "Cross" },
    { pose: P.bowLeft, label: "Draw left" },
    { pose: P.wristsCrossed, label: "Return" },
    { pose: P.bowRight, label: "Draw right" },
  ],
  separate: [
    { pose: P.palmsUp, label: "Together" },
    { pose: P.partLeft, label: "Pass" },
    { pose: P.separateLeft, label: "Left up" },
    { pose: P.separateRight, label: "Right up" },
  ],
  wiseOwl: [
    { pose: P.owlStand, label: "Centre" },
    { pose: P.owlLeft, label: "Look left" },
    { pose: P.owlStand, label: "Centre" },
    { pose: P.owlRight, label: "Look right" },
  ],
  swayTail: [
    { pose: P.horseHandsOnThighs, label: "Sit low" },
    { pose: P.swayRight, label: "Lean right" },
    { pose: P.swayLow, label: "Circle down" },
    { pose: P.swayLeft, label: "Up the left" },
  ],
  reachFeet: [
    { pose: P.reachUp, label: "Reach up" },
    { pose: P.underArms, label: "Under arms" },
    { pose: P.downLegs, label: "Down legs" },
    { pose: P.holdFeet, label: "To the feet" },
  ],
  punch: [
    { pose: P.fistsAtWaist, label: "Fists ready" },
    { pose: P.punchLeft, label: "Punch" },
    { pose: P.openLeft, label: "Open, grip" },
    { pose: P.punchRight, label: "Other side" },
  ],
  heels: [
    { pose: P.heelsDown, label: "Stand tall" },
    { pose: P.heelsUp, label: "Rise, hold" },
    { pose: P.heelsDown, label: "Drop softly" },
  ],
};

/** Still pictures of the movement for a step, or none. */
export function stillsFor(practiceId: string, step: number): readonly Still[] {
  const id = PRACTICE_MOVES[practiceId]?.[step];
  return (id && STILLS[id]) || [];
}

/** The movement for a step, or null when the practice has nothing to show. */
export function moveFor(practiceId: string, step: number): Move | null {
  const list = PRACTICE_MOVES[practiceId];
  if (!list || list.length === 0) return null;
  return MOVES[list[Math.min(step, list.length - 1)]];
}

export function moveLength(move: Move): number {
  return move.reduce((s, key) => s + key.secs, 0);
}

/**
 * The pose of a looping move at time `t` seconds, and the cue to show. The body
 * comes to rest at each pose, except those it flows through, where it keeps the
 * speed of the poses on either side.
 */
export function sample(move: Move, t: number): { pose: Pose; cue?: string } {
  const total = moveLength(move);
  const count = move.length;
  let x = total > 0 ? ((t % total) + total) % total : 0;
  let i = 0;
  while (i < count - 1 && x >= move[i].secs) x -= move[i++].secs;
  const key = move[i];
  const before = move[(i - 1 + count) % count];
  const earlier = move[(i - 2 + count) % count];
  const after = move[(i + 1) % count];
  const u = key.secs > 0 ? Math.min(1, x / key.secs) : 1;

  // Cubic Hermite blend, written as weights on the four poses around now.
  const leave = before.through ? ((u * u * u - 2 * u * u + u) * key.secs) / (before.secs + key.secs) : 0;
  const arrive = key.through ? ((u * u * u - u * u) * key.secs) / (key.secs + after.secs) : 0;
  const s = u * u * (3 - 2 * u);
  const pose = combine([earlier.pose, before.pose, key.pose, after.pose], [-leave, 1 - s - arrive, s + leave, arrive]);
  return { pose: { ...pose, ...blendFocus(before.pose, key.pose, s) }, cue: key.cue };
}
