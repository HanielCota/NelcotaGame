import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapTo, gapToWay } from "../foe";
import type { Strike, StrikeKind } from "../strikes";
import { cutsOf, executionCutAt, quickened, type StormAction } from "./storm-action";
import { isAscended } from "./storm-form";
import { isInCage, landDaggers } from "./storm-marks";
import {
  ABSOLUTE_JUMP,
  GREAT_TOP,
  JUDGEMENT,
  MARK_JUMP,
  MASSACRE,
  STORM_CUTS,
  STORM_EXECUTION,
  STORM_RETURN,
  THOUSAND_CUTS,
  THUNDER_TOP,
  TRIANGLE_CAGE,
  UNTOUCHABLE,
} from "./storm-skills";

type ActionOf<Kind extends StormAction["kind"]> = Extract<StormAction, { kind: Kind }>;

interface Area {
  readonly reach: number;
  readonly damage: number;
}

/** Right after a jump of the supreme form burst. */
export const BURST_STEPS = stepsIn(ABSOLUTE_JUMP.burstWait);

/** Between a cut and each of its golden copies. */
const COPY_STEPS = 3;

function placeOf({ x, z }: GroundPoint): GroundPoint {
  return { x, z };
}

function around(
  kind: StrikeKind,
  middle: GroundPoint,
  { reach, damage }: Area,
  foes: readonly Foe[],
): Strike {
  const place = placeOf(middle);
  const hits = foes.filter((foe) => gapTo(place, foe) <= reach).map((foe) => ({ foe, damage }));

  return { kind, from: place, to: place, hits };
}

/** Who a cut of the combo gets to. The last one marks the closest of them. */
export function reachedByCut(
  player: Player,
  { combo }: ActionOf<"stormCut">,
  foes: readonly Foe[],
): readonly Foe[] {
  const { reach, halfArc } = STORM_CUTS[combo];

  return foes
    .filter((foe) => gapTo(player, foe) <= reach)
    .filter((foe) => Math.abs(turnBetween(player.heading, headingTo(player, foe))) <= halfArc)
    .toSorted((one, other) => gapTo(player, one) - gapTo(player, other));
}

function landCut(
  player: Player,
  action: ActionOf<"stormCut">,
  foes: readonly Foe[],
): Strike | null {
  const { landsAt, damage } = STORM_CUTS[action.combo];
  const after = action.steps - stepsIn(quickened(action, landsAt));
  const copy = after / COPY_STEPS;
  const isCopy =
    isAscended(player) && Number.isInteger(copy) && copy > 0 && copy <= THOUSAND_CUTS.copies;

  if (after !== 0 && !isCopy) {
    return null;
  }

  const place = placeOf(player);
  const usual = action.combo === 3 ? "stormFinish" : "stormCut";

  return {
    kind: isCopy ? "goldenCut" : usual,
    from: place,
    to: place,
    hits: reachedByCut(player, action, foes).map((foe) => ({
      foe,
      damage: isCopy ? damage * THOUSAND_CUTS.damageShare : damage,
    })),
  };
}

/** Everybody on the way of the run, and around its end when it had time to grow. */
function landTop(
  player: Player,
  action: ActionOf<"thunderTop">,
  foes: readonly Foe[],
): Strike | null {
  if (!isNow(action, THUNDER_TOP.landsAt)) {
    return null;
  }

  const share = action.isJumped ? THUNDER_TOP.jumpShare : 1;

  if (isAscended(player)) {
    const { damage, reach } = GREAT_TOP;

    return around("greatTop", player, { damage: damage * share, reach }, foes);
  }

  const { damage, reach } = THUNDER_TOP.stages[action.stage];
  const here = placeOf(player);

  return {
    kind: action.stage === 0 ? "thunderTop" : "heavyTop",
    from: action.from,
    to: here,
    hits: foes
      .filter(
        (foe) =>
          gapToWay(action.from, here, foe) <= THUNDER_TOP.halfWidth ||
          (reach > 0 && gapTo(here, foe) <= reach),
      )
      .map((foe) => ({ foe, damage: damage * share })),
  };
}

/** A jump to a place hurts nobody, but in the supreme form it bursts wherever he lands. */
function landJump(
  player: Player,
  action: ActionOf<"markJump">,
  foes: readonly Foe[],
): Strike | null {
  if (!isNow(action, MARK_JUMP.arrivesAt)) {
    return null;
  }

  if (isAscended(player)) {
    return player.storm?.burstWait === BURST_STEPS
      ? around("absoluteJump", action.target, ABSOLUTE_JUMP, foes)
      : null;
  }

  const marked = foes.filter(({ id }) => id === action.foe);

  return marked.length === 0 ? null : around("markJump", action.target, MARK_JUMP, marked);
}

function landExecution(action: ActionOf<"stormExecution">, foes: readonly Foe[]): Strike | null {
  const { cuts } = cutsOf(action);
  const cut = Array.from({ length: cuts }, (_, index) => index).find((index) =>
    isNow(action, executionCutAt(action, index)),
  );
  const foe = cut === undefined ? undefined : foeOfCut(action, cut, foes);

  if (cut === undefined || foe === undefined) {
    return null;
  }

  const damage = action.isMassacre ? MASSACRE.damage : STORM_EXECUTION.damage;
  const kind = action.isMassacre ? "massacre" : "stormExecution";

  return { kind, from: placeOf(foe), to: placeOf(foe), hits: [{ foe, damage }] };
}

/** Who a cut of an execution goes to. When they already fell, the next one who still stands. */
export function foeOfCut(
  { foes: names }: ActionOf<"stormExecution">,
  cut: number,
  foes: readonly Foe[],
): Foe | undefined {
  const standing = names.flatMap((name) => foes.filter(({ id }) => id === name));

  return standing[cut % Math.max(standing.length, 1)];
}

function landJudgement(
  { steps, target }: ActionOf<"judgement">,
  foes: readonly Foe[],
): Strike | null {
  if (steps === stepsIn(JUDGEMENT.burstsAt)) {
    const { reach, burstDamage: damage } = JUDGEMENT;

    return around("judgement", target, { reach, damage }, foes);
  }

  const cut = (steps - stepsIn(JUDGEMENT.cutsFrom)) / stepsIn(JUDGEMENT.secondsPerCut);
  const isCutting = Number.isInteger(cut) && cut >= 0 && cut < JUDGEMENT.cuts;

  return isCutting ? around("judgementCut", target, JUDGEMENT, foes) : null;
}

/** The blow of his own body in this step, or null. */
export function landStormBlow(
  player: Player,
  action: StormAction,
  foes: readonly Foe[],
): Strike | null {
  switch (action.kind) {
    case "stormCut":
      return landCut(player, action, foes);
    case "thunderTop":
      return landTop(player, action, foes);
    case "markJump":
      return landJump(player, action, foes);
    case "stormReturn":
      return isNow(action, STORM_RETURN.arrivesAt)
        ? around("stormReturn", action.from, STORM_RETURN, foes)
        : null;
    case "stormExecution":
      return landExecution(action, foes);
    case "judgement":
      return landJudgement(action, foes);
    default:
      return null;
  }
}

/** The end of an execution bursts around the last one that he cut. */
function landLastBurst({ action }: Player, foes: readonly Foe[]): Strike | null {
  if (action.kind !== "stormExecution") {
    return null;
  }

  const last = cutsOf(action).cuts - 1;
  const foe = foeOfCut(action, last, foes);
  const { burstDamage: damage, burstReach: reach } = STORM_EXECUTION;

  return foe !== undefined && action.steps === stepsIn(executionCutAt(action, last)) + 1
    ? around("stormBurst", foe, { damage, reach }, foes)
    : null;
}

function landCage({ storm }: Player, foes: readonly Foe[]): Strike | null {
  const cage = storm?.cage ?? null;

  if (cage === null || cage.steps % stepsIn(TRIANGLE_CAGE.secondsPerBeat) !== 0) {
    return null;
  }

  const [one, two, three] = cage.corners;
  const middle = { x: (one.x + two.x + three.x) / 3, z: (one.z + two.z + three.z) / 3 };
  const { damage } = TRIANGLE_CAGE;
  const hits = foes.filter((foe) => isInCage(cage.corners, foe)).map((foe) => ({ foe, damage }));

  return { kind: "stormCage", from: middle, to: middle, hits };
}

/** Whoever strikes him in vain takes the answer at once. */
function landAnswer({ storm }: Player, foes: readonly Foe[]): Strike | null {
  const foe = foes.find(({ id }) => id === (storm?.missedBy ?? null));

  return foe === undefined
    ? null
    : {
        kind: "stormAnswer",
        from: placeOf(foe),
        to: placeOf(foe),
        hits: [{ foe, damage: UNTOUCHABLE.damage }],
      };
}

/** What hurts besides the blow of his body: the daggers, the cage, the burst and the answers. */
export function landStorm(before: Player, after: Player, foes: readonly Foe[]): Strike[] {
  if (after.storm === null) {
    return [];
  }

  return [
    landDaggers(after.storm.marks, foes),
    landCage(after, foes),
    landLastBurst(after, foes),
    landAnswer(before, foes),
  ].filter((strike) => strike !== null);
}
