import { spyOn } from "bun:test";

import { Fight } from "../packages/game/src/fight";
import type { PlaceName } from "../packages/game/src/map/places";

interface WatchedFights extends Disposable {
  /** Puts somebody of the last match in another place, where they would take long to walk to. */
  moveTo: (id: string, place: PlaceName) => void;
}

/** Follows the matches that begin from now on. */
export function watchFights(): WatchedFights {
  const entrances = spyOn(Fight.prototype, "enter");

  return {
    moveTo(id, place) {
      const fight = entrances.mock.contexts.at(-1);

      if (!(fight instanceof Fight)) {
        throw new Error("Nobody entered a match.");
      }

      const player = fight.players.get(id);

      if (player === undefined) {
        throw new Error(`Nobody in the match has the id "${id}".`);
      }

      fight.place(id, fight.arrive(id, place, player));
    },
    [Symbol.dispose]() {
      entrances.mockRestore();
    },
  };
}
