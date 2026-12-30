import {
  createMatch,
  type HeroKind,
  type MatchEvent,
  type PlaceName,
  type Player,
  STEP_SECONDS,
} from "@nelcota/game";

import { ME, type PlayedMatch, playerBetween, type World, worldBetween } from "./shown-match";

interface Moment {
  player: Player;
  world: World;
}

/** A match with one person, inside the page. */
export function playLocalMatch(place: PlaceName, hero: HeroKind): PlayedMatch {
  const match = createMatch(1, crypto.getRandomValues(new Uint32Array(1))[0]);
  let waiting = 0;

  function readMoment(): Moment {
    const player = match.findPlayer(ME);

    if (player === undefined) {
      throw new Error("The person of this page left the match.");
    }

    return { player, world: { ...match.readSurroundings(), friends: [] } };
  }

  match.join(ME, place, hero);

  let before = readMoment();
  let after = before;

  return {
    isShared: false,
    travel(destination) {
      match.travel(ME, destination);
      before = readMoment();
      after = before;
    },
    advance(command, seconds) {
      const events: MatchEvent[] = [];

      match.command(ME, command);
      waiting += seconds;

      while (waiting >= STEP_SECONDS) {
        const news = match.step();
        const hasRisen = news.some((event) => event.kind === "rose" && event.who === ME);

        events.push(...news);
        before = after;
        after = readMoment();
        before = hasRisen || after.world.phase !== before.world.phase ? after : before; // or the body would slide over the map
        waiting -= STEP_SECONDS;
      }

      const share = waiting / STEP_SECONDS;
      const between = { share, lag: 1 - share };

      return {
        ...worldBetween({ ...between, before: before.world, after: after.world }),
        player: playerBetween({ ...between, before: before.player, after: after.player }),
        events,
      };
    },
  };
}
