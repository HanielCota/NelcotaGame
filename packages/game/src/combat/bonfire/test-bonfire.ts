import type { Enemy } from "../../enemies/enemy";
import { Horde } from "../../enemies/horde";
import { Fight } from "../../fight";
import type { MatchEvent } from "../../match-event";
import { NO_KIT, placePlayer, type Player, POWER_TO_FILL } from "../../players/player";
import { type EventOf, HERE } from "../eclipse/test-mage";

export const FULL = { power: POWER_TO_FILL.bonfireMage };

/** Ana is the bonfire mage, looking to the south, and the friends stand where each test says. */
export function gather(
  enemies: readonly Enemy[],
  mage: Partial<Player> = {},
  friends: Readonly<Record<string, Partial<Player>>> = {},
): Fight {
  const fight = new Fight(1, new Horde(enemies));

  for (const [id, more] of Object.entries({ ...friends })) {
    fight.enter(id, "ranch", { hero: "swordswoman", ...NO_KIT });
    fight.place(id, { ...placePlayer(HERE), ...more });
  }

  fight.enter("ana", "ranch", { hero: "bonfireMage", ...NO_KIT });
  fight.place("ana", { ...placePlayer(HERE, { hero: "bonfireMage" }), ...mage });

  return fight;
}

export function personOf(fight: Fight, id: string): Player {
  const player = fight.players.get(id);

  if (player === undefined) {
    throw new Error(`"${id}" is not in the fight.`);
  }

  return player;
}

export function eventsOf<Kind extends MatchEvent["kind"]>(
  events: readonly MatchEvent[],
  kind: Kind,
): EventOf<Kind>[] {
  return events.filter((event): event is EventOf<Kind> => event.kind === kind);
}
