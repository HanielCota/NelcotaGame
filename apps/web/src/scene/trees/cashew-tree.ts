import type { Land } from "@nelcota/game";
import { Group, Matrix4, Vector3 } from "three";

import trunkUrl from "../../../assets/models/trees/cashew-trunk.glb";
import { byChunk, createInstances, placeMatrix } from "../drawing/instances";
import { loadModel } from "../drawing/model";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import type { CrownPainter } from "./crown";

const TIP_NAME = /^tip-\d+$/;
const FRUIT_CHANCE = 0.45;
const FILLER_DROP_METERS = 0.25;

/** Leaves between the tips and the middle of the crown, where the few branches leave holes. */
function fillersOf(tips: Matrix4[]): Matrix4[] {
  const middle = new Vector3();

  for (const tip of tips) {
    middle.addScaledVector(new Vector3().setFromMatrixPosition(tip), 1 / tips.length);
  }

  return tips.map((tip) => {
    const between = new Vector3().setFromMatrixPosition(tip).lerp(middle, 0.6);

    between.y -= FILLER_DROP_METERS;

    return new Matrix4().setPosition(between);
  });
}

/** Draws the cashew trees of a land: one trunk model, with leaves and fruits made here. */
export async function createCashewTrees(
  { orchard }: Pick<Land, "orchard">,
  paintCrown: CrownPainter,
): Promise<Group> {
  const { geometry, map, root } = await loadModel(trunkUrl);
  const tips = root.children.filter((part) => TIP_NAME.test(part.name));

  if (tips.length === 0) {
    throw new Error("The cashew trunk model has no tips for the leaves.");
  }

  const trees = new Group();
  const bark = createToonPaint({ map });

  for (const chunk of byChunk([...orchard])) {
    const placed = chunk.map(placeMatrix);
    const crowns = placed.map((place) =>
      tips.map((tip) => new Matrix4().multiplyMatrices(place, tip.matrixWorld)),
    );
    const allTips = crowns.flat();

    trees.add(
      createOutlines(geometry, placed),
      createInstances({ geometry, material: bark }, placed),
      ...paintCrown({
        leaves: [...allTips, ...crowns.flatMap(fillersOf)],
        fruitTips: allTips,
        fruitChance: FRUIT_CHANCE,
        size: 1,
      }),
    );
  }

  return trees;
}
