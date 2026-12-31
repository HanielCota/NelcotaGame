import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import type { Foe } from "../foe";
import { isAscended } from "../storm/storm-form";
import { DAGGER_FLIGHT } from "../storm/storm-marks";
import { DAGGER_FAN, GREAT_TOP, JUDGEMENT, THUNDER_TOP } from "../storm/storm-skills";
import { aimPlace, aimSkill } from "./aim";

type Caller = Pick<Player, "x" | "z" | "heading" | "storm">;

interface StormWay {
  readonly shape: "run" | "sky";
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly halfWidth: number;
  readonly core: number;
  readonly farthest: number | null;
}

function ahead(
  caller: Caller,
  heading: number,
  { meters, halfWidth }: { meters: number; halfWidth: number },
): StormWay {
  const { x, z } = caller;
  const to = pointAhead(caller, heading, meters);

  return { shape: "run", from: { x, z }, to, halfWidth, core: 0, farthest: null };
}

/** The way of the spinning top, or where the great one bursts. */
export function topReach(caller: Caller, command: Command, foes: readonly Foe[]): StormWay {
  const way = ahead(caller, aimSkill(caller, command, foes), THUNDER_TOP);

  return isAscended(caller)
    ? { ...way, shape: "sky", from: way.to, halfWidth: GREAT_TOP.reach }
    : way;
}

/** The way of one dagger, or the middle of the fan. */
export function daggerReach(caller: Caller, command: Command, foes: readonly Foe[]): StormWay {
  const { meters, halfWidth } = DAGGER_FLIGHT;
  const spread = isAscended(caller) ? DAGGER_FAN.spread * (meters / 4) : 0;

  return ahead(caller, aimSkill(caller, command, foes), { meters, halfWidth: halfWidth + spread });
}

/** Before the last blow, the strongest move only changes him, and touches nobody. */
export function judgementReach(caller: Caller, command: Command, foes: readonly Foe[]): StormWay {
  const { reach, farthest } = JUDGEMENT;
  const { x, z } = caller;
  const isReady = isAscended(caller);
  const place = isReady ? aimPlace(caller, command, foes, farthest) : { x, z };

  return {
    shape: "sky",
    from: place,
    to: place,
    halfWidth: isReady ? reach : 0,
    core: 0,
    farthest: isReady ? farthest : null,
  };
}
