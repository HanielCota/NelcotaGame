import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { aimPlace, aimSkill } from "../aiming/aim";
import { arrowWay } from "../bow/arrows";
import type { Foe } from "../foe";
import { stageOf } from "./leaf-form";
import {
  CELESTIAL_BLAST,
  CONJURED_SWORD,
  CRUCIFIXION,
  EXTERMINATION,
  FINAL_CUT,
  IMPERIAL_STORM,
  LEAF_CONTROL,
  LIGHT_PRISON,
} from "./leaf-skills";

type Caller = Pick<Player, "x" | "z" | "heading" | "form">;

interface LeafWay {
  readonly shape: "run" | "sky";
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly halfWidth: number;
  readonly core: number;
  readonly farthest: number | null;
}

const RAY_HALF_WIDTH = 0.35;

function onPlace(
  caller: Caller,
  command: Command,
  foes: readonly Foe[],
  { reach, farthest }: { reach: number; farthest: number },
): LeafWay {
  const target = aimPlace(caller, command, foes, farthest);

  return { shape: "sky", from: target, to: target, halfWidth: reach, core: 0, farthest };
}

function aroundHim({ x, z }: Caller, halfWidth: number): LeafWay {
  const place = { x, z };

  return { shape: "sky", from: place, to: place, halfWidth, core: 0, farthest: null };
}

const FALLING = {
  katana: LIGHT_PRISON,
  leaves: CELESTIAL_BLAST,
  garden: EXTERMINATION,
  arena: CRUCIFIXION,
  emperor: LIGHT_PRISON,
} as const;

/** Where the skill of the dash would fall in the stage that he is in. */
export function dashReach(caller: Caller, command: Command, foes: readonly Foe[]): LeafWay {
  return onPlace(caller, command, foes, FALLING[stageOf(caller) ?? "katana"]);
}

/** The ray of the katana, the leaves that follow the pointer, or the wide cut of the arena. */
export function whirlwindReach(caller: Caller, command: Command, foes: readonly Foe[]): LeafWay {
  const stage = stageOf(caller) ?? "katana";

  if (stage === "leaves" || stage === "garden") {
    const { reach } = stage === "garden" ? IMPERIAL_STORM : LEAF_CONTROL;

    return onPlace(caller, command, foes, { reach, farthest: LEAF_CONTROL.farthest });
  }

  if (stage === "arena") {
    return aroundHim(caller, CONJURED_SWORD.reach);
  }

  return {
    shape: "run",
    ...arrowWay(caller, aimSkill(caller, command, foes), "whiteRay"),
    halfWidth: RAY_HALF_WIDTH,
    core: 0,
    farthest: null,
  };
}

/** Before the last sword, the strongest move only changes him, and touches nobody. */
export function strongestReach(caller: Caller, command: Command, foes: readonly Foe[]): LeafWay {
  const { x, z } = caller;

  return stageOf(caller) === "emperor"
    ? {
        shape: "run",
        from: { x, z },
        to: pointAhead(caller, aimSkill(caller, command, foes), FINAL_CUT.meters),
        halfWidth: FINAL_CUT.halfWidth,
        core: 0,
        farthest: null,
      }
    : aroundHim(caller, 0);
}
