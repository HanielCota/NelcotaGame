import { altarOf, type GroundPoint, metersBetween } from "@nelcota/game";

import type { Rescue } from "../hud/rebirth/rebirth-text";
import type { ShownMatch } from "./match/shown-match";

type Look = Pick<ShownMatch["player"], "action">;

/** What tells who needs help. */
export interface Falls extends Pick<ShownMatch, "phase" | "hope"> {
  readonly player: GroundPoint & Look;
  readonly friends: readonly (Look & Pick<ShownMatch["friends"][number], "nickname">)[];
}

function isDown({ action }: Look): boolean {
  return action.kind === "fallen";
}

/** The bosses wait with their wounds while this is true. */
export function isSomebodyDown({
  player,
  friends,
}: {
  readonly player: Look;
  readonly friends: readonly Look[];
}): boolean {
  return isDown(player) || friends.some(isDown);
}

/** Where who fell comes back. Null when nobody waits for it, or nobody can help. */
export function findAltar(match: Falls): GroundPoint | null {
  const { phase, hope, friends } = match;
  const isHelpful = friends.length > 0 && hope.rebirthsLeft > 0 && !hope.isLost;

  return isHelpful && isSomebodyDown(match) ? altarOf(phase) : null;
}

/** What who stands can do for the others. Null when nobody needs it. */
export function findRescue(match: Falls): Rescue | null {
  const { phase, hope, player, friends } = match;
  const altar = findAltar(match);

  if (altar === null || isDown(player)) {
    return null;
  }

  return {
    phase,
    names: friends.filter(isDown).map(({ nickname }) => nickname),
    meters: metersBetween(player, altar),
    vigilSteps: hope.vigilSteps,
  };
}
