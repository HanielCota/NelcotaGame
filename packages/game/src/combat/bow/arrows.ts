import { isFrozen } from "../../enemies/enemy";
import { approach, turnTowards } from "../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import type { Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { type Action, isNow } from "../action";
import { SPARK, SPARKS } from "../bonfire/bonfire-skills";
import { type Crystal, releasedCrystal } from "../eclipse/crystals";
import { DART, DARTS } from "../eclipse/eclipse-skills";
import { FALCON_CUT } from "../engraving/engraving-skills";
import { isFalcon } from "../engraving/gouge-cut";
import { type Foe, gapTo, gapToWay } from "../foe";
import { isLeafAction, type LeafAction, paced } from "../leaves/leaf-action";
import { LEAF_WAVE, WHITE_RAY } from "../leaves/leaf-skills";
import type { Strike } from "../strikes";
import { type ArrowKind, ARROWS } from "./arrow-kinds";
import { SHOTS, STEADY_SHOT, SUN_SHOT, WALKING_SHOT } from "./bow-skills";
import { ICE_SHOTS, ICE_VOLLEY, SHATTER } from "./ice-skills";

/** It leaves the bow this far ahead of the body. */
const BIRTH_METERS = 0.5;

/** How fast a crystal turns to who it follows. */
const FOLLOW_PER_SECOND = 14;

/** The force of an arrow comes from this far behind it. */
const FORCE_METERS = 1;

/** An arrow on its way. */
export interface Arrow extends GroundPoint {
  readonly id: string;
  /** Who shot it. */
  readonly owner: string;
  readonly kind: ArrowKind;
  readonly heading: number;
  readonly steps: number;
  /** A common shot of who stood still. It is stronger. */
  readonly isSteady: boolean;
}

/** What only the match has to know about it. */
export interface FlyingArrow extends Arrow {
  /** The names of who it already hit. */
  readonly struck: readonly string[];
  readonly damage: number;
  /** The name of who it follows, and goes around everybody else to get to. Null for most of them. */
  readonly prey: string | null;
}

/** What leaves the string, and to where. */
export type Shot = Pick<FlyingArrow, "kind" | "heading" | "prey">;

/** Each arrow of a volley goes a little to one side, always the same one for the same arrow. */
const VOLLEY_WAVE = 2.4;

/** To which side the arrow of a volley that leaves in this step goes, in radians, or null. */
function volleyTurn(steps: number): number | null {
  const { startsAt, secondsPerArrow, arrows, spread } = ICE_VOLLEY;
  const arrow = (steps - stepsIn(startsAt)) / stepsIn(secondsPerArrow);
  const isLeaving = Number.isInteger(arrow) && arrow >= 0 && arrow < arrows;

  return isLeaving ? Math.sin(arrow * VOLLEY_WAVE) * spread : null;
}

/** The common spells: when each one leaves the hand, and what flies in each combo. */
const SPELLS = {
  astralDart: { releasesAt: DART.releasesAt, kinds: DARTS },
  spark: { releasesAt: SPARK.releasesAt, kinds: SPARKS },
} as const;

/** What leaves the fingers or the blade of the swordsman of the leaves in this step, or null. */
function releasedLeaf(action: LeafAction): ArrowKind | null {
  switch (action.kind) {
    case "whiteRay":
      return isNow(action, WHITE_RAY.releasesAt) ? "whiteRay" : null;
    case "leafVolley":
      return isNow(action, paced(action, LEAF_WAVE.releasesAt)) ? action.shot : null;
    default:
      return null;
  }
}

function releasedFalcon(action: Extract<Action, { kind: "gougeCut" }>): ArrowKind | null {
  return isFalcon(action) && isNow(action, FALCON_CUT.releasesAt) ? "paperFalcon" : null;
}

function releasedKind(action: Action): ArrowKind | null {
  switch (action.kind) {
    case "shot":
      return isNow(action, SHOTS[action.combo].releasesAt) ? ICE_SHOTS[action.combo] : null;
    case "sunShot":
      return isNow(action, SUN_SHOT.releasesAt) ? "winterArrow" : null;
    case "gougeCut":
      return releasedFalcon(action);
    case "astralDart":
    case "spark": {
      const { releasesAt, kinds } = SPELLS[action.kind];

      return isNow(action, releasesAt) ? kinds[action.combo] : null;
    }

    default:
      return null;
  }
}

function crystalShot(crystal: Crystal | null): Shot | null {
  return crystal === null ? null : { kind: "starCrystal", ...crystal };
}

/** The arrow that leaves the string in this step, or null. */
export function releasedArrow(player: Player, foes: readonly Foe[]): Shot | null {
  const { action, heading } = player;

  if (action.kind === "constellation") {
    return crystalShot(releasedCrystal(player, foes));
  }

  if (action.kind === "iceVolley") {
    const turn = volleyTurn(action.steps);

    return turn === null ? null : { kind: "volleyArrow", heading: heading + turn, prey: null };
  }

  const kind = isLeafAction(action) ? releasedLeaf(action) : releasedKind(action);

  return kind === null ? null : { kind, heading, prey: null };
}

export function shootArrow(
  id: string,
  owner: string,
  { kind, heading, prey }: Shot,
  shooter: GroundPoint,
): FlyingArrow {
  return {
    id,
    owner,
    kind,
    ...pointAhead(shooter, heading, BIRTH_METERS),
    heading,
    steps: 0,
    isSteady: false,
    struck: [],
    damage: ARROWS[kind].damage,
    prey,
  };
}

/** What the legs do to a common shot. The skills are always the same. Damage is a whole number. */
export function steadyArrow(
  arrow: FlyingArrow,
  { action, speed }: Player,
  chance: () => number,
): FlyingArrow {
  if (action.kind !== "shot") {
    return arrow;
  }

  if (speed === 0) {
    return {
      ...arrow,
      isSteady: true,
      damage: Math.round(arrow.damage * STEADY_SHOT.damageShare),
    };
  }

  return {
    ...arrow,
    heading: arrow.heading + (chance() * 2 - 1) * WALKING_SHOT.spread,
    damage: Math.round(arrow.damage * WALKING_SHOT.damageShare),
  };
}

/** Where an arrow goes when it hits nobody. A wall stops it. */
export function arrowWay(
  shooter: GroundPoint,
  heading: number,
  kind: ArrowKind,
): { from: GroundPoint; to: GroundPoint } {
  const { metersPerSecond, meters } = ARROWS[kind];
  const from = pointAhead(shooter, heading, BIRTH_METERS);
  let to = from;

  for (let flown = 0; flown < meters && !stopsArrow(to); flown += metersPerSecond * STEP_SECONDS) {
    to = pointAhead(to, heading, metersPerSecond * STEP_SECONDS);
  }

  return { from, to };
}

/** The ice around somebody breaks with the arrow of the winter, and hurts too. */
function damageTo(foe: Foe, { kind, damage }: FlyingArrow): number {
  return kind === "winterArrow" && isFrozen(foe) ? Math.round(damage * SHATTER) : damage;
}

export interface ArrowStep {
  /** Null when it is over. */
  readonly arrow: FlyingArrow | null;
  /** Who it hit in this step, or the wall that stopped it. */
  readonly strike: Strike | null;
}

/** A crystal turns to who it follows. When they are gone, it goes on as a common arrow. */
function followPrey(arrow: FlyingArrow, foes: readonly Foe[]): FlyingArrow {
  if (arrow.prey === null) {
    return arrow;
  }

  const prey = foes.find(({ id }) => id === arrow.prey);

  if (prey === undefined) {
    return { ...arrow, prey: null };
  }

  const turn = approach(FOLLOW_PER_SECOND, STEP_SECONDS);

  return { ...arrow, heading: turnTowards(arrow.heading, headingTo(arrow, prey), turn) };
}

/** Moves an arrow by one step. */
export function stepArrow(before: FlyingArrow, foes: readonly Foe[]): ArrowStep {
  const arrow = followPrey(before, foes);
  const { kind, heading, struck, prey } = arrow;
  const { metersPerSecond, meters, halfWidth, isPiercing } = ARROWS[kind];
  const steps = arrow.steps + 1;
  const from = { x: arrow.x, z: arrow.z };
  const to = pointAhead(from, heading, metersPerSecond * STEP_SECONDS);
  const reached = foes
    .filter(({ id }) => prey === null || id === prey)
    .filter((foe) => !struck.includes(foe.id) && gapToWay(from, to, foe) <= halfWidth)
    .toSorted((one, other) => gapTo(from, one) - gapTo(from, other));
  const hit = isPiercing ? reached : reached.slice(0, 1);
  const isStopped = stopsArrow(to) || (hit.length > 0 && !isPiercing);
  const isSpent = steps * metersPerSecond * STEP_SECONDS >= meters;
  const next = { ...arrow, ...to, steps, struck: [...struck, ...hit.map(({ id }) => id)] };

  return {
    arrow: isStopped || isSpent ? null : next,
    strike:
      hit.length > 0 || isStopped
        ? {
            kind,
            from: pointAhead(from, heading, -FORCE_METERS),
            to,
            hits: hit.map((foe) => ({ foe, damage: damageTo(foe, arrow) })),
          }
        : null,
  };
}
