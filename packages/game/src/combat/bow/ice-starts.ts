import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimShot } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, ROLL } from "../moves";
import { startArrowRain, startShot, startSunShot } from "./bow-starts";
import { FROST_LEAP, ICE_RAIN_WAIT, ICE_VOLLEY } from "./ice-skills";

function startIceVolley(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "iceVolley", steps: 0 },
    waits: { ...player.waits, dash: stepsIn(ICE_VOLLEY.wait) },
  };
}

function startIceRain(player: Player, command: Command, foes: readonly Foe[]): Player {
  const started = startArrowRain(player, command, foes);

  return { ...started, waits: { ...started.waits, whirlwind: stepsIn(ICE_RAIN_WAIT) } };
}

function startFrostLeap(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "frostLeap", steps: 0 },
    waits: { ...player.waits, parry: stepsIn(FROST_LEAP.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(FROST_LEAP.safeSeconds)),
  };
}

/** What the bow of ice does behind each button, in this order when somebody asks for many things at once. */
export const ICE_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startFrostLeap,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startSunShot,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startIceRain,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startIceVolley,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startShot },
];
