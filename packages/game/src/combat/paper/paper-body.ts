import { type GroundPoint, lengthOf } from "../../geometry/shapes";
import { landAt, metersFromMiddle } from "../../map/lands/lands";
import { BODY_RADIUS, fitsBody } from "../../movement/body";
import type { Command } from "../../players/command";
import { mostHealthOf, type Player } from "../../players/player";
import { isDazed, isHeldInPlace } from "../../players/vitals/ailments";
import { isFallen } from "../../players/vitals/health";
import { STAMINA } from "../../players/vitals/stamina";
import { STEP_SECONDS, stepsIn } from "../../time";
import type { Action } from "../action";
import type { PaperBody } from "./folded-body";
import { ORIGAMI_BODY, PAPER_WINGS, SHEET_DANCE } from "./paper-skills";

/** While he is one of these, there is no body to hurt. */
const DISSOLVED: ReadonlySet<Action["kind"]> = new Set(["sheetDance", "paperSwarm"]);

/** The step that hurts comes after the one that counts down. */
const SAFE_STEPS = 2;

/** If nothing of the ground stops him: neither water nor walls. */
export function isAloft({ paper, action }: Pick<Player, "paper" | "action">): boolean {
  return paper !== null && (paper.flight !== "grounded" || action.kind === "paperSwarm");
}

/** How fast he goes when it is not on his feet. Null when it is. */
export function airSpeedOf({ paper, action }: Pick<Player, "paper" | "action">): number | null {
  if (action.kind === "paperSwarm") {
    return ORIGAMI_BODY.swarmMetersPerSecond;
  }

  if (paper?.flight === "flying") {
    return PAPER_WINGS.metersPerSecond;
  }

  return action.kind === "sheetDance" ? SHEET_DANCE.metersPerSecond : null;
}

function mayFly(player: Player, paper: PaperBody, command: Command): boolean {
  if (!command.isSprinting || isFallen(player) || isDazed(player) || isHeldInPlace(player)) {
    return false;
  }

  const least = paper.flight === "flying" ? 0 : PAPER_WINGS.leastStamina;

  return paper.oceanSteps > 0 || player.stamina > least;
}

function flightOf(player: Player, paper: PaperBody, command: Command): PaperBody["flight"] {
  if (mayFly(player, paper, command)) {
    return "flying";
  }

  // The swarm goes over everything, and only who ends it has to stand somewhere.
  const isStanding = player.action.kind === "paperSwarm" || fitsBody(player, BODY_RADIUS);

  return isStanding ? "grounded" : "landing";
}

/** What his body does by itself in one step, before he moves. */
export function stepPaper(player: Player, command: Command): Player {
  const { paper, action, safeSteps, stamina, windedSteps } = player;

  if (paper === null) {
    return player;
  }

  const flight = flightOf(player, paper, command);
  const isPaying = flight === "flying" && paper.oceanSteps === 0;

  return {
    ...player,
    stamina: isPaying
      ? Math.max(stamina - PAPER_WINGS.staminaPerSecond * STEP_SECONDS, 0)
      : stamina,
    windedSteps: isPaying ? stepsIn(STAMINA.waitSeconds) : windedSteps,
    safeSteps: DISSOLVED.has(action.kind) ? Math.max(safeSteps, SAFE_STEPS) : safeSteps,
    paper: {
      ...paper,
      flight,
      floor: fitsBody(player, BODY_RADIUS) ? { x: player.x, z: player.z } : paper.floor,
      rebuildWait: Math.max(paper.rebuildWait - 1, 0),
      oceanSteps: Math.max(paper.oceanSteps - 1, 0),
    },
  };
}

/** Where a body that touches nothing goes. Only the end of the land stops it. */
export function flyBody({ x, z }: GroundPoint, meters: GroundPoint): GroundPoint {
  const ways = [meters, { x: meters.x, z: 0 }, { x: 0, z: meters.z }];
  const places = ways
    .filter((way) => lengthOf(way.x, way.z) > 0)
    .map((way) => ({ x: x + way.x, z: z + way.z }));

  return places.find((place) => metersFromMiddle(place) <= landAt(place).walkRadius) ?? { x, z };
}

/**
 * Him after a blow. What it took becomes butterflies, and the last one of all only undoes his body, if
 * he had time to fold it again.
 */
export function tearBody(before: Player, hurt: Player): Player {
  const { paper } = before;

  if (paper === null || hurt === before) {
    return hurt;
  }

  const torn = { ...paper, torn: paper.torn + before.health - hurt.health };

  if (!isFallen(hurt) || paper.rebuildWait > 0) {
    return { ...hurt, paper: torn };
  }

  return {
    ...hurt,
    health: Math.round(mostHealthOf(before) * ORIGAMI_BODY.rebuiltShare),
    action: { kind: "paperSwarm", steps: 0 },
    safeSteps: stepsIn(ORIGAMI_BODY.swarmSeconds),
    paper: { ...torn, rebuildWait: stepsIn(ORIGAMI_BODY.rebuildWait) },
  };
}

/** How many butterflies a blow sets free. */
export function butterfliesBetween(before: Player, after: Player): number {
  if (before.paper === null || after.paper === null) {
    return 0;
  }

  const tear = mostHealthOf(before) * ORIGAMI_BODY.tearShare;
  const tears = Math.floor(after.paper.torn / tear) - Math.floor(before.paper.torn / tear);

  return tears * ORIGAMI_BODY.butterfliesPerTear;
}

/** Who falls or leaves and comes back does not find his body folded again. */
export function keepRebuildWait(born: Player, before: Pick<Player, "paper">): Player {
  return born.paper === null || before.paper === null
    ? born
    : { ...born, paper: { ...born.paper, rebuildWait: before.paper.rebuildWait } };
}
