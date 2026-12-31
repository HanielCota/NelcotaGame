import { spyOn } from "bun:test";

import { bossesOf, ROSTERS } from "../packages/game/src/enemies/bosses";
import { Fight } from "../packages/game/src/fight";
import type { PlaceName } from "../packages/game/src/map/places";
import type { Phase } from "../packages/game/src/phase";
import { PhaseProgress } from "../packages/game/src/phase-progress";
import type { Player } from "../packages/game/src/players/player";

interface WatchedFights extends Disposable {
  /** Puts somebody of the last match in another place, where they would take long to walk to. */
  moveTo: (id: string, place: PlaceName) => void;
  moveEverybodyTo: (place: PlaceName) => void;
  /** Ends another phase in the place of this one. The next one begins after its rest. */
  endAnother: (phase: Phase) => void;
  /** Takes the whole health of somebody. */
  fell: (id: string) => void;
  /** Takes the four mini bosses down and frees their trees, so only the ritual is missing. */
  freeTrees: () => void;
  /** Takes the bosses of the phase of the last match down, which would take a whole fight. */
  endPhase: () => void;
}

function findPlayer(fight: Fight, id: string): Player {
  const player = fight.players.get(id);

  if (player === undefined) {
    throw new Error(`Nobody in the match has the id "${id}".`);
  }

  return player;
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
    freeTrees() {
      const { progress, ritual } = findFight();

      progress.defeatedBosses = [...ROSTERS[progress.phase].minis];
      ritual.trees.now = ritual.trees.now.map(({ boss }) => ({ boss, bark: 0 }));
    },
    fell(id) {
      const fight = findFight();

      fight.place(id, {
        ...findPlayer(fight, id),
        health: 0,
        action: { kind: "fallen", steps: 0 },
      });
    },
    moveTo(id, place) {
      const fight = findFight();

      fight.place(id, fight.arrive(id, place, findPlayer(fight, id)));
    },
    [Symbol.dispose]() {
      entrances.mockRestore();
    },
  };
}
