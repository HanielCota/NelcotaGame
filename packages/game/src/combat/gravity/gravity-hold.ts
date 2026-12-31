import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { isFallen } from "../../players/vitals/health";
import { type Action, FREE, isPast } from "../action";
import { aimPlace } from "../aiming/aim";
import { followLock } from "../aiming/lock";
import type { Foe } from "../foe";
import { COLLAPSE } from "./gravity-skills";
import { startThrow } from "./gravity-starts";
import { isTiring, stepCarried } from "./hold/carried";

/** Everybody goes where he points, until he closes the hand. */
function stepCollapsing(
  player: Player,
  action: Extract<Action, { kind: "collapse" }>,
  asked: Command,
  foes: readonly Foe[],
): Player {
  const target = aimPlace(player, followLock(asked, foes), foes, COLLAPSE.farthest);
  const isAsked = asked.wants.includes("swing") && isPast(action, COLLAPSE.readyAt);
  const isClosing = isAsked || isPast(action, COLLAPSE.closesAt);

  return {
    ...player,
    action: isClosing ? { kind: "crush", steps: 0, target } : { ...action, target },
  };
}

/** With the hand empty, the wand stops following what floated. */
function emptyHand(player: Player): Player {
  return {
    ...player,
    carried: null,
    action: player.action.kind === "levitation" ? FREE : player.action,
  };
}

/** What he still decides after a move of the gravity started: where everything floats, and until when. */
export function stepHold(player: Player, asked: Command, foes: readonly Foe[]): Player {
  const { action, carried } = player;

  if (action.kind === "collapse") {
    return stepCollapsing(player, action, asked, foes);
  }

  if (carried === null) {
    return action.kind === "levitation" ? emptyHand(player) : player;
  }

  const foe = foes.find(({ id }) => id === carried.foe);

  // A friend may defeat who was floating.
  if (isFallen(player) || (carried.foe !== null && foe === undefined)) {
    return emptyHand(player);
  }

  // Who floats goes after the pointer, and not after itself.
  const others = foes.filter((other) => other !== foe);
  const command = followLock(asked, others);

  if (action.kind === "levitation" && isTiring(carried, foe)) {
    return startThrow(player, command, foes);
  }

  const next = stepCarried(carried, player, command, foe);

  return {
    ...player,
    carried: next,
    // Whatever he did meanwhile is over, and the wand goes back to what floats.
    action: action.kind === "free" ? { kind: "levitation", steps: next.steps } : action,
  };
}
