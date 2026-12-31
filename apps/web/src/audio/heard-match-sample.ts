import { createMatch, PLACES } from "@nelcota/game";

import type { HeardMatch } from "./cue";

/** For the tests: somebody alone and still at the ranch, in the first phase. */
export function createHeardMatch(changed: Partial<HeardMatch> = {}): HeardMatch {
  const { enemies } = createMatch().readSurroundings();

  return {
    player: {
      ...PLACES.ranch,
      hero: "swordswoman",
      speed: 0,
      action: { kind: "free" },
      actionSeconds: 0,
    },
    friends: [],
    enemies,
    events: [],
    phase: 1,
    defeatedBosses: [],
    finale: null,
    ...changed,
  };
}

/** The name of one enemy of this kind in the match. */
export function nameOf({ enemies }: HeardMatch, kind: string): string {
  const enemy = enemies.find((one) => one.kind === kind);

  if (enemy === undefined) {
    throw new Error(`The match has no ${kind}.`);
  }

  return enemy.id;
}
