import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimPlace, aimShot, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { LEAP_SHOT, QUICK_SHOTS, RAIN_SHOT, shotTimingOf, SUN_SHOT } from "./bow-skills";

export function startShot(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;
  const isQuick = player.quickSteps > 0;
  const { seconds } = shotTimingOf(combo, isQuick);

  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "shot", steps: 0, combo, isQuick },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(seconds + COMBO_SECONDS) },
  };
}

export function startArrowRain(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, RAIN_SHOT.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "arrowRain", steps: 0, target },
    waits: { ...player.waits, whirlwind: stepsIn(RAIN_SHOT.wait) },
  };
}

function startLeapShot(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "leapShot", steps: 0 },
    waits: { ...player.waits, dash: stepsIn(LEAP_SHOT.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(LEAP_SHOT.safeSeconds)),
  };
}

/** The arrow with the whole power. Each bow has its own. */
export function startSunShot(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "sunShot", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(SUN_SHOT.seconds)),
    power: 0,
  };
}

function startQuickShots(player: Player): Player {
  return {
    ...player,
    action: { kind: "quickShots", steps: 0 },
    waits: { ...player.waits, parry: stepsIn(QUICK_SHOTS.wait) },
    quickSteps: stepsIn(QUICK_SHOTS.lasts),
  };
}

/** What the bow does behind each button, in this order when somebody asks for many things at once. */
export const BOW_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startQuickShots,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startSunShot,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startArrowRain,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startLeapShot,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startShot },
];
