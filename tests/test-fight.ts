import { spyOn } from "bun:test";

import { bossesOf } from "../packages/game/src/enemies/bosses";
import { Fight } from "../packages/game/src/fight";
import type { PlaceName } from "../packages/game/src/map/places";
import type { Phase } from "../packages/game/src/phase";
import { PhaseProgress } from "../packages/game/src/phase-progress";

interface WatchedFights extends Disposable {
  /** Puts somebody of the last match in another place, where they would take long to walk to. */
  moveTo: (id: string, place: PlaceName) => void;
  moveEverybodyTo: (place: PlaceName) => void;
  /** Ends another phase in the place of this one. The next one begins after its rest. */
  endAnother: (phase: Phase) => void;
  /** Takes the bosses of the phase of the last match down, which would take a whole fight. */
  endPhase: () => void;
}

/** Follows the matches that begin from now on. */
export function watchFights(): WatchedFights {
  const entrances = spyOn(Fight.prototype, "enter");

  function findFight(): Fight {
    const fight = entrances.mock.contexts.at(-1);

    if (!(fight instanceof Fight)) {
      throw new Error("Nobody entered a match.");
    }

    return fight;
  }

  return {
    endAnother(phase) {
      const progress = new PhaseProgress(phase);

      progress.defeatedBosses = [...bossesOf(phase)];
      findFight().progress = progress;
    },
    endPhase() {
      const { progress } = findFight();

      progress.defeatedBosses = [...bossesOf(progress.phase)];
    },
    moveEverybodyTo(place) {
      const fight = findFight();

      for (const [id, player] of fight.players) {
        fight.place(id, fight.arrive(id, place, player));
      }
    },
    moveTo(id, place) {
      const fight = findFight();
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
