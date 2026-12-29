import { clamp } from "../geometry/blend";
import type { Command, Want } from "../players/command";
import { hasFullPower, type Player } from "../players/player";
import { stepsIn } from "../time";
import { canCut, canSwing } from "./action";
import {
  aimGuard,
  aimSkill,
  aimSkySword,
  aimSwing,
  headingTowards,
  walkHeading,
} from "./aiming/aim";
import type { Foe } from "./foe";
import {
  COMBO_SECONDS,
  type ComboStep,
  DASH,
  DODGE,
  PARRY,
  SKY_SWORD,
  SWINGS,
  WHIRLWIND,
} from "./skills";

/** Where a swing wants the skin of its target: far enough for the whole blade. */
const BEST_GAP = 1;

/** The step of a swing grows this much, at most, to reach somebody. */
const EXTRA_STRIDE = 1.1;

/** The step of a swing grows this much, at most, when the person walks to where it cuts. */
const WALKING_STRIDE = 0.6;

const NEXT_SWING: Record<ComboStep, ComboStep> = { 0: 1, 1: 2, 2: 0 };
const LAST_SWING: ComboStep = 2;

type Start = (player: Player, command: Command, foes: readonly Foe[]) => Player;

function startDodge(player: Player, command: Command): Player {
  return {
    ...player,
    heading: walkHeading(command) ?? player.heading,
    action: { kind: "dodge", steps: 0 },
    waits: { ...player.waits, dodge: stepsIn(DODGE.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(DODGE.seconds)),
  };
}

/** Meters that the walk adds to a swing. Walking to the side or away adds nothing. */
function walkingStride(command: Command, heading: number): number {
  const { x, z } = command.walk;

  return WALKING_STRIDE * Math.max(x * Math.sin(heading) + z * Math.cos(heading), 0);
}

function startSwing(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;
  const { stride, seconds } = SWINGS[combo];
  const { heading, gap } = aimSwing(player, command, foes);
  const meters =
    gap === null
      ? stride + walkingStride(command, heading)
      : clamp(gap - BEST_GAP, 0, stride + EXTRA_STRIDE);

  return {
    ...player,
    heading,
    action: { kind: "swing", steps: 0, combo, meters },
    combo: { next: NEXT_SWING[combo], steps: stepsIn(seconds + COMBO_SECONDS) },
  };
}

function startWhirlwind(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "whirlwind", steps: 0 },
    waits: { ...player.waits, whirlwind: stepsIn(WHIRLWIND.wait) },
  };
}

function startDash(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "dash", steps: 0, from: { x: player.x, z: player.z } },
    waits: { ...player.waits, dash: stepsIn(DASH.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(DASH.landsAt)),
    // The swing that comes right after a dash is already the strongest one.
    combo: { next: LAST_SWING, steps: stepsIn(DASH.seconds + COMBO_SECONDS) },
  };
}

function startSkySword(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimSkySword(player, command, foes);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "skySword", steps: 0, target },
    safeSteps: Math.max(player.safeSteps, stepsIn(SKY_SWORD.seconds)),
    power: 0,
  };
}

function startParry(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimGuard(player, command, foes),
    action: { kind: "parry", steps: 0 },
    waits: { ...player.waits, parry: stepsIn(PARRY.wait) },
  };
}

interface Move {
  readonly want: Want;
  readonly isReady: (player: Player) => boolean;
  readonly start: Start;
}

/** In this order when somebody asks for many things at once. */
const MOVES: readonly Move[] = [
  {
    want: "dodge",
    isReady: ({ action, waits }) => waits.dodge === 0 && canCut(action),
    start: startDodge,
  },
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startParry,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startSkySword,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startWhirlwind,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startDash,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startSwing },
];

/** The player at the beginning of what they asked for, or as they were when nothing can start. */
export function startMove(player: Player, command: Command, foes: readonly Foe[]): Player {
  const move = MOVES.find(({ want, isReady }) => command.wants.includes(want) && isReady(player));

  return move === undefined ? player : move.start(player, command, foes);
}
