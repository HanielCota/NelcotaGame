import {
  canRise,
  findLying,
  type GroundPoint,
  hearthOf,
  metersBetween,
  nextPhase,
  REBIRTH,
} from "@nelcota/game";

import type { FallStage, Rescue } from "../hud/rebirth/rebirth-text";
import { ME, type ShownMatch } from "./match/shown-match";

type Body = GroundPoint & Pick<ShownMatch["player"], "action">;

/** What tells who needs help. */
export interface Falls extends Pick<ShownMatch, "phase" | "hope"> {
  readonly player: Body;
  readonly friends: readonly (Body & Pick<ShownMatch["friends"][number], "id" | "nickname">)[];
}

interface Help {
  /** The one on the ground beside the fire. Null while the cats still bring everybody. */
  readonly who: string | null;
  readonly place: GroundPoint;
}

function isDown({ action }: Body): boolean {
  return action.kind === "fallen";
}

function lyingIn({ phase, hope, player, friends }: Falls): [id: string, body: Body][] {
  const everybody = new Map<string, Body>([[ME, player]]);

  for (const friend of friends) {
    everybody.set(friend.id, friend);
  }

  return findLying(everybody, hearthOf(phase), hope.haul);
}

/** Who a friend should help, from where this person is. Null when nobody waits, or nobody can help. */
function findHelp(match: Falls): Help | null {
  const { phase, hope, player, friends } = match;
  const isHelpful = friends.length > 0 && hope.rebirthsLeft > 0 && !hope.isLost;

  if (!isHelpful || ![player, ...friends].some(isDown)) {
    return null;
  }

  const lying = lyingIn(match);
  // The match helps who fell first when somebody is beside two.
  const beside = lying.find(([, body]) => metersBetween(body, player) <= REBIRTH.reach);
  const [closest] = lying.toSorted(
    ([, one], [, other]) => metersBetween(one, player) - metersBetween(other, player),
  );
  const [who, body] = beside ?? closest ?? [null, hearthOf(phase)];

  return { who, place: { x: body.x, z: body.z } };
}

/** Where who fell stands again, for the map and the arrow. */
export function findRescuePlace(match: Falls): GroundPoint | null {
  return findHelp(match)?.place ?? null;
}

/** What who stands can do for the others. Null when nobody needs it. */
export function findRescue(match: Falls): Rescue | null {
  const { hope, player, friends } = match;
  const help = findHelp(match);

  if (help === null || isDown(player)) {
    return null;
  }

  return {
    ...(nextPhase(match.phase) === null ? { inFinale: true } : {}),
    names: friends.filter(isDown).map(({ nickname }) => nickname),
    lying: friends.find(({ id }) => id === help.who)?.nickname ?? null,
    meters: metersBetween(player, help.place),
    vigilSteps: hope.vigil !== null && hope.vigil.who === help.who ? hope.vigil.steps : 0,
  };
}

/** What happens now with the person of this page. Null while they stand, or still fall. */
export function findFallStage(match: Falls): FallStage | null {
  const { hope, player } = match;

  if (!canRise(player)) {
    return null;
  }

  if (hope.vigil?.who === ME) {
    return "helped";
  }

  if (lyingIn(match).some(([id]) => id === ME)) {
    return "lying";
  }

  return hope.haul?.who === ME ? "taken" : "waiting";
}
