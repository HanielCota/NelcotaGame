import { approach, smoothstep, turnTowards } from "../../geometry/blend";
import { metersBetween } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { STEP_SECONDS } from "../../time";
import { elapsedOf } from "../action";
import { aimDash, aimSkill, walkHeading } from "../aiming/aim";
import type { Foe } from "../foe";
import { OX_RIDE } from "./engraving-skills";

/** How fast the ox turns its head to where he points. */
const TURN_CHANGE = 6;

/** Closer than this the pointer is under the ox, and says nothing about where to go. */
const LEAST_POINT_METERS = 1.5;

/** Where the ox starts to run. */
export function rideHeading(player: Player, command: Command, foes: readonly Foe[]): number {
  return aimDash(player, command, foes);
}

/** Without a pointer only the feet steer, or the ox would run after somebody by itself. */
function wantedHeading(player: Player, command: Command, foes: readonly Foe[]): number {
  if (command.target === null) {
    return walkHeading(command) ?? player.heading;
  }

  return metersBetween(player, command.target) < LEAST_POINT_METERS
    ? player.heading
    : aimSkill(player, command, foes);
}

/** To where the ox runs in this step, and how fast. It needs a moment to rise. */
export function steerOx(
  player: Player,
  action: Extract<Player["action"], { kind: "oxRide" }>,
  command: Command,
  foes: readonly Foe[],
): Pick<Player, "heading" | "speed"> {
  return {
    heading: turnTowards(
      player.heading,
      wantedHeading(player, command, foes),
      approach(TURN_CHANGE, STEP_SECONDS),
    ),
    speed: OX_RIDE.metersPerSecond * smoothstep(elapsedOf(action), 0, OX_RIDE.risesFor),
  };
}
