import { type GroundPoint, headingTo, pointAhead } from "../../../geometry/shapes";
import type { Command } from "../../../players/command";
import type { Player } from "../../../players/player";
import { aimFoe, aimPlace } from "../../aiming/aim";
import type { Foe } from "../../foe";
import { LEVITATION } from "../gravity-skills";
import { canLift, type Carried } from "./carried";
import { landingOf } from "./landing";

/** A stone for who cannot float comes out of the ground this far from their skin. */
const BESIDE_METERS = 0.8;

/**
 * What leaves the ground if he asks now: who is pointed at, even a boss. For who is stuck to the
 * ground, or when there is nobody, something of the ground comes instead.
 */
export function findLifted(
  player: Pick<Player, "x" | "z" | "heading">,
  command: Command,
  foes: readonly Foe[],
): Pick<Carried, "x" | "z" | "foe"> {
  const { sight } = LEVITATION;
  const foe =
    aimFoe(player, command, foes.filter(canLift), sight) ?? aimFoe(player, command, foes, sight);

  if (foe !== undefined && canLift(foe)) {
    return { x: foe.x, z: foe.z, foe: foe.id };
  }

  const place: GroundPoint =
    foe === undefined
      ? aimPlace(player, command, foes, sight)
      : pointAhead(foe, headingTo(foe, player), foe.radius + BESIDE_METERS);

  return { ...landingOf(player, place).place, foe: null };
}
