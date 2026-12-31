import { type GroundPoint, type Phase } from "@nelcota/game";
import { Group } from "three";

import { BURSTS } from "../effects/burst-kinds";
import type { Bursts } from "../effects/bursts";
import { CATS, createTroupe } from "../pets/troupe";
import { colorOfChestnut, createChestnut } from "./chestnut";
import { createHollowTrunk } from "./hollow-trunk";
import {
  birdOfPassage,
  catOfPassage,
  chestnutOfPassage,
  laughOfPassage,
  PASSAGE,
  type Passage,
  passageOf,
  trunkSpot,
} from "./passage-path";

export interface ShownPassage {
  readonly phase: Phase;
  /** Since the last boss of the phase fell. Null before that, and in the last phase. */
  readonly seconds: number | null;
  readonly fallen: GroundPoint;
  readonly eyes: GroundPoint;
}

export interface PassageView {
  readonly object: Group;
  show: (passage: ShownPassage) => void;
}

/** It shines more when the day passes than in the hands of anybody. */
function lightAt(seconds: number, passage: Passage): number {
  const pulse = Math.sin(seconds * 5) * 0.12;

  return passage === "stays" ? 1.15 + pulse : 0.85 + pulse;
}

/** Between two phases: the chestnut that the big boss left, and who takes it to the next map. */
export function createPassageView(bursts: Bursts): PassageView {
  const object = new Group();
  const chestnut = createChestnut();
  const trunk = createHollowTrunk();
  const troupe = createTroupe();
  let before = 0;

  object.add(chestnut.object, trunk.object, troupe.object);

  return {
    object,
    show({ phase, seconds, fallen, eyes }) {
      object.visible = seconds !== null;

      if (seconds === null) {
        before = 0;

        return;
      }

      const passage = passageOf(phase);
      const step = chestnutOfPassage(seconds, { fallen, passage, eyes });

      if (before < PASSAGE.hops && seconds >= PASSAGE.hops) {
        chestnut.dye(colorOfChestnut(phase - 1));
        bursts.throw(BURSTS.gift, { ...fallen, y: 1 });
      }

      if (passage === "hides" && before < PASSAGE.trunkRises && seconds >= PASSAGE.trunkRises) {
        bursts.throw(BURSTS.startDust, { ...trunkSpot(fallen), y: 0.3 });
      }

      before = seconds;
      chestnut.show(step, lightAt(seconds, passage), seconds);
      trunk.show(passage === "hides" ? trunkSpot(fallen) : null, seconds);
      troupe.showBird(birdOfPassage(seconds, fallen, passage), seconds, laughOfPassage(seconds));

      for (const index of CATS.keys()) {
        const { place, leap } = catOfPassage(index, { seconds, fallen, passage });

        troupe.showCat(index, place, { time: seconds, leap });
      }
    },
  };
}
