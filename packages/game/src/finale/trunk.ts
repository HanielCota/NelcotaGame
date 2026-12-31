import { pushFromFoes } from "../combat/foe";
import { BODY_RADIUS, moveBody } from "../movement/body";
import type { Player } from "../players/player";
import { FINALE, type Finale, FINALE_ALTAR } from "./finale";

const TRUNK = { id: "tree", ...FINALE_ALTAR, radius: FINALE.trunkRadius } as const;

/** Nobody stands inside the tree that has just grown. The map never changes, so this is not a wall of it. */
export function keepOffTrunk(players: Map<string, Player>, finale: Finale | null): void {
  if (finale?.stage !== "bloom") {
    return;
  }

  for (const [id, player] of players) {
    const spot = moveBody(player, pushFromFoes(player, BODY_RADIUS, [TRUNK]));

    players.set(id, { ...player, ...spot });
  }
}
