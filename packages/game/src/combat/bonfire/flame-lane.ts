import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { isNow } from "../action";
import { foesOnWay, type StraightWay, wayToWall } from "../aiming/straight-way";
import { isBurning } from "../eclipse/crystals";
import type { Foe } from "../foe";
import type { Strike } from "../strikes";
import { isBlazing } from "./blaze";
import { FLAME_LANE } from "./bonfire-skills";

/** From her feet to where the fire ends, or to the first wall. */
export function laneWay({ x, z }: GroundPoint, heading: number): StraightWay {
  return wayToWall({ x, z }, heading, FLAME_LANE.meters);
}

/** The fire that runs in this step, or null. Any fire of a mage feeds it. */
export function landFlameLane(player: Player, foes: readonly Foe[]): Strike | null {
  if (player.action.kind !== "flameLane" || !isNow(player.action, FLAME_LANE.landsAt)) {
    return null;
  }

  const way = laneWay(player, player.heading);

  return {
    kind: "flameLane",
    ...way,
    hits: foesOnWay(way, FLAME_LANE.halfWidth, foes).map((foe) => ({
      foe,
      damage: isBlazing(foe) || isBurning(foe) ? FLAME_LANE.damageOnFire : FLAME_LANE.damage,
    })),
  };
}
