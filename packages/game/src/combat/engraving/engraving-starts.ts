import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing, FREE, isPast } from "../action";
import { aimFoe, aimPlace, aimShot, aimSwing, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import { GOUGE_CUT, JAGUAR_CALL, OX_RIDE, PAGE_FOLD, PEACOCK_CALL } from "./engraving-skills";
import { isFalcon } from "./gouge-cut";
import { isFlat } from "./page-fold";
import { rideHeading } from "./ride";

/** The cuts turn to who is close, and the falcon to who is far. */
export function aimGouge(
  player: Player,
  combo: Player["combo"]["next"],
  command: Command,
  foes: readonly Foe[],
): number {
  return isFalcon({ combo })
    ? aimShot(player, command, foes)
    : aimSwing(player, command, foes).heading;
}

function startCut(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;

  return {
    ...player,
    heading: aimGouge(player, combo, command, foes),
    action: { kind: "gougeCut", steps: 0, combo },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(GOUGE_CUT.seconds + COMBO_SECONDS) },
  };
}

function startJaguar(player: Player, command: Command, foes: readonly Foe[]): Player {
  const foe = aimFoe(player, command, foes, JAGUAR_CALL.sight);
  const target =
    foe === undefined
      ? aimPlace(player, command, foes, JAGUAR_CALL.farthest)
      : { x: foe.x, z: foe.z };

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "jaguarCall", steps: 0, target, foe: foe?.id ?? null },
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", JAGUAR_CALL.wait) },
  };
}

function startRide(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: rideHeading(player, command, foes),
    action: { kind: "oxRide", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(OX_RIDE.risesFor)),
    waits: { ...player.waits, dash: waitSteps(player, "dash", OX_RIDE.wait) },
  };
}

function jumpOff(player: Player): Player {
  return { ...player, action: FREE };
}

function startFold(player: Player): Player {
  return {
    ...player,
    action: { kind: "pageFold", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(PAGE_FOLD.flatFor + PAGE_FOLD.cutsAfter)),
    waits: { ...player.waits, parry: waitSteps(player, "parry", PAGE_FOLD.wait) },
  };
}

function comeOut(player: Player): Player {
  return {
    ...player,
    action: { kind: "pageFold", steps: stepsIn(PAGE_FOLD.flatFor) },
    safeSteps: stepsIn(PAGE_FOLD.cutsAfter),
  };
}

function startPeacock(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, PEACOCK_CALL.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "peacockCall", steps: 0, target },
    safeSteps: Math.max(player.safeSteps, stepsIn(PEACOCK_CALL.seconds)),
    power: 0,
  };
}

/** What the gouge does behind each button, in this order when somebody asks for many things at once. */
export const ENGRAVING_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startFold,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startPeacock,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startJaguar,
  },
  {
    want: "dash",
    isFree: true,
    isReady: ({ action }) => action.kind === "oxRide" && isPast(action, OX_RIDE.readyAt),
    start: jumpOff,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startRide,
  },
  {
    want: "swing",
    isReady: (player) =>
      isFlat(player) && player.action.kind !== "free" && isPast(player.action, PAGE_FOLD.readyAt),
    start: comeOut,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startCut },
];
