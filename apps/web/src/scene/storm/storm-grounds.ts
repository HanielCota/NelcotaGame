import type { Group } from "three";

import type { ShownPerson } from "../characters/people";
import type { DaggerModel } from "../characters/weapons/dagger";
import { NamedPool } from "../drawing/pool";
import { BODY_METERS, sizeOf } from "../enemies/enemy-looks";
import type { ShownFight } from "../shown-fight";
import { createFloatingDaggers } from "./form/floating-daggers";
import { createFallingDaggers } from "./judgement/falling-daggers";
import { createStormCage } from "./marks/storm-cage";
import { createStormMarks, marksOf } from "./marks/storm-marks";

/** How high the straw of a dummy goes. */
const DUMMY_METERS = 1.75;

/** What the runner of the storm has around him: the marks, the cages and the daggers of his last blow. */
export function createStormGrounds(
  parent: Group,
  dagger: DaggerModel,
  me: string,
): (
  fight: Pick<ShownFight, "player" | "friends" | "enemies">,
  pointed: number | null,
  seconds: number,
) => void {
  const showMarks = createStormMarks(parent, dagger);
  const cages = new NamedPool(parent, createStormCage);
  const orbits = new NamedPool(parent, () => createFloatingDaggers(dagger));
  const judgements = new NamedPool(parent, () => createFallingDaggers(dagger));

  return ({ player, friends, enemies }, pointed, seconds) => {
    const runners: ShownPerson[] = [{ ...player, id: me }, ...friends].filter(
      ({ hero }) => hero === "stormRunner",
    );
    const topOf = (foe: string): number => {
      const enemy = enemies.find(({ id }) => id === foe);

      return enemy === undefined ? DUMMY_METERS : enemy.height + BODY_METERS * sizeOf(enemy.kind);
    };

    showMarks(marksOf(runners, { me, pointed, topOf }), seconds);
    cages.show(
      runners.flatMap(({ id, storm }) => {
        const cage = storm?.cage ?? null;

        return cage === null ? [] : [{ id, cage }];
      }),
      (drawing, { cage }) => {
        drawing.show(cage, seconds);
      },
    );
    orbits.show(runners, (drawing, runner) => {
      drawing.show(runner, seconds);
    });
    judgements.show(
      runners.flatMap(({ id, action, actionSeconds }) =>
        action.kind === "judgement"
          ? [{ id, judgement: { target: action.target, seconds: actionSeconds } }]
          : [],
      ),
      (drawing, { judgement }) => {
        drawing.show(judgement);
      },
    );
  };
}
