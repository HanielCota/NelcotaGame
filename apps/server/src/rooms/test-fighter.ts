import { type Command, headingTo, isInReach, metersBetween, STANDING } from "@nelcota/game";
import type { MatchState } from "@nelcota/protocol";

import type { TestPage } from "../test-page";

/** What a page says when it sees the match without any delay. */
export const NOW = Number.MAX_SAFE_INTEGER;

/** For the tests: walks to the closest enemy and strikes it, as somebody without any plan. */
export function fight({ player, enemies }: MatchState): Command {
  const [foe] = enemies
    .filter(isInReach)
    .toSorted((one, other) => metersBetween(player, one) - metersBetween(player, other));

  if (player.action.kind === "fallen" || foe === undefined) {
    return { ...STANDING, wants: ["rise"] };
  }

  const heading = headingTo(player, foe);
  const isNear = metersBetween(player, foe) < 1.5;

  return {
    ...STANDING,
    walk: isNear ? { x: 0, z: 0 } : { x: Math.sin(heading), z: Math.cos(heading) },
    target: { x: foe.x, z: foe.z },
    wants: isNear ? ["swing"] : [],
  };
}

/** Fights until the page hears about new coins, and gives how many there are. */
export async function winCoins(page: TestPage): Promise<number> {
  let isOver = false;
  const news = page.next("coins").finally(() => {
    isOver = true;
  });

  while (!isOver) {
    // Each command answers to the newest state.
    // eslint-disable-next-line no-await-in-loop -- the reason above
    const { state } = await page.next("state");
    const command = fight(state);

    // eslint-disable-next-line no-await-in-loop -- the reason above
    await page.send({ kind: "play", seen: NOW, commands: [command, { ...command, wants: [] }] });
  }

  return (await news).coins;
}
