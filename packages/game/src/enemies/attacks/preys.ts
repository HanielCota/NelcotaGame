import { baitOf } from "../../combat/leaves/leaf-form";
import type { GroundPoint } from "../../geometry/shapes";
import { isHome } from "../../map/lands/lands";
import type { Player } from "../../players/player";
import { isFallen } from "../../players/vitals/health";
import { type Prey, readPrey } from "./choose-attack";

/**
 * Who the enemies can go after, from where each one was a step before. The ranch is home: no cashew
 * goes after who is there.
 */
export function readPreys(
  players: ReadonlyMap<string, Player>,
  before: ReadonlyMap<string, GroundPoint>,
): Prey[] {
  return [...players]
    .filter(([, player]) => !isFallen(player) && !isHome(player))
    .map(([id, player]) => {
      const bait = baitOf(player);

      return bait === null ? readPrey(player, before.get(id) ?? player) : readPrey(bait, bait);
    });
}
