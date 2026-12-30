import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { aimPlace, aimShot, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { NEXT_IN_COMBO } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import { RAIN_SHOT, SHOTS, SUN_SHOT } from "./bow-skills";

export function startShot(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;
  const { seconds } = SHOTS[combo];

  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "shot", steps: 0, combo },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(seconds + COMBO_SECONDS) },
  };
}

export function startArrowRain(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, RAIN_SHOT.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "arrowRain", steps: 0, target },
    waits: { ...player.waits, whirlwind: waitSteps(player.levels, "whirlwind", RAIN_SHOT.wait) },
  };
}

/** The arrow with the whole power. */
export function startSunShot(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "sunShot", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(SUN_SHOT.seconds)),
    power: 0,
  };
}
