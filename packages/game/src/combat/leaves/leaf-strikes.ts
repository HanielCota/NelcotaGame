import { isBossFoe } from "../../enemies/bosses";
import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn, type Underway } from "../../time";
import { type Action, isNow } from "../action";
import { type Foe, gapTo, gapToWay } from "../foe";
import type { Strike, StrikeKind } from "../strikes";
import { type LeafAction, paced } from "./leaf-action";
import {
  CELESTIAL_BLAST,
  CONJURED_SWORD,
  CRUCIFIXION,
  EXECUTION,
  FINAL_CUT,
  IMPERIAL_STORM,
  LEAF_CONTROL,
  LIGHT_PRISON,
  NOBLE_CUTS,
  SENTENCE,
} from "./leaf-skills";

const LAST_CUT = 3;

type ActionOf<Kind extends LeafAction["kind"]> = Extract<Action, { kind: Kind }>;

/** A move that falls on a place, and not around him. */
type Placed = Underway & { readonly target: GroundPoint };

interface Area {
  readonly reach: number;
  readonly damage: number;
}

/** Everybody around a place. */
function around(
  kind: StrikeKind,
  { x, z }: GroundPoint,
  { reach, damage }: Area,
  foes: readonly Foe[],
): Strike {
  const place = { x, z };

  return {
    kind,
    from: place,
    to: place,
    hits: foes.filter((foe) => gapTo(place, foe) <= reach).map((foe) => ({ foe, damage })),
  };
}

/** Everybody around him who is also in front of him. */
function ahead(
  kind: StrikeKind,
  player: Player,
  { halfArc, ...area }: Area & { readonly halfArc: number },
  foes: readonly Foe[],
): Strike {
  const inFront = foes.filter(
    (foe) => Math.abs(turnBetween(player.heading, headingTo(player, foe))) <= halfArc,
  );

  return around(kind, player, area, inFront);
}

function landCut(
  player: Player,
  action: ActionOf<"nobleCut">,
  foes: readonly Foe[],
): Strike | null {
  const cut = NOBLE_CUTS[action.combo];
  const kind = action.combo === LAST_CUT ? "nobleFinish" : "nobleCut";

  return isNow(action, paced(action, cut.landsAt)) ? ahead(kind, player, cut, foes) : null;
}

function landConjured(player: Player, action: Underway, foes: readonly Foe[]): Strike | null {
  return isNow(action, CONJURED_SWORD.landsAt)
    ? ahead("conjuredCut", player, CONJURED_SWORD, foes)
    : null;
}

/** The leaves cut whoever they are on, again and again. */
function landSwarm(
  { steps, target, isStorm }: ActionOf<"leafControl">,
  foes: readonly Foe[],
): Strike | null {
  if (steps % stepsIn(LEAF_CONTROL.secondsPerBeat) !== 0) {
    return null;
  }

  return isStorm
    ? around("leafStorm", target, IMPERIAL_STORM, foes)
    : around("leafSwarm", target, LEAF_CONTROL, foes);
}

function landExecution(
  player: Player,
  action: ActionOf<"execution">,
  foes: readonly Foe[],
): Strike | null {
  return EXECUTION.cutsAt.some((moment) => isNow(action, moment))
    ? around("execution", player, EXECUTION, foes)
    : null;
}

/** One sword after the other, all of them on the same place. */
function landSentence({ steps, target }: Placed, foes: readonly Foe[]): Strike | null {
  const sword = (steps - stepsIn(SENTENCE.startsAt)) / stepsIn(SENTENCE.secondsPerSword);
  const isLanding = Number.isInteger(sword) && sword >= 0 && sword < SENTENCE.swords;

  return isLanding ? around("sentence", target, SENTENCE, foes) : null;
}

/** Who is on its way takes all of it, and who is around the first one, or around its end, takes half. */
function landFinalCut(player: Player, action: Underway, foes: readonly Foe[]): Strike | null {
  if (!isNow(action, FINAL_CUT.landsAt)) {
    return null;
  }

  const { meters, halfWidth, damage, aroundReach, aroundDamage, bossShare } = FINAL_CUT;
  const from = { x: player.x, z: player.z };
  const to = pointAhead(from, player.heading, meters);
  const direct = foes
    .filter((foe) => gapToWay(from, to, foe) <= halfWidth)
    .toSorted((one, other) => gapTo(from, one) - gapTo(from, other));
  const middle = direct[0] ?? to;
  const others = foes.filter((foe) => !direct.includes(foe) && gapTo(middle, foe) <= aroundReach);
  const shareOf = (foe: Foe): number => (isBossFoe(foe) ? bossShare : 1);

  return {
    kind: "finalCut",
    from,
    to,
    hits: [
      ...direct.map((foe) => ({ foe, damage: damage * shareOf(foe) })),
      ...others.map((foe) => ({ foe, damage: aroundDamage * shareOf(foe) })),
    ],
  };
}

/** What falls on a place in one moment of the move. */
const PLACED = {
  lightPrison: { ...LIGHT_PRISON, landsAt: LIGHT_PRISON.closesAt },
  celestialBlast: { ...CELESTIAL_BLAST, landsAt: CELESTIAL_BLAST.burstsAt },
  crucifixion: CRUCIFIXION,
} as const;

function landPlaced(
  kind: keyof typeof PLACED,
  action: Placed,
  foes: readonly Foe[],
): Strike | null {
  const area = PLACED[kind];

  return isNow(action, area.landsAt) ? around(kind, action.target, area, foes) : null;
}

/** The blow that he lands in this step, or null. What flies alone and the sphere are not here. */
export function landLeafBlow(
  player: Player,
  action: LeafAction,
  foes: readonly Foe[],
): Strike | null {
  switch (action.kind) {
    case "nobleCut":
      return landCut(player, action, foes);
    case "conjuredCut":
      return landConjured(player, action, foes);
    case "leafControl":
      return landSwarm(action, foes);
    case "lightPrison":
    case "celestialBlast":
    case "crucifixion":
      return landPlaced(action.kind, action, foes);

    case "execution":
      return landExecution(player, action, foes);
    case "sentence":
      return landSentence(action, foes);
    case "finalCut":
      return landFinalCut(player, action, foes);
    default:
      return null;
  }
}
