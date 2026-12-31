import { METEOR_CALL } from "@nelcota/game";
import type { Group } from "three";

import { Pool } from "../drawing/pool";
import type { ShownFight } from "../shown-fight";
import { createHearthMaker } from "./hearth-fire";
import { createLavaMeteorMaker, type ShownMeteor } from "./lava/lava-meteor";

/** The rock of a match that runs far from this page arrives a little after the gesture. */
const LATE_SECONDS = 0.4;

/** The marks of the meteors, also of the ones that were not called yet, from the first gesture. */
export function meteorsOf(
  { player, friends, lavaMeteors }: Pick<ShownFight, "player" | "friends" | "lavaMeteors">,
  me: string,
): ShownMeteor[] {
  const called = lavaMeteors.map((meteor) => ({ ...meteor, gestureSeconds: Infinity }));
  // The lava of the one before may still be there, so only a young one is the answer to this gesture.
  const isAnswered = (id: string): boolean =>
    called.some(({ owner, seconds }) => owner === id && seconds <= METEOR_CALL.seconds);

  return [
    ...called,
    ...[{ ...player, id: me }, ...friends].flatMap(({ id, action, actionSeconds }) =>
      action.kind === "meteorCall" &&
      actionSeconds <= METEOR_CALL.callsAt + LATE_SECONDS &&
      !isAnswered(id)
        ? [{ ...action.target, gestureSeconds: actionSeconds, seconds: 0 }]
        : [],
    ),
  ];
}

/** What the bonfire mage leaves on the ground: the hearths, and the rocks with their lava. */
export function createBonfireGrounds(parent: Group, me: string): (fight: ShownFight) => void {
  const hearths = new Pool(parent, createHearthMaker());
  const meteors = new Pool(parent, createLavaMeteorMaker());

  return (fight) => {
    hearths.show(fight.hearths, (drawing, hearth) => {
      drawing.show(hearth);
    });
    meteors.show(meteorsOf(fight, me), (drawing, meteor) => {
      drawing.show(meteor);
    });
  };
}
