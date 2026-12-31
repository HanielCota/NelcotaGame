import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimPlace, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { stepIntoSwing } from "../stride";
import { waitSteps } from "../upgrades";
import { AXE_THROW, BAT_CALL, BAT_POUNCE, CLEAVES, NIGHTFALL } from "./axe-skills";
import { UNARMED_STEPS } from "./thrown-axe";

/** The long pole wants its target farther than a sword does. */
const BEST_GAP = 1.4;

/** Until the thrown axe comes back, she can only roll and call the bats. */
function hasAxe({ unarmedSteps }: Player): boolean {
  return unarmedSteps === 0;
}

function startCleave(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;
  const { stride, seconds } = CLEAVES[combo];
  const { heading, meters } = stepIntoSwing(player, command, foes, { stride, bestGap: BEST_GAP });

  return {
    ...player,
    heading,
    action: { kind: "cleave", steps: 0, combo, meters },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(seconds + COMBO_SECONDS) },
  };
}

function startAxeThrow(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "axeThrow", steps: 0 },
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", AXE_THROW.wait) },
    unarmedSteps: UNARMED_STEPS,
  };
}

/** How far a pounce goes to land beside a place. */
export function pounceMeters(from: GroundPoint, target: GroundPoint): number {
  return Math.max(metersBetween(from, target) - BAT_POUNCE.shortOf, 0);
}

function startBatPounce(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, BAT_POUNCE.farthest);
  const meters = pounceMeters(player, target);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "batPounce", steps: 0, from: { x: player.x, z: player.z }, meters },
    waits: { ...player.waits, dash: waitSteps(player, "dash", BAT_POUNCE.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(BAT_POUNCE.landsAt)),
  };
}

function startBatCall(player: Player): Player {
  return {
    ...player,
    action: { kind: "batCall", steps: 0 },
    waits: { ...player.waits, parry: waitSteps(player, "parry", BAT_CALL.wait) },
  };
}

function startNightfall(player: Player): Player {
  return {
    ...player,
    action: { kind: "nightfall", steps: 0 },
    waits: { ...player.waits, parry: 0 }, // the bats answer the night at once
    safeSteps: Math.max(player.safeSteps, stepsIn(NIGHTFALL.seconds)),
    power: 0,
  };
}

/** What the bat axe does behind each button, in this order when somebody asks for many things at once. */
export const AXE_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startBatCall,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && hasAxe(player) && canCut(player.action),
    start: startNightfall,
  },
  {
    want: "whirlwind",
    isReady: (player) => player.waits.whirlwind === 0 && hasAxe(player) && canCut(player.action),
    start: startAxeThrow,
  },
  {
    want: "dash",
    isReady: (player) => player.waits.dash === 0 && hasAxe(player) && canCut(player.action),
    start: startBatPounce,
  },
  {
    want: "swing",
    isReady: (player) => hasAxe(player) && canSwing(player.action),
    start: startCleave,
  },
];
