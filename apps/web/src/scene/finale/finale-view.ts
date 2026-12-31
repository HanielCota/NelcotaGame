import {
  type BossPart,
  CHESTNUT_PHASES,
  countFitted,
  FINALE_ALTAR,
  type GroundPoint,
  LANDS,
  type Phase,
} from "@nelcota/game";
import { Group } from "three";

import { BURSTS } from "../effects/burst-kinds";
import { type Bursts, createBursts } from "../effects/bursts";
import { createSleepingArms } from "../enemies/body/made/caju-bravo";
import { sizeOf } from "../enemies/enemy-looks";
import { laughAt, leapAt } from "../pets/chase";
import { CATS, createTroupe } from "../pets/troupe";
import type { ShownFinale } from "../shown-fight";
import {
  birdAtTree,
  BLOOM,
  catAtTree,
  chestnutInAltar,
  holeAt,
  lightOfHole,
  seedAt,
} from "./altar-path";
import { createAltarStone } from "./altar-stone";
import { type BloomingTree, createBloomingTree } from "./blooming-tree";
import { colorOfChestnut, createChestnut } from "./chestnut";
import { lightHeart } from "./heart-light";
import { createPassageView } from "./passage-view";
import { createTreeLight, type Perch } from "./tree-light";

/** What the chestnuts and the last phase need to know of the match. */
export interface ShownEnding {
  readonly phase: Phase;
  readonly restSeconds: number | null;
  readonly finale: ShownFinale | null;
  readonly part: BossPart;
  /** Where the last boss of the phase is, or fell. */
  readonly last: GroundPoint;
  readonly eyes: GroundPoint;
  /** Where he hangs, while the tree calls him. */
  readonly calling: Perch | null;
}

export interface FinaleView {
  readonly object: Group;
  show: (ending: ShownEnding, seconds: number) => void;
}

/** Everybody takes them for two more roots, until they move. */
function layArms(): Group {
  const arms = createSleepingArms();
  const { cajuBravo: wall = FINALE_ALTAR } = LANDS.heart.bossSpots;

  arms.position.set(wall.x, 0, wall.z);
  arms.scale.setScalar(sizeOf("cajuBravo"));

  return arms;
}

/** Throws pieces around when a chestnut goes in, and when the tree grows. */
function createFinaleBursts(bursts: Bursts): (finale: ShownFinale) => void {
  let before: ShownFinale | null = null;

  return (finale) => {
    const last = before;

    before = finale;

    if (last === null) {
      return;
    }

    const fitted = countFitted(finale);

    if (finale.stage === "altar" && fitted > countFitted(last)) {
      bursts.throw(BURSTS.gift, { ...holeAt(fitted - 1), y: 0.3 });
    }

    const hasGrown = (moment: ShownFinale): boolean =>
      moment.stage === "bloom" && moment.seconds >= BLOOM.grows + 0.8;

    if (hasGrown(finale) && !hasGrown(last)) {
      bursts.throw(BURSTS.manyPetals, { ...FINALE_ALTAR, y: 4 });
      bursts.throw(BURSTS.skyLight, { ...FINALE_ALTAR, y: 2 });
    }
  };
}

function createHeartView(bursts: Bursts, tree: BloomingTree) {
  const stone = createAltarStone();
  const arms = layArms();
  const nuts = CHESTNUT_PHASES.map((_, index) => createChestnut(colorOfChestnut(index)));
  const seed = createChestnut("#ffb45a");
  const troupe = createTroupe();
  const throwPieces = createFinaleBursts(bursts);
  const object = new Group().add(
    stone.object,
    arms,
    ...nuts.map((nut) => nut.object),
    seed.object,
    troupe.object,
    tree.object,
  );

  return {
    object,
    show(finale: ShownFinale) {
      const { stage, seconds } = finale;
      const isBlooming = stage === "bloom";
      const time = isBlooming ? seconds : 0;

      stone.show(finale);
      arms.visible = stage === "altar"; // after that, they are his
      tree.show(isBlooming ? seconds : null);
      seed.show(seedAt(finale), 1, seconds);
      throwPieces(finale);

      for (const [index, nut] of nuts.entries()) {
        nut.show(chestnutInAltar(index, finale), lightOfHole(index, finale), 0.35);
      }

      troupe.showBird(birdAtTree(time), time, laughAt(time));

      for (const [index, name] of CATS.entries()) {
        troupe.showCat(index, catAtTree(time, name), { time, leap: leapAt(time, name) });
      }
    },
  };
}

/** The chestnuts, the way from one phase to the next, and everything of the last one but the fight. */
export async function createFinaleView(): Promise<FinaleView> {
  const bursts = createBursts();
  const passage = createPassageView(bursts);
  const treeLight = createTreeLight();
  const heart = createHeartView(bursts, await createBloomingTree());

  return {
    object: new Group().add(bursts.object, passage.object, treeLight.object, heart.object),
    show({ phase, restSeconds, finale, part, last, eyes, calling }, seconds) {
      const passed = finale === null ? restSeconds : null;

      passage.show({ phase, seconds: passed, fallen: last, eyes });
      heart.object.visible = finale !== null;
      bursts.show(seconds);
      treeLight.show(calling, seconds);

      if (finale === null) {
        return;
      }

      heart.show(finale);
      lightHeart(finale, part, seconds);
    },
  };
}
