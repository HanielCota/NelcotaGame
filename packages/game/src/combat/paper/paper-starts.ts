import type { GroundPoint } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimFoe, aimPlace, aimShot, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import type { PaperAction } from "./paper-action";
import {
  BOMB_THROW,
  BUTTERFLY_CALL,
  CLONE_CALL,
  OCEAN_CALL,
  SHEET_DANCE,
  STAR_THROW,
  WHITE_BURIAL,
} from "./paper-skills";
import { nearestFoe } from "./sheets/burst";
import { PAPER_OCEAN } from "./sheets/ocean";

function throwStars(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;

  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "starThrow", steps: 0, combo },
    combo: {
      next: NEXT_IN_COMBO[combo],
      steps: stepsIn(STAR_THROW.seconds[combo] + COMBO_SECONDS),
    },
  };
}

/** He looks to where his sheets go. */
function send(
  player: Player,
  action: Extract<PaperAction, { target: unknown }>,
  waits: Partial<Player["waits"]>,
): Player {
  return {
    ...player,
    heading: headingTowards(player, action.target) ?? player.heading,
    action,
    waits: { ...player.waits, ...waits },
  };
}

/** Who he points at. With nobody there, only the place. */
function findTarget(
  player: Player,
  command: Command,
  foes: readonly Foe[],
  { sight, farthest }: { sight: number; farthest: number },
): { readonly target: GroundPoint; readonly foe: string | null } {
  const foe = aimFoe(player, command, foes, sight);

  return foe === undefined
    ? { target: aimPlace(player, command, foes, farthest), foe: null }
    : { target: { x: foe.x, z: foe.z }, foe: foe.id };
}

function callButterflies(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, BUTTERFLY_CALL.sight);

  return send(
    player,
    { kind: "butterflyCall", steps: 0, target },
    { whirlwind: waitSteps(player, "whirlwind", BUTTERFLY_CALL.wait) },
  );
}

function bury(player: Player, command: Command, foes: readonly Foe[]): Player {
  return send(
    player,
    { kind: "whiteBurial", steps: 0, ...findTarget(player, command, foes, WHITE_BURIAL) },
    { dash: waitSteps(player, "dash", WHITE_BURIAL.wait) },
  );
}

function callClones(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, BUTTERFLY_CALL.sight);

  return send(
    player,
    { kind: "cloneCall", steps: 0, target },
    { clones: waitSteps(player, "whirlwind", CLONE_CALL.wait) },
  );
}

/** Who points beside somebody wants it on the ground there, and not on them. */
function throwBomb(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { farthest, sticksWithin } = BOMB_THROW;
  const isPointing = command.target !== null && command.lockedOn === null;
  const pointed = nearestFoe(command.target ?? player, foes, sticksWithin);
  const near = pointed === undefined ? [] : [pointed];
  const found = findTarget(player, command, isPointing ? near : foes, {
    sight: farthest,
    farthest,
  });

  return send(player, { kind: "bombThrow", steps: 0, ...found }, {});
}

function detonate(player: Player): Player {
  return { ...player, action: { kind: "detonation", steps: 0 } };
}

function dance(player: Player): Player {
  return {
    ...player,
    action: { kind: "sheetDance", steps: 0 },
    waits: { ...player.waits, parry: waitSteps(player, "parry", SHEET_DANCE.wait) },
  };
}

function callOcean(player: Player): Player {
  const { paper } = player;

  return {
    ...player,
    action: { kind: "oceanCall", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(OCEAN_CALL.seconds)),
    power: 0,
    paper:
      paper === null
        ? null
        : { ...paper, oceanSteps: stepsIn(OCEAN_CALL.opensAt + PAPER_OCEAN.closesAt) },
  };
}

/** What the paper does behind each button, in this order when somebody asks for many things at once. */
export const PAPER_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: dance,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: callOcean,
  },
  { want: "form", isReady: ({ action }) => canCut(action), start: detonate },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: callButterflies,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: bury,
  },
  {
    want: "clones",
    isReady: ({ action, waits }) => waits.clones === 0 && canCut(action),
    start: callClones,
  },
  {
    want: "bomb",
    // Each sheet takes its whole time, or a fast finger would throw all of them at once.
    isReady: ({ action }) => action.kind !== "bombThrow" && canCut(action),
    start: throwBomb,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: throwStars },
];
