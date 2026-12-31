import { createMatch, placePlayer, PLACES } from "@nelcota/game";

import { type ShownMatch, worldBetween } from "./shown-match";

/** The meadow without a fight, with one person at the ranch. It prepares the scene for the next match. */
export function createStillMatch(): ShownMatch {
  const start = createMatch().readSurroundings();
  const still = { ...start, enemies: [], friends: [] };

  return {
    ...worldBetween({ before: still, after: still, share: 1, lag: 0 }),
    player: { ...placePlayer(PLACES.ranch), actionSeconds: 0, ailmentSeconds: 0 },
    events: [],
  };
}
